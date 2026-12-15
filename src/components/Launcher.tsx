import { BoxSelect, BoxSelectIcon, Circle, Play, Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type JSX } from "react";
import { useApi } from '../util';
import { PROBLEM_METADATA } from '../../server/database/schema';

export function Launcher(): JSX.Element {
    const [problems,] = useApi<typeof PROBLEM_METADATA.$inferSelect[]>("/api/problems", []);

    const [pushResults, setPushResults] = useState(true);
    const [problemIds, setProblemIds] = useState<string[]>([]);
    const isEverythingSelected = useMemo(() => problems.length === problemIds.length, [problems, problemIds]);
    useEffect(() => {
        setProblemIds(problems.map(p => p.uid));
    }, [])

    const launch = useCallback(async () => {
        const data = new FormData();
        data.append("problems", JSON.stringify(problemIds));
        const response = await fetch("/api/run", {
            method: "POST",
            body: data
        });
    }, [pushResults, problemIds])

    return <div className="w-full h-full min-w-0 min-h-0 p-2 grid grid-cols-2 grid-rows-[35px_repeat(3,minmax(0,1fr))] gap-2">
        <div className="rounded bg-gray-900 w-full h-full border border-gray-800 py-1 px-2 text-gray-400 flex gap-2">
            <button className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
                onClick={() => launch()}>
                <Play size={16} /> RUN
            </button>
            <button className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
                onClick={() => setPushResults(s => !s)}>
                <Circle size={15}
                    fill={pushResults ? "#00EE00" : undefined}
                    color={pushResults ? "#008800" : undefined} /> PUSH RESULTS TO DATABASE
            </button>
        </div>
        <div className="row-span-4 rounded bg-gray-900 w-full h-full min-w-0 min-h-0 border border-gray-800 p-2 text-gray-400 flex flex-col gap-2">
            <div className="flex justify-between">
                <p>PROBLEM LIST:</p>
                <button className="flex gap-1 items-center border border-gray-700 rounded px-1 text-xs h-full cursor-pointer hover:bg-gray-800"
                    onClick={() => setProblemIds(p => isEverythingSelected ? [] : problems.map(p => p.uid))}>
                    <BoxSelect size={16} /> {isEverythingSelected ? "Deselect" : "Select"} All
                </button>
            </div>
            <div className="bg-gray-950 rounded p-1 w-full min-w-0 min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-max table-fixed">
                    <thead>
                        <tr className="border-b-2 border-gray-800">
                            <td className="text-center font-bold text-gray-300">RUN</td>
                            <td className="text-center font-bold text-gray-300">NAME</td>
                            <td className="text-center font-bold text-gray-300">VERT</td>
                            <td className="text-center font-bold text-gray-300">EDGE</td>
                            <td className="text-center font-bold text-gray-300">OPT</td>
                        </tr>
                    </thead>
                    <tbody>
                        {problems.map(p => (
                            <tr key={p.uid}
                                className="border-b border-gray-800/50 cursor-pointer hover:bg-gray-900/50"
                                onClick={() => setProblemIds(ids => ids.includes(p.uid)
                                    ? ids.filter(uid => uid !== p.uid)
                                    : [...ids, p.uid])}>
                                <td className="text-center">
                                    <input type="checkbox"
                                        checked={problemIds.includes(p.uid)}
                                        onChange={() => { }}
                                        onClick={event => event.stopPropagation()} />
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
        <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400">
            <p className="flex gap-2">INITIAL COLORING ALGORITHM:
                <select defaultValue="greedy">
                    <option value="greedy">GREEDY COLORING</option>
                    <option value="random">RANDOM COLORING</option>
                </select>
            </p>
        </div>
        <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400">LIMIT</div>
        <div className="rounded bg-gray-900 w-full h-full border border-gray-800 p-2 text-gray-400">TABU PARAMETERS</div>
    </div>
}