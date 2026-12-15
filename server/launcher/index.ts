import path from "path";
import { db } from "../database";
import { PROBLEM_METADATA } from "../database/schema";
import { PROBLEMS_DIRECTORY } from "../problems";
import { eq } from "drizzle-orm";
import { spawn } from "node:child_process";
import { performance } from "node:perf_hooks";

const PROGRAM_PATH = path.resolve(process.cwd(), "./program/Build/GraphColoring.exe")

async function runProgram(executable: string, args: string[] = []) {
    const start = performance.now();

    const result = await new Promise<string>((resolve, reject) => {
        const proc = spawn(executable, args);

        let stdout = "";
        let stderr = "";

        proc.stdout.on("data", data => stdout += data);
        proc.stderr.on("data", data => stderr += data);

        proc.on("error", reject);

        proc.on("close", code => {
            if (code === 0)
                resolve(stdout);
            else
                reject(new Error(stderr || `Exit code: ${code}`));
        });
    });

    return {
        stdout: result,
        elapsedMs: performance.now() - start
    };
}

type ProgramOutput = {
    problem: string,
    vert_count: number,
    load_time: number,

    limit_condition: string,
    initial_algorithm: string,
    initial_algorithm_time: number,
    initial_result: number,
    initial_collisions: number,

    total_time: number,
    final_result: number,
    final_collisions: number,

    snapshots: number[][],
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

        snapshots: JSON.parse(values.SNAPSHOTS)
    }

    return output;
}

type InitalColoringAlgorithm = { name: "greedy" } | { name: "random", seed?: number }

export async function launch(uid: string, init_algo: InitalColoringAlgorithm) {
    const problemMeta = db
        .select({ filepath: PROBLEM_METADATA.filename })
        .from(PROBLEM_METADATA)
        .where(eq(PROBLEM_METADATA.uid, uid))
        .get()!.filepath;

    const problemPath = path.join(PROBLEMS_DIRECTORY, problemMeta);

    const result = await runProgram(PROGRAM_PATH, [problemPath, ...Object.values(init_algo), "time", "30"]);
    const output = parseOutput(result.stdout);
    return {
        total_time_ns: Math.round(result.elapsedMs * 1000_000),
        output
    }
}