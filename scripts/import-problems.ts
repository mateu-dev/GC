import { createHash } from "node:crypto";
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import type { PROBLEM_METADATA } from "../server/database/schema.ts";
import { insertProblemMetadata } from "../server/problems/save-problems.ts"
import { normalizeDimacs, translateBinaryDimacs } from "./problem-converters.ts";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const PROBLEMS_DIRECTORY = path.join(PROJECT_ROOT, "problems");
const SOURCE_PAGE = "https://mat.tepper.cmu.edu/COLOR/instances.html";
const BACKUP_PAGE = "https://web.archive.org/web/20261115004911/mat.tepper.cmu.edu/COLOR/instances.html";
const DOWNLOAD_CONCURRENCY = 6;

type ProblemRecord = typeof PROBLEM_METADATA.$inferInsert;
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


async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Could not fetch ${url}: HTTP ${response.status}.`);
  return response.text();
}

async function fetchInstanceList(): Promise<string> {
  try {
    return await fetchPage(SOURCE_PAGE);
  } catch (sourceError) {
    const sourceMessage = sourceError instanceof Error ? sourceError.message : String(sourceError);
    console.warn(`${sourceMessage} Trying backup page ${BACKUP_PAGE}.`);

    try {
      return await fetchPage(BACKUP_PAGE);
    } catch (backupError) {
      const backupMessage = backupError instanceof Error ? backupError.message : String(backupError);
      throw new Error(
        `Could not fetch the instance list from the source or backup. ` +
        `Source error: ${sourceMessage} Backup error: ${backupMessage}`,
        { cause: backupError },
      );
    }
  }
}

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
      uid: createHash("sha256").update(normalized).digest("hex"),
      vertices: dimensions.vertices,
      edges: dimensions.edges,
      optimal_result: instance.optimalResult,
    },
  };
}

async function main(): Promise<void> {
  const instances = parseInstanceList(await fetchInstanceList());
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
    for (const problem of staged) {
      await copyFile(problem.stagedPath, path.join(PROBLEMS_DIRECTORY, path.basename(problem.record.filename)));
      insertProblemMetadata(problem.record.filename, problem.record.optimal_result, `Automatic import from ${SOURCE_PAGE}`);
    }
    console.log(`Imported ${staged.length} DIMACS problem files into ${PROBLEMS_DIRECTORY}.`);
  } finally {
    await rm(stagingDirectory, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error("Problem import failed:", error);
  process.exitCode = 1;
});
