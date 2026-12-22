import { z } from "zod";

export const InitialColoringAlgorithmSchema = z.discriminatedUnion("name", [
  z.object({ name: z.literal("greedy") }),
  z.object({ name: z.literal("naive") }),
  z.object({
    name: z.literal("random"),
    seed: z.number().int(),
  }),
]);

export type InitialColoringAlgorithm = z.infer<
  typeof InitialColoringAlgorithmSchema
>;

export const LimitConditionSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("iterations"),
    iterations: z.number().int().positive(),
  }),
  z.object({
    name: z.literal("time"),
    seconds: z.number().int().positive(),
  }),
]);

export type LimitCondition = z.infer<typeof LimitConditionSchema>;

export const SimpleRunConfigSchema = z.object({
  type: z.literal("simple"),
  init_algorithm: InitialColoringAlgorithmSchema,
  limit_condition: LimitConditionSchema,
  tabu_length: z.number().int().positive(),
});

export type SimpleRunConfig = z.infer<typeof SimpleRunConfigSchema>;

export const AdvancedRunConfigSchema = z.object({
  type: z.literal("advanced"),
  init_algorithm: InitialColoringAlgorithmSchema,
  limit_condition: LimitConditionSchema,
  start_tabu_length: z.number().int(),
  end_tabu_length: z.number().int(),
  delta_tabu_length: z.number().int(),
});

export type AdvancedRunConfig = z.infer<typeof AdvancedRunConfigSchema>;

export const ConfigSchema = z.discriminatedUnion("type", [
  SimpleRunConfigSchema,
  AdvancedRunConfigSchema,
]);

export type Config = z.infer<typeof ConfigSchema>;

export const LauncherRequestSchema = z.object({
  problems: z.array(z.string().min(1)).min(1),
  pushResults: z.boolean().optional().default(false),
  config: z.union([ConfigSchema, z.number().int()]),
});

export type LauncherRequest = z.infer<typeof LauncherRequestSchema>;