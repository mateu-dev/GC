import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import path from "path";
import process from "process";

const DATABASE_PATH = path.resolve(process.cwd(), process.env.DATABASE_PATH || "./run-data.db");
const sqlite = new Database(DATABASE_PATH, { fileMustExist: true });

export const db = drizzle({ client: sqlite });