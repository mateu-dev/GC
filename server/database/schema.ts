import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const PROBLEM_METADATA = sqliteTable("problem_metadata", {
  uid: text().primaryKey().notNull().unique(),

  filename: text().primaryKey().unique().notNull(),
  vertices: int().notNull(),
  edges: int().notNull(),
  optimal_result: int(),
});
