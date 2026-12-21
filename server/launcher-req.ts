export type InitialColoringAlgorithm =
  | { name: "greedy" }
  | { name: "random"; seed: number };

export type LimitCondition =
  | { name: "iterations"; iterations: number }
  | { name: "time"; seconds: number };

export type SimpleRunConfig = {
  type: "simple";

  init_algorithm: InitialColoringAlgorithm;
  limit_condition: LimitCondition;

  tabu_length: number;
};

export type AdvancedRunConfig = {
  type: "advanced";

  init_algorithm: InitialColoringAlgorithm;
  limit_condition: LimitCondition;

  start_tabu_length: number;
  end_tabu_length: number;
  delta_tabu_length: number;
};

export type Config = SimpleRunConfig | AdvancedRunConfig;

export type LauncherRequest = {
  problems: string[];
  dryRun?: boolean;

  // if config is a number, it represents the id of an existing configuration
  config: Config | number;
};
