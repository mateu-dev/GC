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

type ProblemMetadata = typeof PROBLEM_METADATA.$inferSelect;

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

function InitAlgorithmInput(
  {
    value,
    onChange,
  }: {
    value: InitialColoringAlgorithm;
    onChange?: (val: InitialColoringAlgorithm) => void;
  } = { value: DEFAULT_INIT_ALGORITHM_CONFIG },
): JSX.Element {
  return (
    <div className="w-full grid grid-rows-[repeat(2,min-content)] grid-cols-3 gap-x-4 gap-y-0.5 items-center">
      <p className="flex gap-4 row-span-2">
        <FileChartColumnIncreasing />
        INITIAL COLORING:
      </p>
      <div className="text-xs text-gray-600">ALGORITHM</div>
      <div className="text-xs text-gray-600">PARAMETER</div>
      <select
        className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
        value={value.name}
        onChange={(e) => {
          if (e.target.value === "random")
            onChange?.({ name: "random", seed: -1 });
          else onChange?.({ name: e.target.value as never });
        }}
      >
        <option value="greedy">GREEDY</option>
        <option value="naive">NAIVE</option>
        <option value="random">RANDOM</option>
      </select>
      {value.name === "random" && (
        <input
          className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
          type="number"
          step={1}
          placeholder="SEED"
          value={value.seed}
          onChange={(e) => {
            const seed = Number(e.currentTarget.value);
            if (Number.isInteger(seed)) {
              onChange?.({ ...value, seed });
            }
          }}
        />
      )}
    </div>
  );
}

function LimitInput(
  {
    value,
    onChange,
  }: {
    value: LimitCondition;
    onChange?: (val: LimitCondition) => void;
  } = { value: DEFAULT_LIMIT_CONFIG },
): JSX.Element {
  return (
    <div className="w-full grid grid-rows-[repeat(2,min-content)] grid-cols-3 gap-x-4 gap-y-0.5 items-center">
      <p className="flex gap-4 row-span-2">
        <RotateCwClock />
        RUN LIMIT:
      </p>
      <div className="text-xs text-gray-600">CONDITION</div>
      <div className="text-xs text-gray-600">PARAMETER</div>
      <select
        className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
        value={value.name}
        onChange={(e) => {
          if (e.target.value === "iterations") {
            onChange?.({ name: "iterations", iterations: 1000 });
          } else {
            onChange?.({ name: "time", seconds: 10 });
          }
        }}
      >
        <option value="iterations">ITERATIONS</option>
        <option value="time">SECONDS</option>
      </select>
      {value.name === "iterations" ? (
        <input
          type="number"
          min={1}
          step={1}
          className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
          value={value.iterations}
          onChange={(e) => {
            const iterations = Number(e.currentTarget.value);
            if (Number.isInteger(iterations) && iterations > 0) {
              onChange?.({ ...value, iterations });
            }
          }}
        />
      ) : (
        <input
          type="number"
          min={1}
          step={1}
          className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
          value={value.seconds}
          onChange={(e) => {
            const seconds = Number(e.currentTarget.value);
            if (Number.isInteger(seconds) && seconds > 0) {
              onChange?.({ ...value, seconds });
            }
          }}
        />
      )}
    </div>
  );
}

function Configuration(
  {
    value,
    onChange,
  }: {
    value: Config;
    onChange?: (val: Config) => void;
  } = { value: DEFAULT_CONFIG },
): JSX.Element {
  return (
    <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400 flex flex-col">
      <div className="flex w-full justify-between gap-2">
        <p className="font-bold">ALGORITHM CONFIG:</p>
        <select
          className="border rounded border-gray-800 px-2 cursor-pointer"
          value={value.type}
          onChange={(val) => {
            if (val.currentTarget.value === "advanced")
              onChange?.({
                ...value,
                type: "advanced",
                start_tabu_length: 2,
                end_tabu_length: 10,
                delta_tabu_length: 1,
              });
            else
              onChange?.({ ...value, type: val.currentTarget.value as never });
          }}
        >
          <option value="simple">SIMPLE</option>
          <option value="advanced">ADVANCED</option>
        </select>
      </div>
      <hr className="text-gray-800/50 my-0.5" />
      <div className="w-full h-full grid grid-rows-3 py-4">
        <InitAlgorithmInput
          value={value.init_algorithm}
          onChange={(val) => onChange?.({ ...value, init_algorithm: val })}
        />
        <LimitInput
          value={value.limit_condition}
          onChange={(val) => onChange?.({ ...value, limit_condition: val })}
        />
        <div className="w-full grid grid-rows-[repeat(2,min-content)] grid-cols-3 gap-x-4 gap-y-0.5 items-center">
          <div></div>
          <div className="text-xs text-gray-600 col-span-2">PARAMETER</div>
          <p className="flex gap-4">
            <RulerDimensionLine /> TABU LENGTH:
          </p>
          {value.type == "simple" ? (
            <input
              type="number"
              min={1}
              step={1}
              className="border border-gray-800 rounded px-2 col-span-2 py-0.5 bg-gray-800/30"
              value={value.tabu_length}
              onChange={(e) => {
                const tabuLength = Number(e.currentTarget.value);
                if (Number.isInteger(tabuLength) && tabuLength > 0) {
                  onChange?.({ ...value, tabu_length: tabuLength });
                }
              }}
            />
          ) : (
            <>
              <div className="border border-gray-800 rounded px-2 col-span-2 py-0.5 bg-gray-800/30">
                {(value.end_tabu_length - value.start_tabu_length) /
                  value.delta_tabu_length}
              </div>
              <div className="text-xs text-gray-600">START</div>
              <div className="text-xs text-gray-600">END</div>
              <div className="text-xs text-gray-600">DELTA</div>
              <input
                type="number"
                min={1}
                step={1}
                className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
                value={value.start_tabu_length}
                onChange={(e) => {
                  const tabuLength = Number(e.currentTarget.value);
                  if (Number.isInteger(tabuLength) && tabuLength > 0) {
                    onChange?.({ ...value, start_tabu_length: tabuLength });
                  }
                }}
              />
              <input
                type="number"
                min={value.start_tabu_length}
                step={1}
                className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
                value={value.end_tabu_length}
                onChange={(e) => {
                  const tabuLength = Number(e.currentTarget.value);
                  if (Number.isInteger(tabuLength) && tabuLength > 0) {
                    onChange?.({ ...value, end_tabu_length: tabuLength });
                  }
                }}
              />
              <input
                type="number"
                min={1}
                max={value.end_tabu_length}
                step={1}
                className="border border-gray-800 rounded px-2 py-0.5 bg-gray-800/30"
                value={value.delta_tabu_length}
                onChange={(e) => {
                  const tabuLength = Number(e.currentTarget.value);
                  if (Number.isInteger(tabuLength) && tabuLength > 0) {
                    onChange?.({ ...value, delta_tabu_length: tabuLength });
                  }
                }}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function Launcher(): JSX.Element {
  const [config, setConfig] = usePersistentState<Config>(
    "configuration",
    DEFAULT_CONFIG,
  );
  const [run, setRun] = useState<Run>();

  const [problems] = useApi<ProblemMetadata[]>("/api/problems", []);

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
          config,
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
  }, [config, problemIds, pushResults]);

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
    <div className="w-full h-full min-w-0 min-h-0 p-2 grid grid-cols-2 grid-rows-[35px_repeat(2,minmax(0,1fr))] gap-2">
      <div
        className={cl(
          "rounded bg-gray-900 w-full h-full border border-gray-800 py-1 px-2 text-gray-400 flex gap-2",
          run && "col-span-2",
        )}
      >
        <button
          className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
          onClick={() => {
            if (!run) {
              void launch();
            } else if (isRunActive) {
              void stop();
            } else {
              setRun(undefined);
            }
          }}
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
          <Configuration value={config} onChange={setConfig} />
          <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400"></div>
          <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400"></div>
        </>
      )}
      {run && <RunReport runData={run} />}
    </div>
  );
}
