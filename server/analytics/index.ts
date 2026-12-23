import { eq } from "drizzle-orm";
import type { ChartDataset, Point } from "chart.js";
import { db } from "../database";
import {
  ALGORITHM_RUNS,
  PARAMETER_CONFIGURATIONS,
  PROBLEM_METADATA,
} from "../database/schema";
import type { InitialColoringAlgorithm } from "../launcher-req";

const INITIAL_ALGORITHMS = [
  { name: "greedy", label: "Greedy", color: "#2563eb" },
  { name: "naive", label: "Naive", color: "#dc2626" },
  { name: "random", label: "Random", color: "#16a34a" },
] as const;

function getDatasets(
  valueForRun: (run: RunData) => number | null,
): ChartDataset<"line", Point[]>[] {
  const runs = db
    .select({
      problem: ALGORITHM_RUNS.problem,
      tabuLength: PARAMETER_CONFIGURATIONS.tabu_length,
      algorithm: PARAMETER_CONFIGURATIONS.init_algorithm_config,
      finalColors: ALGORITHM_RUNS.final_colors,
      optimalResult: PROBLEM_METADATA.optimal_result,
    })
    .from(ALGORITHM_RUNS)
    .innerJoin(
      PARAMETER_CONFIGURATIONS,
      eq(ALGORITHM_RUNS.config, PARAMETER_CONFIGURATIONS.uid),
    )
    .innerJoin(
      PROBLEM_METADATA,
      eq(ALGORITHM_RUNS.problem, PROBLEM_METADATA.uid),
    )
    .all();

  return INITIAL_ALGORITHMS.map(({ name, label, color }) => {
    const valuesByProblem = new Map<
      number,
      Map<string, { total: number; count: number }>
    >();

    for (const run of runs) {
      if (run.algorithm.name !== name) {
        continue;
      }

      const value = valueForRun(run);
      if (value !== null) {
        let problemValues = valuesByProblem.get(run.tabuLength);
        if (!problemValues) {
          problemValues = new Map();
          valuesByProblem.set(run.tabuLength, problemValues);
        }

        const problemValue = problemValues.get(run.problem) ?? {
          total: 0,
          count: 0,
        };
        problemValue.total += value;
        problemValue.count += 1;
        problemValues.set(run.problem, problemValue);
      }
    }

    const meansByTabuLength = [...valuesByProblem]
      .map(([tabuLength, problemValues]) => ({
        tabuLength,
        mean: [...problemValues.values()].reduce(
          (total, value) => total + value.total / value.count,
          0,
        ),
      }))
      .sort((a, b) => a.tabuLength - b.tabuLength);

    return {
      label,
      data: meansByTabuLength.map(({ tabuLength: x, mean: y }) => ({ x, y })),
      borderColor: color,
      backgroundColor: color,
      fill: false,
    };
  });
}

type RunData = {
  problem: string;
  tabuLength: number;
  algorithm: InitialColoringAlgorithm;
  finalColors: number;
  optimalResult: number | null;
};

export function totalColorsByTabuLength(): ChartDataset<"line", Point[]>[] {
  return getDatasets((run) => run.finalColors);
}

export function optimumsByTabuLength(): ChartDataset<"line", Point[]>[] {
  return getDatasets((run) =>
    run.optimalResult === null
      ? null
      : run.finalColors === run.optimalResult
        ? 1
        : 0,
  );
}
