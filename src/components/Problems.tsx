import { useState, type JSX } from "react";
import { cl, useApi } from "../util";
import { List, RefreshCcw, Table } from "lucide-react";

type ProblemMeta = {
  uid: string;
  filename: string;
  vertices: number;
  edges: number;
  optimal_result: number | null;
};

const VIEW_MODES = ["cards", "list"] as const;
type ViewModes = (typeof VIEW_MODES)[number];

function ProblemCard({ problem }: { problem: ProblemMeta }): JSX.Element {
  const title = problem.filename.split("/").at(-1);
  const hasOptimum = !!problem.optimal_result;
  return (
    <div className="w-full bg-gray-900 rounded border border-gray-800 text-gray-500 p-4 flex justify-between cursor-pointer">
      <div>
        <h4 className="text-gray-400">{title}</h4>
        <p className="text-xs text-gray-600">{problem.filename}</p>
      </div>
      <div
        className={cl("h-full font-semibold", hasOptimum && "text-gray-400")}
      >
        {problem.optimal_result ?? "??"}
      </div>
    </div>
  );
}

function ProblemTableRow({ problem }: { problem: ProblemMeta }): JSX.Element {
  const title = problem.filename.split("/").at(-1);
  const hasOptimum = !!problem.optimal_result;
  return (
    <tr className="text-gray-500 border-b border-gray-900/50">
      <td className="px-4 break-all">
        <h4 className="text-gray-400">{title}</h4>
      </td>
      <td className="break-all">
        <div>
          {problem.filename}
          <p className="text-xs text-gray-600">{problem.uid}</p>
        </div>
      </td>
      <td className="text-center">{problem.vertices}</td>
      <td className="text-center">{problem.edges}</td>
      <td
        className={cl(
          "text-center font-semibold",
          hasOptimum && "text-gray-400",
        )}
      >
        {problem.optimal_result ?? "??"}
      </td>
    </tr>
  );
}

export function Problems(): JSX.Element {
  const [problems, refreshProblems] = useApi<ProblemMeta[]>(
    "/api/problems",
    [],
  );

  const [view, setView] = useState<ViewModes>(VIEW_MODES[0]);

  return (
    <div className="w-full h-full min-w-0 min-h-0 p-4 flex flex-col">
      <div className="w-full shrink-0 bg-gray-900 text-gray-300 rounded flex p-4 justify-between">
        <h3 className="h-full font-bold">LIST · {problems.length} PROBLEMS</h3>
        <div className="flex flex-row-reverse gap-1">
          <button
            className="p-2 bg-gray-700/30 rounded cursor-pointer"
            onClick={refreshProblems}
          >
            <RefreshCcw size={14} />
          </button>
          <button
            className="p-2 bg-gray-700/30 rounded cursor-pointer"
            onClick={() => setView(view === "cards" ? "list" : "cards")}
          >
            {view === "cards" ? <List size={14} /> : <Table size={14} />}
          </button>
        </div>
      </div>
      {view === "cards" ? (
        <div className="w-full min-w-0 min-h-0 px-2 flex-1 overflow-y-auto overflow-x-hidden grid grid-cols-4 content-start gap-2 mt-4 py-4">
          {problems.map((problem) => (
            <ProblemCard problem={problem} />
          ))}
        </div>
      ) : (
        <div className="w-full min-w-0 min-h-0 flex-1 overflow-y-auto overflow-x-hidden mt-4">
          <table className="w-full table-fixed">
            <colgroup>
              <col className="w-[20%]" />
              <col className="w-[40%]" />
              <col className="w-[12%]" />
              <col className="w-[12%]" />
              <col className="w-[16%]" />
            </colgroup>
            <thead className="bg-gray-950 text-gray-400 sticky top-0">
              <tr>
                <td className="text-center font-bold">NAME</td>
                <td className="text-center font-bold">FILENAME</td>
                <td className="text-center font-bold">VERTICES</td>
                <td className="text-center font-bold">EDGES</td>
                <td className="text-center font-bold">OPTIMUM</td>
              </tr>
            </thead>
            <tbody>
              {problems.map((problem) => (
                <ProblemTableRow problem={problem} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
