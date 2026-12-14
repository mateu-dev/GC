import path from "node:path";
import { writeFile } from "node:fs/promises";
import { PROBLEMS_DIRECTORY } from ".";
import { convertEdgeListToDimacs, normalizeDimacs, translateBinaryDimacs } from "../../scripts/problem-converters.ts";
import { parseCol } from "./parser";
import { insertProblemMetadata } from "./save-problems";

export async function writeProblemFile(file: File) {
    const filename = file.name.split(/[\\/]/).at(-1);
    if (!filename)
        throw new Error("The uploaded problem must have a filename.");

    const uploadedData = Buffer.from(await file.arrayBuffer());
    let outputFilename: string;
    let outputData: Buffer;

    if (filename.toLowerCase().endsWith(".txt")) {
        outputFilename = filename.replace(/\.txt$/i, ".col");
        outputData = convertEdgeListToDimacs(uploadedData, filename).data;
    } else if (filename.toLowerCase().endsWith(".col.b")) {
        outputFilename = filename.replace(/\.b$/i, "");
        const translated = translateBinaryDimacs(uploadedData, filename);
        outputData = normalizeDimacs(translated, outputFilename).data;
    } else if (filename.toLowerCase().endsWith(".col")) {
        outputFilename = filename;
        outputData = normalizeDimacs(uploadedData, filename).data;
    } else {
        throw new Error("Unsupported problem file type. Upload a .txt, .col, or .col.b file.");
    }

    parseCol(outputData.toString("utf8"));
    await writeFile(path.join(PROBLEMS_DIRECTORY, outputFilename), outputData);
    return insertProblemMetadata(outputFilename, undefined, "Manual problem upload");
}