import { useEffect, useMemo, useState, type JSX } from "react";
import type { Input, Result } from "../db-types";

function DashboardSidebar(): JSX.Element {
    return (
        <div className="w-full h-full bg-gray-900 border-r border-gray-800 shadow-2xl flex flex-col items-center justify-start gap-1 py-4 px-1">
            <h3 className="text-gray-100 text-lg font-semibold w-full text-center">Dashboard</h3>
            <hr className="w-full border-gray-800" />
        </div>);
}

const formatTime = (time: number): string => {
    if (time < 1) {
        const nanoseconds = Number((time * 1000).toFixed(3));
        return `${nanoseconds}ns`;
    } else if (time < 1000) return `${time}ms`;
    const seconds = (time / 1000).toFixed(2);
    return `${seconds}s`;
}

export function ResultRow({ result, className }: { result: Result<Input>; className?: string }): JSX.Element {
    const isOptimal = result.num_colors_result === result.input_file.optimal_result;
    const hasOptimal = result.input_file.optimal_result > 0;

    return (
        <tr
            key={result._id}
            className={`text-gray-300 transition-colors odd:bg-gray-950 even:bg-gray-900/40 hover:bg-gray-800/70 ${className}`}
        >
            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-400">{result._id}</td>
            <td className="px-4 py-3 font-medium text-gray-200">{result.input_file ? result.input_file.filename : 'N/A'}</td>
            <td className="px-4 py-3 text-center">{result.input_file ? result.input_file.vertex_count : 'N/A'}</td>
            <td className={`px-4 py-3 ${hasOptimal ? '' : 'text-gray-700 text-xs'} text-center`}>
                {hasOptimal ? result.input_file.optimal_result : 'UNKNOWN'}
            </td>
            <td className={`px-4 py-3 ${hasOptimal ? (isOptimal ? 'text-green-400' : 'text-red-400') : ''} text-center`}>
                {result.num_colors_result}
            </td>
            <td className="px-4 py-3 text-center">{formatTime(result.time_taken)}</td>
            <td className="px-4 py-3 text-center">{result.max_iter_between ? result.max_iter_between : <span className="text-gray-500 text-xs">N/A</span>}</td>
            <td className="px-4 py-3 text-center">{result.max_time_between ? formatTime(result.max_time_between) : <span className="text-gray-500 text-xs">N/A</span>}</td>
        </tr>
    )
}

export function GroupedResultRow({ results }: { results: Result<Input>[] }): JSX.Element {
    const inputFile = results[0].input_file;
    const hasOptimal = inputFile.optimal_result > 0;

    const best = results.reduce((prev, curr) => (curr.num_colors_result < prev.num_colors_result ? curr : prev), results[0]);
    const isOptimal = best.num_colors_result === inputFile.optimal_result;

    const [isExpanded, setIsExpanded] = useState(false);

    return (
        <>
            <tr
                key={best._id}
                className="text-gray-300 transition-colors odd:bg-gray-950 even:bg-gray-900/40 hover:bg-gray-800/70 cursor-pointer"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-400">{best._id}</td>
                <td className="px-4 py-3 font-medium text-gray-200">{inputFile.filename}</td>
                <td className="px-4 py-3 text-center">{inputFile.vertex_count}</td>
                <td className={`px-4 py-3 ${hasOptimal ? '' : 'text-gray-700 text-xs'} text-center`}>
                    {hasOptimal ? inputFile.optimal_result : 'UNKNOWN'}
                </td>
                <td className={`px-4 py-3 ${hasOptimal ? (isOptimal ? 'text-green-400' : 'text-red-400') : ''} text-center`}>
                    {best.num_colors_result}
                </td>
                <td className="px-4 py-3 text-center">{formatTime(best.time_taken)}</td>
                <td className="px-4 py-3 text-center">{best.max_iter_between ? best.max_iter_between : <span className="text-gray-500 text-xs">N/A</span>}</td>
                <td className="px-4 py-3 text-center">{best.max_time_between ? formatTime(best.max_time_between) : <span className="text-gray-500 text-xs">N/A</span>}</td>
            </tr>
            {isExpanded && results.map((result, index) => (<ResultRow key={result._id || index} result={result} className="text-gray-500 opacity-50 px-4" />))}
        </>
    )
}

export function Dashboard(): JSX.Element {
    const [results, setResults] = useState<Result<Input>[]>([]);
    const [inputs, setInputs] = useState<Input[]>([]);
    useEffect(() => {
        const fetchData = async () => {
            const req = await fetch('http://localhost:3000/results/data');
            const data = (await req.json()).data as Result[];
            const reqInputs = await fetch('http://localhost:3000/inputs/data');
            const dataInputs = (await reqInputs.json()).data as Input[];

            const hydratedResults = data
                .filter((result) => result.num_colors_result > 0)
                .map((result) => {
                    const input = dataInputs.find((input) => input._id === result.input_file);
                    return input
                        ? ({ ...result, input_file: input } as unknown as Result<Input>)
                        : null;
                })
                .filter((result): result is Result<Input> => result !== null);

            setInputs(dataInputs);
            setResults(hydratedResults);
        };

        fetchData();
    }, []);

    const [isGrouped, setIsGrouped] = useState(false);
    const groupedResults = useMemo<{ [input_id: number]: Result<Input>[] }>(() => {
        return results.reduce<{ [input_id: number]: Result<Input>[] }>((acc, result) => {
            const inputId = result.input_file._id;
            if (!acc[inputId]) {
                acc[inputId] = [];
            }
            acc[inputId].push(result);
            return acc;
        }, {})
    }, [results, isGrouped]);

    return (
        <div className="w-screen h-screen bg-gray-950 grid grid-cols-[15%_85%]">
            <DashboardSidebar />
            <div className="w-full h-full flex flex-col overflow-auto px-2">
                <div className="w-full flex flex-row items-center justify-between py-1">
                    <p className="text-gray-500 text-xs text-left px-4 py-1">Results: <span>{results.length}</span> | Inputs: <span>{inputs.length}</span></p>
                    <div className="flex flex-row items-center justify-end gap-1 px-0.5 py-0.5 bg-gray-900 rounded-xl shadow-md">
                        <button className={`${!isGrouped ? 'bg-gray-950' : 'hover:bg-gray-800'} text-gray-600 hover:text-white py-1 px-3 rounded-xl text-sm cursor-pointer`}
                            onClick={() => setIsGrouped(false)} >
                            All
                        </button>
                        <button className={`${isGrouped ? 'bg-gray-950' : 'hover:bg-gray-800'} text-gray-600 hover:text-white py-1 px-3 rounded-xl text-sm cursor-pointer`}
                            onClick={() => setIsGrouped(true)} >
                            Grouped
                        </button>
                    </div>
                </div>
                <div className="mx-4 mb-4 overflow-auto border border-gray-800 shadow-lg">
                    <table className="w-full border-collapse text-sm">
                        <thead className="bg-gray-900 text-xs uppercase sticky top-0 tracking-wide text-gray-400">
                            <tr>
                                <th className="px-4 text-left font-semibold" rowSpan={2}>ID</th>
                                <th className="px-4 py-1 text-center font-semibold" colSpan={3}>Input File</th>
                                <th className="px-4 text-center font-semibold" rowSpan={2}>Colors</th>
                                <th className="px-4 text-center font-semibold" rowSpan={2}>Time</th>
                                <th className="px-4 text-center font-semibold" rowSpan={2}>Max Iterations</th>
                                <th className="px-4 text-center font-semibold" rowSpan={2}>Max Time Between Iterations</th>
                            </tr>
                            <tr>
                                <th className="px-4 py-1 text-left font-semibold">Filename</th>
                                <th className="px-4 py-1 text-center font-semibold">Vertices</th>
                                <th className="px-4 py-1 text-center font-semibold">Optimal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-800">
                            {
                                isGrouped ? Object.values(groupedResults).map((group, index) => (
                                    <GroupedResultRow key={group[0]._id || index} results={group} />
                                ))
                                    :
                                    results.map((result, index) => (
                                        <ResultRow key={result._id || index} result={result} />
                                    ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    )
}