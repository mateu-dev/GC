/** Parsed graph data from a DIMACS .col file. Vertex IDs are 1-based. */
export interface ColProblem {
	vertexCount: number;
	edgeCount: number;
	edges: Array<[number, number]>;
}

/** Parse the text contents of a DIMACS .col file. */
export function parseCol(content: string): ColProblem {
	let vertexCount: number | undefined;
	let declaredEdgeCount: number | undefined;
	const edges: Array<[number, number]> = [];

	for (const [index, rawLine] of content.split(/\r?\n/).entries()) {
		const line = rawLine.trim();
		if (!line || line.startsWith("c")) continue;

		const fields = line.split(/\s+/);
		if (fields[0] === "p") {
			if (vertexCount !== undefined || fields.length !== 4 ||
					(fields[1] !== "edge" && fields[1] !== "col")) {
				throw new Error(`Invalid problem line at line ${index + 1}`);
			}

			const vertices = Number(fields[2]);
			const declaredEdges = Number(fields[3]);
			if (!Number.isInteger(vertices) || vertices < 0 ||
					!Number.isInteger(declaredEdges) || declaredEdges < 0) {
				throw new Error(`Invalid counts at line ${index + 1}`);
			}
			vertexCount = vertices;
			declaredEdgeCount = declaredEdges;
			continue;
		}

		if (fields[0] === "e") {
			if (fields.length !== 3) throw new Error(`Invalid edge at line ${index + 1}`);
			const from = Number(fields[1]);
			const to = Number(fields[2]);
			if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1) {
				throw new Error(`Invalid edge vertices at line ${index + 1}`);
			}
			edges.push([from, to]);
			continue;
		}

		throw new Error(`Unrecognized .col data at line ${index + 1}`);
	}

	if (vertexCount === undefined || declaredEdgeCount === undefined) {
		throw new Error("Missing .col problem line");
	}
	if (edges.length !== declaredEdgeCount) {
		throw new Error(`Problem line declares ${declaredEdgeCount} edges, found ${edges.length}`);
	}
	if (edges.some(([from, to]) => from > vertexCount! || to > vertexCount!)) {
		throw new Error("Edge references a vertex outside the declared range");
	}

	return { vertexCount, edgeCount: edges.length, edges };
}

/** Get the vertex count declared in a DIMACS .col file's contents. */
export function getVertexCount(content: string): number {
	return parseCol(content).vertexCount;
}

/** Get the number of edge records in a DIMACS .col file's contents. */
export function getEdgeCount(content: string): number {
	return parseCol(content).edgeCount;
}
