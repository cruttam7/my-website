import crypto from "node:crypto";
import type { ServerResponse } from "node:http";
import type { FastifyPluginAsync } from "fastify";
import { apply, DemoError, isKind, seed } from "../demo/logic.js";

const DAY = 24 * 60 * 60 * 1000;
const MAX_STREAMS = 300;
const ROOM = /^[a-f0-9]{32}$/;

/**
 * Working demos. Each visitor gets a private room with a long random id, saved in SQLite and
 * deleted after a day. Every screen open on a room gets changes at once over server-sent events.
 */
export const demoRoutes: FastifyPluginAsync = async (app) => {
  const screens = new Map<string, Set<ServerResponse>>();
  let open = 0;

  const tidy = () => app.store.deleteDemosBefore(Date.now() - DAY);
  tidy();
  const cleaner = setInterval(tidy, 60 * 60 * 1000);
  const beat = setInterval(() => {
    for (const set of screens.values()) for (const res of set) res.write(": still here\n\n");
  }, 25_000);
  cleaner.unref();
  beat.unref();
  app.addHook("preClose", async () => {
    clearInterval(cleaner);
    clearInterval(beat);
    for (const set of screens.values()) for (const res of set) res.end();
  });

  app.addHook("onRequest", async (_req, reply) => {
    reply.header("cache-control", "no-store");
  });

  app.post<{ Params: { kind: string } }>(
    "/demo/:kind",
    { config: { rateLimit: { max: 30, timeWindow: "10 minutes" } } },
    async (req, reply) => {
      const { kind } = req.params;
      if (!isKind(kind)) return reply.status(404).send({ error: "not_found", message: "No such demo." });
      const id = crypto.randomBytes(16).toString("hex");
      const state = seed(kind, new Date());
      app.store.saveDemo(id, JSON.stringify(state));
      return reply.status(201).send({ room: id, state });
    },
  );

  app.get<{ Params: { room: string } }>("/demo/rooms/:room", async (req, reply) => {
    const json = ROOM.test(req.params.room) ? app.store.getDemo(req.params.room) : undefined;
    if (!json) return reply.status(404).send({ error: "not_found", message: "This demo has finished." });
    return { state: JSON.parse(json) };
  });

  app.post<{ Params: { room: string } }>(
    "/demo/rooms/:room/actions",
    { config: { rateLimit: { max: 90, timeWindow: "1 minute" } }, bodyLimit: 2048 },
    async (req, reply) => {
      const { room } = req.params;
      const json = ROOM.test(room) ? app.store.getDemo(room) : undefined;
      if (!json) return reply.status(404).send({ error: "not_found", message: "This demo has finished." });
      try {
        // Read, check and save happen in one go with nothing in between, so two people can't take the same slot.
        const state = apply(JSON.parse(json), req.body, new Date());
        const next = JSON.stringify(state);
        app.store.saveDemo(room, next);
        for (const res of screens.get(room) ?? []) res.write(`data: ${next}\n\n`);
        return { state };
      } catch (err) {
        if (err instanceof DemoError) return reply.status(409).send({ error: "not_allowed", message: err.message });
        throw err;
      }
    },
  );

  app.get<{ Params: { room: string } }>("/demo/rooms/:room/live", async (req, reply) => {
    const { room } = req.params;
    const json = ROOM.test(room) ? app.store.getDemo(room) : undefined;
    if (!json) return reply.status(404).send({ error: "not_found", message: "This demo has finished." });
    const set = screens.get(room) ?? new Set<ServerResponse>();
    if (open >= MAX_STREAMS || set.size >= 6) {
      return reply.status(503).send({ error: "busy", message: "Too many screens are open right now." });
    }
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", "x-accel-buffering": "no" });
    res.write(`retry: 3000\ndata: ${json}\n\n`);
    set.add(res);
    screens.set(room, set);
    open += 1;
    req.raw.on("close", () => {
      if (!set.delete(res)) return;
      open -= 1;
      if (!set.size) screens.delete(room);
    });
  });
};
