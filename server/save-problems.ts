import fs from "fs";
import path from "path";

const PROBLEMS_DIRECTORY = path.resolve(__dirname, "../problems");

function fetchProblems(): string[] {
  return fs.readdirSync(PROBLEMS_DIRECTORY);
}

function processProblems(): void {
    
}
