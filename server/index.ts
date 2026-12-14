import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  getProblems as getAvailableProblems,
  getProblem,
} from "./problems/save-problems";
import { mkdir, writeFile } from "fs";
import path from "path";
import { writeProblemFile } from "./problems/upload";

const app = new Hono();
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

app.use(
  "/api/*",
  cors({
    origin: (origin) => (allowedOrigins.has(origin) ? origin : undefined),
    allowMethods: ["GET"],
    allowHeaders: ["Content-Type"],
    maxAge: 600,
  }),
);

app.get("/api/problems", (c) => {
  return c.json(getAvailableProblems());
});

app.get("/api/problem/:uid", (c) => {
  const uid = c.req.param("uid");
  return c.json(getProblem(uid));
});

app.post("/api/problems/upload", async (c) => {
  const body = await c.req.parseBody();
  const file = body["file"];

  if (!(file instanceof File)) {
    return c.json({ error: "Missing file" }, 400);
  }

  const id = await writeProblemFile(file);
  return c.json({ id });
})

serve(app);
console.log("Server started");
