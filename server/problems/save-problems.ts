import { eq } from "drizzle-orm";
import { db } from "../database/index";
import { PROBLEM_METADATA } from "../database/schema";
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import { parseCol } from "./parser";
import { PROBLEMS_DIRECTORY } from ".";


export function insertProblemMetadata(filename: string, optimum?: number | null, origin?: string): string {
  const name = filename.split("/").at(-1)!;
  const absolutePath = path.join(PROBLEMS_DIRECTORY, name);
  const content = fs.readFileSync(absolutePath, "utf-8")
  const stats = parseCol(content);
  const hash = createHash("sha256").update(content).digest("hex");
  db.insert(PROBLEM_METADATA).values({
    uid: hash,
    filename: name,

    vertices: stats.vertexCount,
    edges: stats.edgeCount,
    optimal_result: optimum,

    origin,

    createdAt: new Date(),
    updatedAt: new Date(),
  }).onConflictDoNothing().run()

  return hash;
}

function refreshProblems() {
  const problem_files = fs
    .readdirSync(PROBLEMS_DIRECTORY)
    .filter((e) => !e.startsWith("."));

  for (const file of problem_files) {
    insertProblemMetadata(file)
  }
}

export function getProblems() {
  const problemFiles = fs.readdirSync(PROBLEMS_DIRECTORY);
  const problemMetadata = db.select().from(PROBLEM_METADATA).all();
  return problemMetadata.filter(p => problemFiles.includes(p.filename));
}

export function getProblem(uid: string) {
  const metadata = db
    .select()
    .from(PROBLEM_METADATA)
    .where(eq(PROBLEM_METADATA.uid, uid))
    .get();

  if (!metadata) throw "Problem does not exist";

  return {
    metadata,
    content: fs.readFileSync(
      path.join(PROBLEMS_DIRECTORY, metadata.filename),
      "utf-8",
    ),
  };
}
