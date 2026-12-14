import { useMemo, useState, type JSX } from "react";
import { cl, useApi } from "../util";
import { ArrowDown01, ArrowDownAZ, ArrowUp01, ArrowUpAZ, GraphStar, List, Plus, RefreshCcw, SquareArrowDownLeftEnter, Table } from "lucide-react";
import { UploadDialog } from "./dialog/UploadDialog";
import { ProblemPreview } from "./dialog/ProblemPreview";
import { PROBLEM_METADATA } from '../../server/database/schema';

type ProblemMeta = typeof PROBLEM_METADATA.$inferSelect;

const VIEW_MODES = ["cards", "list"] as const;
type ViewModes = (typeof VIEW_MODES)[number];

function ProblemCard({ problem }: { problem: ProblemMeta }): JSX.Element {
  const title = problem.filename.split("/").at(-1);
  const hasOptimum = !!problem.optimal_result;
  return (
    <div className="w-full bg-gray-900 rounded border border-gray-800 text-gray-500 p-4 flex justify-between cursor-pointer"
      onClick={() => ProblemPreview.call({ uid: problem.uid })}>
      <div>
        <h4 className="text-gray-400 font-bold"><GraphStar /> {title}</h4>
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

function ProblemTable({ problems }: { problems: ProblemMeta[] }): JSX.Element {
  const [orderBy, setOrderBy] = useState<keyof ProblemMeta>("filename");
  const [reversed, setReversed] = useState(false);

  const orderedProblems = useMemo(() => {
    return problems.sort((a, b) => {
      const aValue = a[orderBy] ?? Infinity;
      const bValue = b[orderBy] ?? Infinity;

      if (aValue < bValue)
        return reversed ? 1 : -1;
      if (aValue > bValue)
        return reversed ? -1 : 1;

      return 0;
    });
  }, [problems, orderBy, reversed]);

  return (
    <table className="w-full table-fixed">
      <colgroup>
        <col className="w-[20%]" />
        <col className="w-[40%]" />
        <col className="w-[12%]" />
        <col className="w-[12%]" />
        <col className="w-[10%]" />
        <col className="w-[25%]" />
      </colgroup>
      <thead className="bg-gray-950 text-gray-400 sticky top-0">
        <tr>
          <td className="text-center font-bold"
            onClick={() => orderBy == "filename" ? setReversed(rev => !rev) : setOrderBy("filename")}>
            <p className="flex items-center justify-center gap-1">
              NAME
            </p>
          </td>
          <td className="text-center font-bold"
            onClick={() => orderBy == "filename" ? setReversed(rev => !rev) : setOrderBy("filename")}>
            <p className="flex items-center justify-center gap-1">
              FILENAME {orderBy === "filename" && (reversed ? <ArrowUpAZ /> : <ArrowDownAZ />)}
            </p>
          </td>
          <td className="text-center font-bold" onClick={() => orderBy == "vertices" ? setReversed(rev => !rev) : setOrderBy("vertices")}>
            <p className="flex items-center justify-center gap-1">
              VERTICES {orderBy === "vertices" && (reversed ? <ArrowUp01 /> : <ArrowDown01 />)}
            </p>
          </td>
          <td className="text-center font-bold" onClick={() => orderBy == "edges" ? setReversed(rev => !rev) : setOrderBy("edges")}>
            <p className="flex items-center justify-center gap-1">
              EDGES {orderBy === "edges" && (reversed ? <ArrowUp01 /> : <ArrowDown01 />)}
            </p>
          </td>
          <td className="text-center font-bold" onClick={() => orderBy == "optimal_result" ? setReversed(rev => !rev) : setOrderBy("optimal_result")}>
            <p className="flex items-center justify-center gap-1">
              OPTIMUM {orderBy === "optimal_result" && (reversed ? <ArrowUp01 /> : <ArrowDown01 />)}
            </p>
          </td>
          <td className="text-center font-bold" onClick={() => orderBy == "createdAt" ? setReversed(rev => !rev) : setOrderBy("createdAt")}>
            <p className="flex items-center justify-center gap-1">
              CREATED {orderBy === "createdAt" && (reversed ? <ArrowUp01 /> : <ArrowDown01 />)}
            </p>
          </td>
        </tr>
      </thead>
      <tbody>
        {orderedProblems.map((problem) => (
          <ProblemTableRow problem={problem} />
        ))}
      </tbody>
    </table>
  );
}

function ProblemTableRow({ problem }: { problem: ProblemMeta }): JSX.Element {
  const title = problem.filename.split("/").at(-1);
  const hasOptimum = !!problem.optimal_result;
  return (
    <tr className="text-gray-500 border-b border-gray-900/50 hover:bg-gray-900/40">
      <td className="px-4 break-all">
        <p className="py-1 px-3 flex gap-1 items-center justify-between cursor-pointer hover:bg-gray-700/25 rounded"
          onClick={() => ProblemPreview.call({ uid: problem.uid })}>
          <h4 className="text-gray-400">{title}</h4>
          <SquareArrowDownLeftEnter size={16} />
        </p>
      </td>
      <td className="break-all">
        <div>
          {problem.filename}
          <p className="text-xs text-gray-600">{problem.origin}</p>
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
      <td className="text-center">{problem.createdAt.toLocaleString("en-GB", { timeZone: "UTC" })}</td>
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
      <UploadDialog />
      <ProblemPreview />
      <div className="w-full shrink-0 bg-gray-900 text-gray-300 rounded flex p-4 justify-between">
        <h3 className="h-full font-bold">LIST · {problems.length} PROBLEMS</h3>
        <div className="flex flex-row-reverse gap-1">
          <button
            className="px-4 py-2 bg-gray-700/20 rounded cursor-pointer border border-dashed border-gray-700 hover:bg-gray-700/50"
            onClick={async () => await UploadDialog.upsert().then(res => res && refreshProblems())}
          >
            <p className="flex gap-1 items-center">
              <Plus size={14} />
              Upload
            </p>
          </button>
          <button
            className="p-2 bg-gray-700/30 rounded cursor-pointer aspect-square grid place-items-center hover:bg-gray-700/50"
            onClick={refreshProblems}
          >
            <RefreshCcw size={14} />
          </button>
          <button
            className="p-2 bg-gray-700/30 rounded cursor-pointer aspect-square grid place-items-center hover:bg-gray-700/50"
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
          <ProblemTable problems={problems} />
        </div>
      )}
    </div>
  );
}
