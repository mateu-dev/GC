import {
  BoxSelect,
  Circle,
  FileChartColumnIncreasing,
  Play,
  RotateCwClock,
  RulerDimensionLine,
  Square,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { cl, useApi, usePersistentState } from "../../util";
import { PROBLEM_METADATA } from "../../../server/database/schema";
import type { Run } from "../../../server/launcher/manager";
import { RunReport } from "./RunReport";
import type {
  Config,
  InitialColoringAlgorithm,
  LimitCondition,
} from "../../../server/launcher-req";

const DEFAULT_INIT_ALGORITHM_CONFIG: InitialColoringAlgorithm = {
  name: "greedy",
};

const DEFAULT_LIMIT_CONFIG: LimitCondition = {
  name: "iterations",
  iterations: 1000,
};

const DEFAULT_CONFIG: Config = {
  type: "simple",

  init_algorithm: DEFAULT_INIT_ALGORITHM_CONFIG,
  limit_condition: DEFAULT_LIMIT_CONFIG,

  tabu_length: 10,
};

function InitAlgorithmInput({
  initialValue,
  onChange,
}: {
  initialValue?: InitialColoringAlgorithm;
  onChange?: (val: InitialColoringAlgorithm) => void;
}): JSX.Element {
  const [config, setConfig] = useState<InitialColoringAlgorithm>(
    initialValue ?? DEFAULT_INIT_ALGORITHM_CONFIG,
  );

  useEffect(() => onChange?.(config), [config, onChange]);

  return (
    <div className="w-full flex gap-2 items-center">
      <p className="flex gap-4">
        <FileChartColumnIncreasing />
        INITIAL COLORING:
      </p>
      <select
        value={config.name}
        onChange={(e) => {
          const name = e.currentTarget
            .value as InitialColoringAlgorithm["name"];
          setConfig(name === "random" ? { name, seed: -1 } : { name });
        }}
      >
        <option value="greedy">GREEDY</option>
        <option value="random">RANDOM</option>
      </select>
      {config.name === "random" && (
        <input
          type="number"
          value={config.seed}
          onChange={(e) =>
            setConfig((c) => ({ ...c, seed: Number(e.currentTarget.value) }))
          }
        />
      )}
    </div>
  );
}

function LimitInput({
  initialValue,
  onChange,
}: {
  initialValue?: LimitCondition;
  onChange?: (val: LimitCondition) => void;
}): JSX.Element {
  const [config, setConfig] = useState<LimitCondition>(
    initialValue ?? DEFAULT_LIMIT_CONFIG,
  );

  useEffect(() => onChange?.(config), [config, onChange]);

  return (
    <div className="w-full flex gap-2 items-center">
      <p className="flex gap-4">
        <RotateCwClock />
        RUN LIMIT:
      </p>
      <select
        onChange={(e) => {
          const name = e.currentTarget.value as LimitCondition["name"];
          setConfig(
            name === "iterations"
              ? { name, iterations: 1000 }
              : { name, seconds: 10 },
          );
        }}
      >
        <option value="iterations">ITERATIONS</option>
        <option value="time">SECONDS</option>
      </select>
      <input
        type="number"
        className="border border-gray-800 rounded px-2 py-0.5"
      />
    </div>
  );
}

function Configuration(): JSX.Element {
  const [config, setConfig] = useState<Config>(DEFAULT_CONFIG);

  return (
    <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400 flex flex-col">
      <div className="flex w-full justify-between gap-2">
        <p className="font-bold">ALGORITHM CONFIG:</p>
        <select className="border rounded border-gray-800 px-2 cursor-pointer">
          <option value="greedy">SIMPLE</option>
          <option value="random">ADVANCED</option>
        </select>
      </div>
      <hr className="text-gray-800/50 my-0.5" />
      <div className="w-full h-full grid grid-rows-3">
        <InitAlgorithmInput
          initialValue={config.init_algorithm}
          onChange={(val) => setConfig((c) => ({ ...c, init_algorithm: val }))}
        />
        <LimitInput
          initialValue={config.limit_condition}
          onChange={(val) => setConfig((c) => ({ ...c, limit_condition: val }))}
        />
        <div className="w-full flex gap-2 items-center">
          <p className="flex gap-4">
            <RulerDimensionLine /> TABU LENGTH:
          </p>
          <input
            type="number"
            className="border border-gray-800 rounded px-2 py-0.5"
          />
        </div>
      </div>
    </div>
  );
}

export function Launcher(): JSX.Element {
  const [run, setRun] = useState<Run>();

  const [problems] = useApi<(typeof PROBLEM_METADATA.$inferSelect)[]>(
    "/api/problems",
    [],
  );

  const [pushResults, setPushResults] = usePersistentState(
    "pushDatabase",
    true,
  );
  const [problemIds, setProblemIds] = useState<string[]>([]);

  const [launchError, setLaunchError] = useState<string>();
  const isEverythingSelected = useMemo(
    () => problems.length === problemIds.length,
    [problems, problemIds],
  );

  const launch = useCallback(async () => {
    if (problemIds.length <= 0) return;

    setLaunchError(undefined);
    try {
      const response = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problems: problemIds,
          initialAlgorithm:
            initialAlgorithm === "random"
              ? { name: initialAlgorithm, seed: -1 }
              : { name: initialAlgorithm },
          condition:
            conditionName === "time"
              ? { name: conditionName, seconds: limit }
              : { name: conditionName, iterations: limit },
          tabu_length: tabuLength,
          pushResults,
        }),
      });
      const responseBody = await response.json();
      if (!response.ok) {
        throw new Error(responseBody.error ?? "Unable to start the run.");
      }

      setRun(responseBody as Run);
    } catch (error) {
      setLaunchError(
        error instanceof Error ? error.message : "Unable to start the run.",
      );
    }
  }, [
    conditionName,
    initialAlgorithm,
    limit,
    problemIds,
    pushResults,
    tabuLength,
  ]);

  const stop = useCallback(async () => {
    if (!run) return;
    setLaunchError(undefined);
    try {
      const response = await fetch(`/api/run/${run.id}`, { method: "DELETE" });
      const responseBody = await response.json();
      if (!response.ok) {
        throw new Error(responseBody.error ?? "Unable to stop the run.");
      }
      setRun(responseBody as Run);
    } catch (error) {
      setLaunchError(
        error instanceof Error ? error.message : "Unable to stop the run.",
      );
    }
  }, [run]);

  const runId = run?.id;
  const isRunActive = run?.status === "queued" || run?.status === "running";
  useEffect(() => {
    if (!runId) return;

    const source = new EventSource(`/api/run/${runId}/live`);
    const handleRun = (event: Event) => {
      const updatedRun = JSON.parse(
        (event as MessageEvent<string>).data,
      ) as Run;
      setRun((current) =>
        current?.id === updatedRun.id ? updatedRun : current,
      );
      if (
        updatedRun.status === "completed" ||
        updatedRun.status === "failed" ||
        updatedRun.status === "cancelled"
      ) {
        source.close();
      }
    };

    source.addEventListener("run", handleRun);
    return () => source.close();
  }, [runId]);

  return (
    <div className="w-full h-full min-w-0 min-h-0 p-2 grid grid-cols-2 grid-rows-[35px_repeat(3,minmax(0,1fr))] gap-2">
      <div
        className={cl(
          "rounded bg-gray-900 w-full h-full border border-gray-800 py-1 px-2 text-gray-400 flex gap-2",
          run && "col-span-2",
        )}
      >
        <button
          className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
          onClick={() =>
            run ? (isRunActive ? stop() : setRun(undefined)) : launch()
          }
        >
          {run ? (
            <>
              {isRunActive ? (
                <>
                  <Square size={16} fill="#c2433a" color="#c2433a" /> STOP
                </>
              ) : (
                "CLOSE"
              )}
            </>
          ) : (
            <>
              <Play size={16} /> RUN
            </>
          )}
        </button>
        <button
          className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
          onClick={() => setPushResults((s) => !s)}
          disabled={Boolean(run)}
          aria-pressed={pushResults}
        >
          <Circle
            size={15}
            fill={pushResults ? "#00EE00" : undefined}
            color={pushResults ? "#008800" : undefined}
          />{" "}
          PUSH RESULTS TO DATABASE
        </button>
        {launchError && (
          <span className="text-red-400 text-xs self-center">
            {launchError}
          </span>
        )}
        {run && (
          <span className="text-xs self-center">
            {run.status.toUpperCase()} ({run.completedCount}/
            {run.problems.length}, up to {run.parallelism} in parallel, tabu
            length {run.tabu_length})
          </span>
        )}
      </div>
      {!run && (
        <>
          <div className="row-span-4 rounded bg-gray-900 w-full h-full min-w-0 min-h-0 border border-gray-800 p-2 text-gray-400 flex flex-col gap-2">
            <div className="flex justify-between">
              <p>PROBLEM LIST:</p>
              <button
                className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
                onClick={() =>
                  setProblemIds(() =>
                    isEverythingSelected ? [] : problems.map((p) => p.uid),
                  )
                }
              >
                <BoxSelect size={16} />{" "}
                {isEverythingSelected ? "Deselect" : "Select"} All
              </button>
            </div>
            <div className="bg-gray-950 rounded p-1 w-full min-w-0 min-h-0 flex-1 overflow-auto">
              <table className="w-full min-w-max table-fixed">
                <thead>
                  <tr className="border-b-2 border-gray-800">
                    <td className="text-center font-bold text-gray-300"></td>
                    <td className="text-center font-bold text-gray-300">
                      NAME
                    </td>
                    <td className="text-center font-bold text-gray-300">
                      VERT
                    </td>
                    <td className="text-center font-bold text-gray-300">
                      EDGE
                    </td>
                    <td className="text-center font-bold text-gray-300">OPT</td>
                  </tr>
                </thead>
                <tbody>
                  {problems.map((p) => (
                    <tr
                      key={p.uid}
                      className="border-b border-gray-900/50 cursor-pointer hover:bg-gray-900/50"
                      onClick={() =>
                        setProblemIds((ids) =>
                          ids.includes(p.uid)
                            ? ids.filter((uid) => uid !== p.uid)
                            : [...ids, p.uid],
                        )
                      }
                    >
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={problemIds.includes(p.uid)}
                          readOnly
                        />
                      </td>
                      <td>{p.filename}</td>
                      <td className="text-center">{p.vertices}</td>
                      <td className="text-center">{p.edges}</td>
                      <td className="text-center">{p.optimal_result}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Configuration />
          <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400"></div>
          <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400"></div>
        </>
      )}
      {run && <RunReport runData={run} />}
    </div>
  );
}
