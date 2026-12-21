import path from "path";
import { db } from "../database";
import {
  ALGORITHM_RUNS,
  PARAMETER_CONFIGURATIONS,
  PROBLEM_METADATA,
} from "../database/schema";
import { PROBLEMS_DIRECTORY } from "../problems";
import { and, eq, isNull } from "drizzle-orm";
import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";
import {
  getRun,
  getRunSignal,
  MAX_RUN_PARALLELISM,
  updateRun,
  type InitialColoringAlgorithm,
  type ProgramOutput,
  type Run,
  type RunCondition,
  type RunProblemResult,
} from "./manager";

const PROGRAM_PATH = path.resolve(
  process.cwd(),
  "./program/Build/GraphColoring.exe",
);

let activeSolverProcesses = 0;
const solverQueue: Array<{
  signal: AbortSignal;
  resolve: (release: () => void) => void;
  reject: (error: unknown) => void;
  onAbort: () => void;
}> = [];

function releaseSolverSlot(): void {
  while (solverQueue.length > 0) {
    const waiter = solverQueue.shift()!;
    waiter.signal.removeEventListener("abort", waiter.onAbort);
    if (waiter.signal.aborted) {
      waiter.reject(waiter.signal.reason);
      continue;
    }

    waiter.resolve(releaseSolverSlot);
    return;
  }

  activeSolverProcesses--;
}

function acquireSolverSlot(signal: AbortSignal): Promise<() => void> {
  if (signal.aborted) {
    return Promise.reject(signal.reason);
  }
  if (activeSolverProcesses < MAX_RUN_PARALLELISM) {
    activeSolverProcesses++;
    return Promise.resolve(releaseSolverSlot);
  }

  return new Promise((resolve, reject) => {
    const waiter = {
      signal,
      resolve,
      reject,
      onAbort: () => {
        const index = solverQueue.indexOf(waiter);
        if (index !== -1) {
          solverQueue.splice(index, 1);
        }
        reject(signal.reason);
      },
    };
    solverQueue.push(waiter);
    signal.addEventListener("abort", waiter.onAbort, { once: true });
  });
}

async function runWithSolverSlot<T>(
  signal: AbortSignal,
  run: () => Promise<T>,
): Promise<T> {
  const release = await acquireSolverSlot(signal);
  try {
    return await run();
  } finally {
    release();
  }
}

async function runProgram(
  executable: string,
  args: string[],
  signal: AbortSignal,
) {
  const start = performance.now();

  const result = await new Promise<string>((resolve, reject) => {
    const proc = spawn(executable, args, { signal });

    let stdout = "";
    let stderr = "";

    proc.stdout.on("data", (data) => (stdout += data));
    proc.stderr.on("data", (data) => (stderr += data));

    proc.on("error", reject);

    proc.on("close", (code) => {
      if (code === 0) resolve(stdout);
      else reject(new Error(stderr || `Exit code: ${code}`));
    });
  });

  return {
    stdout: result,
    elapsedMs: performance.now() - start,
  };
}

function parseOutput(stdout: string): ProgramOutput {
  const values: Record<string, string> = {};

  for (const line of stdout.split(/\r?\n/)) {
    const match = line.match(/^([^:]+):\s*(.+)$/);

    if (match) {
      values[match[1].trim()] = match[2].trim();
    }
  }

  const output: ProgramOutput = {
    problem: values.PROBLEM,
    vert_count: parseInt(values.VERT_COUNT),
    load_time: Math.round(Number(values.LOAD_TIME_NS)),

    limit_condition: values.ALGORITHM_LIMIT_CONDITION,
    initial_algorithm: values.INITIAL_COLORING_ALGORITHM,
    initial_algorithm_time: Math.round(Number(values.INITIAL_COLORING_TIME_NS)),
    initial_result: parseInt(values.INITIAL_RESULT),
    initial_collisions: parseInt(values.INITIAL_COLLISIONS),

    total_time: Math.round(Number(values.TOTAL_ALGORITHM_TIME_NS)),
    final_result: parseInt(values.FINAL_RESULT),
    final_collisions: parseInt(values.FINAL_COLLISIONS),

    snapshots: JSON.parse(values.SNAPSHOTS),
  };

  return output;
}

function saveCompletedResult(
  run: Run,
  result: RunProblemResult,
): void {
  const output = result.output;
  if (!output) {
    throw new Error(
      `Completed result for problem ${result.problem} has no output.`,
    );
  }

  const conditionParam =
    run.condition.name === "time"
      ? run.condition.seconds
      : run.condition.iterations;
  const initialAlgorithmParam =
    run.initialAlgorithm.name === "random" ? run.initialAlgorithm.seed : null;

  db.insert(PARAMETER_CONFIGURATIONS)
    .values({
      condition: run.condition.name,
      condition_param: conditionParam,
      init_algorithm: run.initialAlgorithm.name,
      init_algorithm_param: initialAlgorithmParam,
      tabu_length: run.tabu_length,
    })
    .onConflictDoNothing()
    .run();

  const configuration = db
    .select({ uid: PARAMETER_CONFIGURATIONS.uid })
    .from(PARAMETER_CONFIGURATIONS)
    .where(
      and(
        eq(PARAMETER_CONFIGURATIONS.condition, run.condition.name),
        eq(PARAMETER_CONFIGURATIONS.condition_param, conditionParam),
        eq(PARAMETER_CONFIGURATIONS.init_algorithm, run.initialAlgorithm.name),
        initialAlgorithmParam === null
          ? isNull(PARAMETER_CONFIGURATIONS.init_algorithm_param)
          : eq(
              PARAMETER_CONFIGURATIONS.init_algorithm_param,
              initialAlgorithmParam,
            ),
        eq(PARAMETER_CONFIGURATIONS.tabu_length, run.tabu_length),
      ),
    )
    .get();
  if (!configuration) {
    throw new Error("Unable to find or create the run parameter configuration.");
  }

  db.insert(ALGORITHM_RUNS)
    .values({
      problem: result.problem,
      config: configuration.uid,
      init_colors: output.initial_result,
      init_colisions: output.initial_collisions,
      init_duration: output.initial_algorithm_time,
      final_colors: output.final_result,
      final_colisions: output.final_collisions,
      final_duration: output.total_time,
    })
    .run();
}

export async function launch(
  uid: string,
  initialAlgorithm: InitialColoringAlgorithm,
  condition: RunCondition,
  tabu_length: number,
  signal: AbortSignal,
) {
  const problemMeta = db
    .select({ filepath: PROBLEM_METADATA.filename })
    .from(PROBLEM_METADATA)
    .where(eq(PROBLEM_METADATA.uid, uid))
    .get();

  if (!problemMeta) {
    throw new Error(`Problem ${uid} does not exist.`);
  }

  const args = [path.join(PROBLEMS_DIRECTORY, problemMeta.filepath)];
  if (initialAlgorithm.name === "greedy") {
    args.push("greedy");
  } else {
    args.push("random", String(initialAlgorithm.seed));
  }

  if (condition.name === "iterations") {
    args.push("iterations", String(condition.iterations));
  } else {
    args.push("time", String(condition.seconds));
  }

  args.push(String(tabu_length));

  const result = await runProgram(PROGRAM_PATH, args, signal);
  const output = parseOutput(result.stdout);
  return {
    total_time_ns: Math.round(result.elapsedMs * 1000_000),
    output,
  };
}

export async function executeRun(id: string): Promise<void> {
  const run = getRun(id);
  if (!run) {
    throw new Error(`Run ${id} does not exist.`);
  }

  const signal = getRunSignal(id);
  updateRun(id, { status: "running" });
  let hasFailures = false;
  let nextProblemIndex = 0;

  const runWorker = async () => {
    while (!signal.aborted) {
      const problemIndex = nextProblemIndex++;
      const problem = run.problems[problemIndex];
      if (problem === undefined) {
        return;
      }

      try {
        const result = await runWithSolverSlot(signal, () => {
          const currentRun = getRun(id);
          if (!currentRun) {
            throw new Error(`Run ${id} does not exist.`);
          }
          const problemResults = [...currentRun.problemResults];
          problemResults[problemIndex] = { problem, status: "running" };
          updateRun(id, {
            currentProblems: [...currentRun.currentProblems, problem],
            problemResults,
          });

          return launch(
            problem,
            run.initialAlgorithm,
            run.condition,
            run.tabu_length,
            signal,
          );
        });
        if (signal.aborted) {
          return;
        }

        const latestRun = getRun(id);
        if (!latestRun) {
          throw new Error(`Run ${id} does not exist.`);
        }
        const completedResults = [...latestRun.problemResults];
        const completedResult: RunProblemResult = {
          problem,
          status: "completed",
          ...result,
        };
        if (run.pushResults) {
          try {
            saveCompletedResult(run, completedResult);
          } catch (error) {
            completedResult.saveError =
              error instanceof Error
                ? error.message
                : "Unable to save the run result to the database.";
            console.error(
              `Failed to save result for problem ${problem} in run ${id}:`,
              error,
            );
          }
        }
        completedResults[problemIndex] = completedResult;
        updateRun(id, {
          completedCount: latestRun.completedCount + 1,
          currentProblems: latestRun.currentProblems.filter(
            (currentProblem) => currentProblem !== problem,
          ),
          problemResults: completedResults,
        });
      } catch (error) {
        if (signal.aborted) {
          return;
        }

        const latestRun = getRun(id);
        if (!latestRun) {
          throw new Error(`Run ${id} does not exist.`, { cause: error });
        }
        const message =
          error instanceof Error
            ? error.message
            : "The run failed unexpectedly.";
        hasFailures = true;
        const failedResults = [...latestRun.problemResults];
        failedResults[problemIndex] = {
          problem,
          status: "failed",
          error: message,
        };
        updateRun(id, {
          completedCount: latestRun.completedCount + 1,
          currentProblems: latestRun.currentProblems.filter(
            (currentProblem) => currentProblem !== problem,
          ),
          problemResults: failedResults,
        });
      }
    }
  };

  await Promise.all(Array.from({ length: run.parallelism }, () => runWorker()));

  const latestRun = getRun(id);
  if (!latestRun || latestRun.status === "cancelled") {
    return;
  }

  updateRun(id, {
    status: signal.aborted ? "cancelled" : hasFailures ? "failed" : "completed",
    currentProblems: [],
  });
}
