import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const PROBLEM_METADATA = sqliteTable("problem_metadata", {
  uid: text().primaryKey().notNull().unique(),

  filename: text().primaryKey().unique().notNull(),
  origin: text().default("Unknown"),

  vertices: int().notNull(),
  edges: int().notNull(),
  optimal_result: int(),

  createdAt: int({ mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: int({ mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});
