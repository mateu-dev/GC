import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import Database from "better-sqlite3";
import type { problems } from "../database/schema.ts";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const PROBLEMS_DIRECTORY = path.join(PROJECT_ROOT, "problems");
const SOURCE_PAGE = "https://mat.tepper.cmu.edu/COLOR/instances.html";
const DATABASE_PATH = path.resolve(PROJECT_ROOT, process.env.DATABASE_PATH || "run-data.db");
const DOWNLOAD_CONCURRENCY = 6;

type ProblemRecord = typeof problems.$inferInsert;
type SourceInstance = {
  href: string;
  filename: string;
  vertices: number;
  edges: number;
  optimalResult: number | null;
};
type StagedProblem = {
  record: ProblemRecord;
  stagedPath: string;
};

function parseInstanceList(html: string): SourceInstance[] {
  const instances: SourceInstance[] = [];
  const anchorPattern = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

  for (const match of html.matchAll(anchorPattern)) {
    const href = match[1].trim();
    const url = new URL(href, SOURCE_PAGE);
    if (url.origin !== new URL(SOURCE_PAGE).origin || !/\/instances\/[^/]+\.col(?:\.b)?$/i.test(url.pathname))
      continue;

    const filename = decodeURIComponent(path.posix.basename(url.pathname));
    const anchorEnd = (match.index ?? 0) + match[0].length;
    const nextListItem = html.indexOf("<li", anchorEnd);
    const row = html.slice(anchorEnd, nextListItem === -1 ? undefined : nextListItem);
    const details = row.match(/\(\s*(\d+)\s*,\s*(\d+)\s*\)\s*,\s*(\?|[0-9]+)/);
    if (!details)
      throw new Error(`Could not read graph metadata for ${filename} from the source page.`);

    instances.push({
      href,
      filename,
      vertices: Number(details[1]),
      edges: Number(details[2]),
      optimalResult: details[3] === "?" ? null : Number(details[3]),
    });
  }

  const uniqueInstances = new Map(instances.map(instance => [instance.filename, instance]));
  if (uniqueInstances.size === 0)
    throw new Error("No graph-coloring instances were found on the source page.");
  if (uniqueInstances.size !== instances.length)
    throw new Error("The source page lists duplicate instance filenames.");
  return instances;
}

function normalizeDimacs(data: Buffer, filename: string): { data: Buffer; vertices: number; edges: number } {
  const text = data.toString("utf8");
  let vertices: number | undefined;
  let declaredEdges: number | undefined;
  let listedEdges = 0;
  let lineNumber = 0;
  const preamble: string[] = [];
  const edges = new Map<string, [number, number]>();

  for (const line of text.split(/\r?\n/)) {
    lineNumber++;
    const trimmed = line.trim();
    if (!trimmed)
      continue;

    if (trimmed.startsWith("c") || trimmed.startsWith("#") || trimmed.startsWith("%")) {
      preamble.push(trimmed);
      continue;
    }

    if (/^p\s/.test(trimmed)) {
      const header = trimmed.match(/^p\s+\S+\s+(\d+)\s+(\d+)\s*$/);
      if (!header || vertices !== undefined)
        throw new Error(`Invalid DIMACS header in ${filename} at line ${lineNumber}.`);
      vertices = Number(header[1]);
      declaredEdges = Number(header[2]);
      preamble.push(trimmed);
      continue;
    }

    const edge = trimmed.match(/^e\s+(\d+)\s+(\d+)\s*$/);
    if (!edge || vertices === undefined)
      throw new Error(`Invalid DIMACS data in ${filename} at line ${lineNumber}.`);
    const from = Number(edge[1]);
    const to = Number(edge[2]);
    if (from < 1 || from > vertices || to < 1 || to > vertices)
      throw new Error(`Edge endpoint is outside the vertex range in ${filename} at line ${lineNumber}.`);
    listedEdges++;
    const first = Math.min(from, to);
    const second = Math.max(from, to);
    edges.set(`${first}:${second}`, [first, second]);
  }

  if (vertices === undefined || declaredEdges === undefined || vertices < 1)
    throw new Error(`Missing or invalid DIMACS problem header in ${filename}.`);
  if (listedEdges !== declaredEdges)
    throw new Error(`DIMACS edge count mismatch in ${filename}: header says ${declaredEdges}, found ${listedEdges}.`);

  const normalizedEdges = [...edges.values()]
    .sort(([firstA, secondA], [firstB, secondB]) => secondA - secondB || firstA - firstB);
  const headerIndex = preamble.findIndex(line => /^p\s/.test(line));
  preamble[headerIndex] = preamble[headerIndex].replace(
    /^(\s*p\s+\S+\s+\d+\s+)\d+/,
    (_match, header: string) => `${header}${normalizedEdges.length}`,
  );
  const edgeLines = normalizedEdges.map(([first, second]) => `e ${second} ${first}\n`).join("");
  return {
    data: Buffer.from(`${preamble.join("\n")}\n${edgeLines}`, "utf8"),
    vertices,
    edges: normalizedEdges.length,
  };
}

function translateBinaryDimacs(data: Buffer, filename: string): Buffer {
  const lineEnd = data.indexOf(0x0a);
  if (lineEnd < 0)
    throw new Error(`Missing binary DIMACS preamble length in ${filename}.`);

  const lengthText = data.subarray(0, lineEnd).toString("ascii").trim();
  if (!/^\d+$/.test(lengthText))
    throw new Error(`Invalid binary DIMACS preamble length in ${filename}.`);
  const preambleLength = Number(lengthText);
  const preambleStart = lineEnd + 1;
  const blockStart = preambleStart + preambleLength;
  if (!Number.isSafeInteger(preambleLength) || blockStart > data.length)
    throw new Error(`Truncated binary DIMACS preamble in ${filename}.`);

  const preamble = data.subarray(preambleStart, blockStart).toString("utf8");
  const header = preamble.match(/(?:^|\r?\n)p\s+\S+\s+(\d+)\s+(\d+)\s*(?:\r?\n|$)/);
  if (!header)
    throw new Error(`Missing DIMACS problem header in binary preamble for ${filename}.`);
  const vertices = Number(header[1]);
  const declaredEdges = Number(header[2]);
  if (!Number.isSafeInteger(vertices) || vertices < 1)
    throw new Error(`Invalid vertex count in binary preamble for ${filename}.`);

  let offset = blockStart;
  let actualEdges = 0;
  const edgeLines: string[] = [];
  for (let row = 0; row < vertices; row++) {
    const rowBytes = Math.floor((row + 8) / 8);
    if (offset + rowBytes > data.length)
      throw new Error(`Truncated binary DIMACS adjacency block in ${filename}.`);

    for (let column = 0; column <= row; column++) {
      const byte = data[offset + Math.floor(column / 8)];
      const mask = 0x80 >> (column & 7);
      if ((byte & mask) !== 0) {
        edgeLines.push(`e ${row + 1} ${column + 1}\n`);
        actualEdges++;
      }
    }
    offset += rowBytes;
  }

  // Some legacy binary preambles count both directions; DIMACS edge records list each undirected edge once.
  if (declaredEdges !== actualEdges && declaredEdges !== actualEdges * 2)
    throw new Error(`Binary DIMACS edge count mismatch in ${filename}: header says ${declaredEdges}, decoded ${actualEdges}.`);
  const correctedPreamble = preamble.replace(
    /(^|\r?\n)(p\s+\S+\s+\d+\s+)\d+(?=[ \t]*(?:\r?\n|$))/m,
    (_match, lineStart: string, header: string) => `${lineStart}${header}${actualEdges}`,
  );
  const normalizedPreamble = correctedPreamble.endsWith("\n") ? correctedPreamble : `${correctedPreamble}\n`;
  return Buffer.from(normalizedPreamble + edgeLines.join(""), "utf8");
}

async function downloadInstance(instance: SourceInstance, stagingDirectory: string): Promise<StagedProblem> {
  const response = await fetch(new URL(instance.href, SOURCE_PAGE));
  if (!response.ok)
    throw new Error(`Could not download ${instance.filename}: HTTP ${response.status}.`);
  const downloaded = Buffer.from(await response.arrayBuffer());
  if (downloaded.length === 0)
    throw new Error(`The downloaded file ${instance.filename} is empty.`);

  const translated = instance.filename.endsWith(".col.b")
    ? translateBinaryDimacs(downloaded, instance.filename)
    : downloaded;
  const outputFilename = instance.filename.replace(/\.b$/i, "");
  const dimensions = normalizeDimacs(translated, outputFilename);
  const normalized = dimensions.data;
  const listedEdgesMatch = dimensions.edges === instance.edges || dimensions.edges * 2 === instance.edges;
  if (dimensions.vertices !== instance.vertices || (!listedEdgesMatch && !instance.filename.endsWith(".col.b")))
    throw new Error(
      `Source metadata mismatch for ${outputFilename}: listed ${instance.vertices} vertices / ${instance.edges} edges, ` +
      `file contains ${dimensions.vertices} vertices / ${dimensions.edges} edges.`,
    );
  if (!listedEdgesMatch)
    console.warn(
      `Source page edge count differs for ${outputFilename}: listed ${instance.edges}, decoded ${dimensions.edges}; using decoded count.`,
    );

  const stagedPath = path.join(stagingDirectory, outputFilename);
  await writeFile(stagedPath, normalized);
  const filename = path.relative(PROJECT_ROOT, path.join(PROBLEMS_DIRECTORY, outputFilename)).replaceAll("\\", "/");
  return {
    stagedPath,
    record: {
      filename,
      hash: createHash("sha256").update(normalized).digest("hex"),
      vertices: dimensions.vertices,
      edges: dimensions.edges,
      optimal_result: instance.optimalResult,
    },
  };
}

async function main(): Promise<void> {
  const response = await fetch(SOURCE_PAGE);
  if (!response.ok)
    throw new Error(`Could not fetch the instance list: HTTP ${response.status}.`);
  const instances = parseInstanceList(await response.text());
  const stagingDirectory = await mkdtemp(path.join(os.tmpdir(), "gc-problems-"));

  try {
    const staged: StagedProblem[] = [];
    for (let offset = 0; offset < instances.length; offset += DOWNLOAD_CONCURRENCY) {
      const batch = instances.slice(offset, offset + DOWNLOAD_CONCURRENCY);
      const results = await Promise.allSettled(batch.map(instance => downloadInstance(instance, stagingDirectory)));
      const failed = results.find(result => result.status === "rejected");
      if (failed?.status === "rejected")
        throw failed.reason;
      for (const result of results) {
        if (result.status === "fulfilled")
          staged.push(result.value);
      }
    }

    await mkdir(PROBLEMS_DIRECTORY, { recursive: true });
    for (const problem of staged)
      await copyFile(problem.stagedPath, path.join(PROBLEMS_DIRECTORY, path.basename(problem.record.filename)));

    const sqlite = new Database(DATABASE_PATH, { fileMustExist: true });
    try {
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS problems (
          filename TEXT PRIMARY KEY NOT NULL,
          hash TEXT NOT NULL UNIQUE,
          vertices INTEGER NOT NULL,
          edges INTEGER NOT NULL,
          optimal_result INTEGER
        )
      `);

      const upsert = sqlite.prepare(`
        INSERT INTO problems (filename, hash, vertices, edges, optimal_result)
        VALUES (@filename, @hash, @vertices, @edges, @optimal_result)
        ON CONFLICT(filename) DO UPDATE SET
          hash = excluded.hash,
          vertices = excluded.vertices,
          edges = excluded.edges,
          optimal_result = excluded.optimal_result
      `);
      const saveProblems = sqlite.transaction((records: ProblemRecord[]) => {
        for (const record of records)
          upsert.run(record);
      });
      saveProblems(staged.map(problem => problem.record));
    } finally {
      sqlite.close();
    }

    console.log(`Imported ${staged.length} DIMACS problem files into ${PROBLEMS_DIRECTORY}.`);
    console.log(`Database: ${DATABASE_PATH}`);
  } finally {
    await rm(stagingDirectory, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error("Problem import failed:", error);
  process.exitCode = 1;
});
