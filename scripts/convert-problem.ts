import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { convertEdgeListToDimacs } from "./problem-converters.ts";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "..");
const DEFAULT_INPUT = path.join(PROJECT_ROOT, "problems", "gc_1000.txt");

async function main(): Promise<void> {
  const [inputArgument, outputArgument, ...extraArguments] = process.argv.slice(2);
  if (extraArguments.length > 0)
    throw new Error("Usage: npm run convert:problem -- [input.txt] [output.col]");

  const inputPath = inputArgument ? path.resolve(inputArgument) : DEFAULT_INPUT;
  const outputPath = outputArgument
    ? path.resolve(outputArgument)
    : inputPath.replace(/\.txt$/i, ".col");
  if (outputPath === inputPath || !/\.col$/i.test(outputPath))
    throw new Error("The output must be a .col file different from the input.");

  const converted = convertEdgeListToDimacs(await readFile(inputPath), path.basename(inputPath));
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, converted.data);
  console.log(
    `Converted ${inputPath} to ${outputPath} (${converted.vertices} vertices, ${converted.edges} edges).`,
  );
}

main().catch(error => {
  console.error("Problem conversion failed:", error);
  process.exitCode = 1;
});
