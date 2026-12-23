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
  updateRun
} from "./launcher/manager";
import { streamSSE } from "hono/streaming";
import { executeRun } from "./launcher";
import { LauncherRequestSchema, type LauncherRequest } from "./launcher-req";
import { useConfig } from "./launcher/configuration";
import { optimumsByTabuLength, totalColorsByTabuLength } from "./analytics";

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

app.get("/api/analytics/colorcount", (c) => {
  return c.json({ datasets: totalColorsByTabuLength() });
});

app.get("/api/analytics/optimum", (c) => {
  return c.json({ datasets: optimumsByTabuLength() });
});

app.post("/api/run", async (c) => {
  let body: LauncherRequest;
  try {
    body = LauncherRequestSchema.parse(await c.req.json());
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Request body must be valid JSON.";
    return c.json({ error: `Invalid launcher request: ${message}` }, 400);
  }

  const resolvedConfig = useConfig(body.config);
  const run = createRun(
    body.problems,
    resolvedConfig,
    body.pushResults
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