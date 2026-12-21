import { sql } from "drizzle-orm";
import { int, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const PROBLEM_METADATA = sqliteTable("problem_metadata", {
  uid: text().primaryKey().notNull().unique(),

  filename: text().primaryKey().unique().notNull(),
  origin: text().default("Unknown"),

  vertices: int().notNull(),
  edges: int().notNull(),
  optimal_result: int(),

  createdAt: int({ mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: int({ mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const PARAMETER_CONFIGURATIONS = sqliteTable(
  "config",
  {
    uid: int().primaryKey({ autoIncrement: true }).notNull().unique(),

    condition: text().notNull(),
    condition_param: int(),

    init_algorithm: text().notNull(),
    init_algorithm_param: int(),

    tabu_length: int().notNull(),

    createdAt: int({ mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: int({ mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("config_parameters_unique").on(
      table.condition,
      sql`ifnull(${table.condition_param}, -2147483649)`,
      table.init_algorithm,
      sql`ifnull(${table.init_algorithm_param}, -2147483649)`,
      table.tabu_length,
    ),
  ],
);

export const ALGORITHM_RUNS = sqliteTable("runs", {
  uid: int().primaryKey({ autoIncrement: true }).notNull().unique(),
  problem: text()
    .notNull()
    .references(() => PROBLEM_METADATA.uid),
  config: int()
    .notNull()
    .references(() => PARAMETER_CONFIGURATIONS.uid),

  init_colors: int().notNull(),
  init_colisions: int().notNull(),
  init_duration: int().notNull(),

  final_colors: int().notNull(),
  final_colisions: int().notNull(),
  final_duration: int().notNull(),

  createdAt: int({ mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: int({ mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});
