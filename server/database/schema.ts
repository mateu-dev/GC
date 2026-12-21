import { int, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import type { InitialColoringAlgorithm, LimitCondition } from "../launcher-req";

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

    init_algorithm_type: text().notNull(),
    init_algorithm_config: text({ mode: "json" })
      .notNull()
      .$type<InitialColoringAlgorithm>(),

    condition_type: text().notNull(),
    condition_config: text({ mode: "json" })
      .notNull()
      .$type<LimitCondition>(),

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
      table.condition_config,
      table.init_algorithm_config,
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
