import { serve } from '@hono/node-server'
import { Hono } from "hono";

export function startServer() {
    const app = new Hono();

    serve(app);
}