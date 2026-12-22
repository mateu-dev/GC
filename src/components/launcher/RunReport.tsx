import { Ban, CircleCheckBig, CircleExclamationPoint, Clock, Loader, OctagonExclamationPoint } from "lucide-react";
import { type JSX, useMemo } from "react";
import type { PROBLEM_METADATA } from "../../../server/database/schema";
import type { Run } from "../../../server/launcher/manager";
import { cl, useApi } from "../../util";

function formatMilliseconds(durationNs: number | undefined): string {
  if (durationNs === undefined) return "-";

  if (durationNs >= 60_000_000_000)
    return `${(durationNs / 60_000_000_000).toFixed(2)} min`;
  if (durationNs >= 1_000_000_000)
    return `${(durationNs / 1_000_000_000).toFixed(2)} s`;
  if (durationNs >= 1_000_000)
    return `${(durationNs / 1_000_000).toFixed(2)} ms`;
  if (durationNs >= 1_000)
    return `${(durationNs / 1_000).toFixed(2)} us`;
  return `${durationNs.toFixed(2)} ns`;
}

export function RunReport({ runData }: { runData: Run }): JSX.Element {
  const [problems] = useApi<(typeof PROBLEM_METADATA.$inferSelect)[]>(
    "/api/problems",
    [],
  );
  const hasProblemList = Array.isArray(runData.problems);
  const filteredProblems = useMemo(
    () =>
      hasProblemList
        ? problems.filter((p) => runData.problems.includes(p.uid))
        : [],
    [hasProblemList, problems, runData.problems],
  );
  const resultsByProblem = useMemo(
    () =>
      new Map(runData.problemResults.map((result) => [result.problem, result])),
    [runData.problemResults],
  );
  const saveErrorCount = runData.problemResults.filter(
    (result) => result.saveError,
  ).length;

  return (
    <div className="p-1 w-full min-w-0 min-h-0 flex-1 overflow-auto col-span-2 row-span-3">
      {!hasProblemList && (
        <p className="text-red-400" role="alert">
          Run data is missing its problem list.
        </p>
      )}
      {saveErrorCount > 0 && (
        <p className="text-amber-400" role="alert">
          Database save failed for {saveErrorCount} result
          {saveErrorCount === 1 ? "" : "s"}; see affected statuses for details.
        </p>
      )}
      <table className="w-full min-w-max table-fixed">
        <thead className="border-b border-gray-900 sticky top-0 bg-gray-950/90">
          <tr>
            <td className="text-center font-bold text-gray-300" rowSpan={2}>
              ID
            </td>
            <td className="text-center font-bold text-gray-300" rowSpan={2}>
              STATUS
            </td>
            <td className="text-center font-bold text-gray-300" colSpan={4}>
              PROBLEM
            </td>
            <td className="text-center font-bold text-gray-300" colSpan={3}>
              INITIAL
            </td>
            <td className="text-center font-bold text-gray-300" colSpan={3}>
              FINAL
            </td>
          </tr>
          <tr>
            <td className="text-center text-gray-300 p-1">NAME</td>
            <td className="text-center text-gray-300 p-1">VERT</td>
            <td className="text-center text-gray-300 p-1">EDGE</td>
            <td className="text-center text-gray-300 p-1">OPTM</td>

            <td className="text-center text-gray-300 p-1">COLORS</td>
            <td className="text-center text-gray-300 p-1">COLISIONS</td>
            <td className="text-center text-gray-300 p-1">DURATION</td>

            <td className="text-center text-gray-300 p-1">COLORS</td>
            <td className="text-center text-gray-300 p-1">COLISIONS</td>
            <td className="text-center text-gray-300 p-1">DURATION</td>
          </tr>
        </thead>
        <tbody>
          {filteredProblems.map((p, i) => {
            const result = resultsByProblem.get(p.uid);

            const isInitialOptimum =
              result?.output?.initial_result === p.optimal_result;
            const isOptimum = result?.output?.final_result === p.optimal_result;

            const isInvalid =
              result?.output && result?.output?.final_collisions !== 0;

            return (
              <tr
                key={p.uid}
                className={cl(
                  "border-b border-gray-900/30",
                  isInvalid && "bg-red-500/20",
                  isOptimum && "bg-green-500/5",
                )}
              >
                <td className="p-1 text-center text-gray-500">{i}</td>
                <td
                  className="p-1 text-center text-gray-500"
                  title={result?.saveError ?? result?.error ?? runData.error}
                >
                  <div className="grid place-items-center">
                    {
                      {
                        cancelled: <Ban />,
                        completed: result?.saveError ? (
                          <CircleExclamationPoint color="orange" />
                        ) : isInvalid ? (
                          <CircleExclamationPoint color="red" />
                        ) : (
                          <CircleCheckBig
                            size={20}
                            className="text-green-900"
                          />
                        ),
                        failed: <OctagonExclamationPoint />,
                        queued: <Clock size={20} className="text-gray-700" />,
                        running: <Loader className="animate-spin" />,
                      }[result!.status]
                    }
                  </div>
                </td>
                <td className="p-1 text-gray-500">{p.filename}</td>
                <td className="p-1 text-center text-gray-500">{p.vertices}</td>
                <td className="p-1 text-center text-gray-500">{p.edges}</td>
                <td className="p-1 text-center text-gray-500">
                  {p.optimal_result ?? "-"}
                </td>
                <td
                  className={cl(
                    "p-1 text-center",
                    isInitialOptimum ? "text-green-400" : "text-gray-500",
                  )}
                >
                  {result?.output?.initial_result ?? "-"}
                </td>
                <td className="p-1 text-center text-gray-500">
                  {result?.output?.initial_collisions ?? "-"}
                </td>
                <td className="p-1 text-center text-gray-500">
                  {formatMilliseconds(result?.output?.initial_algorithm_time)}
                </td>
                <td
                  className={cl(
                    "p-1 text-center",
                    isOptimum ? "text-green-400" : "text-gray-500",
                  )}
                >
                  {result?.output?.final_result ?? "-"}
                </td>
                <td
                  className={cl(
                    "p-1 text-center",
                    isInvalid ? "text-red-500 font-bold" : "text-gray-500",
                  )}
                >
                  {result?.output?.final_collisions ?? "-"}
                </td>
                <td className="p-1 text-center text-gray-500">
                  {formatMilliseconds(result?.output?.total_time)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
