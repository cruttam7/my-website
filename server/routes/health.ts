import type { FastifyPluginAsync } from "fastify";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "../config.js";

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")) as { version: string };

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get("/health", async (_req, reply) => {
    let db = "ok";
    try {
      app.store.ping();
    } catch {
      db = "error";
    }
    reply.header("cache-control", "no-store");
    return {
      status: db === "ok" ? "ok" : "degraded",
      version: pkg.version,
      node: process.version,
      platform: process.platform,
      server: app.config.serverLabel,
      uptimeSeconds: Math.round(process.uptime()),
      startedAt: app.startedAt.toISOString(),
      time: new Date().toISOString(),
      checks: { database: db },
    };
  });
};
