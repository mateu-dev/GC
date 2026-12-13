import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const problems = sqliteTable("problems", {
  filename: text().primaryKey().unique().notNull(),
  hash: text().notNull().unique(),

  vertices: int().notNull(),
  edges: int().notNull(),
  optimal_result: int(),
});
