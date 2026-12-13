// import path from "path";

import { eq } from "drizzle-orm";
import { db } from "../database/index";
import { PROBLEM_METADATA } from "../database/schema";
import fs from "fs";
import path from "path";

export function getProblems() {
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
