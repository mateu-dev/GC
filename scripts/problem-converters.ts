export type DimacsConversion = {
  data: Buffer;
  vertices: number;
  edges: number;
};

export function normalizeDimacs(data: Buffer, filename: string): DimacsConversion {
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

export function translateBinaryDimacs(data: Buffer, filename: string): Buffer {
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
    (_match, lineStart: string, headerText: string) => `${lineStart}${headerText}${actualEdges}`,
  );
  const normalizedPreamble = correctedPreamble.endsWith("\n") ? correctedPreamble : `${correctedPreamble}\n`;
  return Buffer.from(normalizedPreamble + edgeLines.join(""), "utf8");
}

export function convertEdgeListToDimacs(data: Buffer | string, filename: string): DimacsConversion {
  const text = Buffer.isBuffer(data) ? data.toString("utf8") : data;
  const lines = text.split(/\r?\n/);
  let vertexCount: number | undefined;
  const edgeLines: string[] = [];

  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!trimmed)
      continue;

    if (vertexCount === undefined) {
      if (!/^\d+$/.test(trimmed))
        throw new Error(`Invalid vertex count in ${filename} at line ${index + 1}.`);
      vertexCount = Number(trimmed);
      if (!Number.isSafeInteger(vertexCount) || vertexCount < 1)
        throw new Error(`Invalid vertex count in ${filename} at line ${index + 1}.`);
      continue;
    }

    const edge = trimmed.match(/^(\d+)\s+(\d+)$/);
    if (!edge)
      throw new Error(`Invalid edge data in ${filename} at line ${index + 1}.`);
    const from = Number(edge[1]);
    const to = Number(edge[2]);
    if (from < 1 || from > vertexCount || to < 1 || to > vertexCount)
      throw new Error(`Edge endpoint is outside the vertex range in ${filename} at line ${index + 1}.`);
    edgeLines.push(`e ${from} ${to}`);
  }

  if (vertexCount === undefined)
    throw new Error(`Missing vertex count in ${filename}.`);
  return normalizeDimacs(
    Buffer.from(`p edge ${vertexCount} ${edgeLines.length}\n${edgeLines.join("\n")}\n`, "utf8"),
    filename,
  );
}
