import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  getProblems as getAvailableProblems,
  getProblem,
} from "./problems/save-problems";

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

serve(app);
console.log("Server started");
