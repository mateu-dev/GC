import { eq } from "drizzle-orm";
import { db } from "../database/index";
import { PROBLEM_METADATA } from "../database/schema";
import fs from "fs";
import path from "path";

const PROBLEMS_DIRECTORY = path.join(process.cwd(), "./problems");

function refreshProblems() {
  const problem_files = fs
    .readdirSync(PROBLEMS_DIRECTORY)
    .filter((e) => !e.startsWith("."));
  const problem_metadata = db.select().from(PROBLEM_METADATA).all();

  const meta_filenames = problem_metadata.map(
    (e) => e.filename.split("/").at(-1)!,
  );

  const missing_files = problem_files.filter(
    (e) => !meta_filenames.includes(e),
  );
  const missing_meta = meta_filenames.filter((e) => !problem_files.includes(e));

  if (missing_files.length == 0 && missing_meta.length == 0) return;

  console.warn(missing_files, missing_meta);
}

export function getProblems() {
  refreshProblems();
  return db.select().from(PROBLEM_METADATA).all();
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
      path.join(process.cwd(), metadata.filename),
      "utf-8",
    ),
  };
}
