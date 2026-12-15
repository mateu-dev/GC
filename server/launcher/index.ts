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

function parseOutput(stdout: string) {
    const values: Record<string, string> = {};

    for (const line of stdout.split(/\r?\n/)) {
        const match = line.match(/^([^:]+):\s*(.+)$/);

        if (match) {
            values[match[1].trim()] = match[2].trim();
        }
    }

    return values;
}

export async function launch(uid: string) {
    const problemMeta = db
        .select({ filepath: PROBLEM_METADATA.filename })
        .from(PROBLEM_METADATA)
        .where(eq(PROBLEM_METADATA.uid, uid))
        .get()!.filepath;

    const problemPath = path.join(PROBLEMS_DIRECTORY, problemMeta);

    const result = await runProgram(PROGRAM_PATH, [problemPath]);
    const output = parseOutput(result.stdout);
    return {
        output,
        total_time_ns: Math.round(result.elapsedMs * 1000_000)
    }
}