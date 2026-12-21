import { availableParallelism } from "node:os";
import type { InitialColoringAlgorithm, LimitCondition, SimpleRunConfig } from "../launcher-req";

export const MAX_RUN_PARALLELISM = Math.max(1, availableParallelism());

export type ProgramOutput = {
  problem: string;
  vert_count: number;
  load_time: number;
  limit_condition: string;
  initial_algorithm: string;
  initial_algorithm_time: number;
  initial_result: number;
  initial_collisions: number;
  total_time: number;
  final_result: number;
  final_collisions: number;
  snapshots: number[][];
};

export type RunProblemResult = {
  problem: string;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  total_time_ns?: number;
  output?: ProgramOutput;
  error?: string;
  saveError?: string;
};

export type RunStatus =
  | "queued"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export type Run = {
  id: string;
  problems: string[];
  configUid: number;
  initialAlgorithm: InitialColoringAlgorithm;
  condition: LimitCondition;
  status: RunStatus;
  tabu_length: number;
  pushResults: boolean;
  completedCount: number;
  parallelism: number;
  currentProblems: string[];
  problemResults: RunProblemResult[];
  error?: string;
};

export type RunEvent = {
  event: string;
  data: unknown;
};

const runs = new Map<string, Run>();
const listeners = new Map<string, Set<(event: RunEvent) => void>>();
const abortControllers = new Map<string, AbortController>();

export function createRun(
  problems: string[],
  resolvedConfig: { uid: number; config: SimpleRunConfig },
  pushResults: boolean = false,
): Run {
  const id = crypto.randomUUID();
  const config = resolvedConfig.config;
  const run: Run = {
    id,
    problems,
    configUid: resolvedConfig.uid,
    initialAlgorithm: config.init_algorithm,
    condition: config.limit_condition,
    tabu_length: config.tabu_length,
    pushResults,
    status: "queued",
    completedCount: 0,
    parallelism: Math.max(1, Math.min(MAX_RUN_PARALLELISM, problems.length)),
    currentProblems: [],
    problemResults: problems.map((problem) => ({ problem, status: "queued" })),
  };
  runs.set(id, run);
  abortControllers.set(id, new AbortController());

  return run;
}

export function getRun(id: string): Run | undefined {
  return runs.get(id);
}

export function getRunSignal(id: string): AbortSignal {
  const controller = abortControllers.get(id);
  if (!controller) {
    throw new Error(`Run ${id} is not active.`);
  }
  return controller.signal;
}

export function updateRun(id: string, updates: Partial<Omit<Run, "id">>): Run {
  const run = getRun(id);
  if (!run) {
    throw new Error(`Run ${id} does not exist.`);
  }

  const updatedRun = { ...run, ...updates };
  runs.set(id, updatedRun);
  publishRunEvent(id, { event: "run", data: updatedRun });

  if (
    updatedRun.status === "completed" ||
    updatedRun.status === "failed" ||
    updatedRun.status === "cancelled"
  ) {
    abortControllers.delete(id);
  }

  return updatedRun;
}

export function cancelRun(id: string): Run | undefined {
  const run = getRun(id);
  if (!run) {
    return undefined;
  }

  if (run.status === "queued" || run.status === "running") {
    abortControllers.get(id)?.abort();
    return updateRun(id, {
      status: "cancelled",
      currentProblems: [],
      problemResults: run.problemResults.map((result) =>
        result.status === "running" || result.status === "queued"
          ? { ...result, status: "cancelled" }
          : result,
      ),
    });
  }

  return run;
}

export function subscribeToRun(
  id: string,
  listener: (event: RunEvent) => void,
): () => void {
  const runListeners =
    listeners.get(id) ?? new Set<(event: RunEvent) => void>();
  runListeners.add(listener);
  listeners.set(id, runListeners);

  return () => {
    runListeners.delete(listener);
    if (runListeners.size === 0) {
      listeners.delete(id);
    }
  };
}

export function publishRunEvent(id: string, event: RunEvent): void {
  if (!runs.has(id)) {
    throw new Error(`Run ${id} does not exist.`);
  }

  for (const listener of listeners.get(id) ?? []) {
    listener(event);
  }
}
