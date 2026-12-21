import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  getProblems as getAvailableProblems,
  getProblem,
} from "./problems/save-problems";
import { writeProblemFile } from "./problems/upload";
import {
  cancelRun,
  createRun,
  getRun,
  subscribeToRun,
  updateRun,
  type InitialColoringAlgorithm,
  type RunCondition,
} from "./launcher/manager";
import { streamSSE } from "hono/streaming";
import { executeRun } from "./launcher";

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
    allowMethods: ["GET", "POST", "DELETE"],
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
});

app.post("/api/run", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON." }, 400);
  }

  if (
    !isRecord(body) ||
    !isStringArray(body.problems) ||
    body.problems.length === 0
  ) {
    return c.json({ error: "At least one problem ID is required." }, 400);
  }
  if (new Set(body.problems).size !== body.problems.length) {
    return c.json({ error: "Problem IDs must not contain duplicates." }, 400);
  }

  const initialAlgorithm = parseInitialAlgorithm(body.initialAlgorithm);
  if (!initialAlgorithm) {
    return c.json({ error: "Invalid initial coloring algorithm." }, 400);
  }

  const condition = parseRunCondition(body.condition);
  if (!condition) {
    return c.json({ error: "Invalid run condition." }, 400);
  }

  const tabuLength = parseTabuLength(body.tabu_length);
  if (tabuLength === undefined) {
    return c.json({ error: "Tabu length must be a positive 32-bit integer." }, 400);
  }
  const pushResults = body.pushResults === undefined ? false : body.pushResults;
  if (typeof pushResults !== "boolean") {
    return c.json({ error: "pushResults must be a boolean." }, 400);
  }

  const availableProblemIds = new Set(
    getAvailableProblems().map((problem) => problem.uid),
  );
  if (!body.problems.every((problem) => availableProblemIds.has(problem))) {
    return c.json({ error: "One or more problem IDs do not exist." }, 400);
  }

  const run = createRun(
    body.problems,
    initialAlgorithm,
    condition,
    tabuLength,
    pushResults,
  );
  void executeRun(run.id).catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : "The run failed unexpectedly.";
    console.error(`Run ${run.id} failed to start:`, error);
    updateRun(run.id, {
      status: "failed",
      currentProblems: [],
      error: message,
    });
  });

  return c.json(run, 202);
});

app.delete("/api/run/:id", (c) => {
  const run = cancelRun(c.req.param("id"));
  if (!run) {
    return c.json({ error: "Run not found" }, 404);
  }

  return c.json(run);
});

app.get("/api/run/:id/live", (c) => {
  const id = c.req.param("id");

  if (!getRun(id)) {
    return c.json({ error: "Run not found" }, 404);
  }

  return streamSSE(c, async (stream) => {
    let writes = Promise.resolve();
    const send = (event: string, data: unknown) => {
      writes = writes.then(() =>
        stream.writeSSE({ event, data: JSON.stringify(data) }),
      );
      return writes;
    };

    const unsubscribe = subscribeToRun(id, ({ event, data }) => {
      void send(event, data).catch(() => stream.abort());
    });
    stream.onAbort(unsubscribe);

    const currentRun = getRun(id);
    if (currentRun) {
      await send("run", currentRun);
    }

    while (!stream.aborted) {
      await stream.sleep(15_000);
      if (!stream.aborted) {
        await send("heartbeat", { id });
      }
    }
  });
});

serve(app);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string" && item.trim().length > 0)
  );
}

function isInt32(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= -2_147_483_648 &&
    value <= 2_147_483_647
  );
}

function parseInitialAlgorithm(
  value: unknown,
): InitialColoringAlgorithm | undefined {
  if (value === undefined) {
    return { name: "greedy" };
  }
  if (!isRecord(value)) {
    return undefined;
  }
  if (value.name === "greedy") {
    return { name: "greedy" };
  }
  if (value.name === "random") {
    const seed = value.seed ?? -1;
    return isInt32(seed) ? { name: "random", seed } : undefined;
  }

  return undefined;
}

function parseRunCondition(value: unknown): RunCondition | undefined {
  if (value === undefined) {
    return { name: "time", seconds: 30 };
  }
  if (!isRecord(value)) {
    return undefined;
  }
  if (
    value.name === "iterations" &&
    isInt32(value.iterations) &&
    value.iterations > 0
  ) {
    return { name: "iterations", iterations: value.iterations };
  }
  if (value.name === "time" && isInt32(value.seconds) && value.seconds > 0) {
    return { name: "time", seconds: value.seconds };
  }

  return undefined;
}

function parseTabuLength(value: unknown): number | undefined {
  if (value === undefined) {
    return 10;
  }
  return isInt32(value) && value > 0 ? value : undefined;
}
