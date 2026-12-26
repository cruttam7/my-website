import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { dayIn, lastDays } from "../visits.js";

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

const DoneBody = z.object({ done: z.boolean() });
const DaysQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });

/** Uttam's private inbox (web/inbox.html uses these). Registered only when ADMIN_TOKEN (24+ chars) is set. */
export const adminRoutes: FastifyPluginAsync = async (app) => {
  const token = app.config.adminToken;
  if (!token) return;

  app.addHook("onRequest", async (req, reply) => {
    const header = req.headers.authorization ?? "";
    const given = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!given || !safeEqual(given, token)) {
      return reply.status(401).send({ error: "unauthorized", message: "Missing or invalid token." });
    }
  });

  app.addHook("onSend", async (_req, reply) => {
    reply.header("cache-control", "no-store");
  });

  const limit = { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } };

  app.get("/admin/messages", limit, async () => {
    return { total: app.store.countMessages(), open: app.store.countOpen(), items: app.store.listMessages(100) };
  });

  /** Tick a message as replied, or untick it. */
  app.put<{ Params: { id: string } }>("/admin/messages/:id/done", limit, async (req, reply) => {
    const id = Number(req.params.id);
    const body = DoneBody.safeParse(req.body);
    if (!Number.isInteger(id) || id < 1 || !body.success) {
      return reply.status(400).send({ error: "bad_request", message: "Send { done: true } or { done: false }." });
    }
    if (!app.store.setDone(id, body.data.done)) {
      return reply.status(404).send({ error: "not_found", message: "No such message." });
    }
    return { ok: true, id, done: body.data.done };
  });

  /** Visits per day (zeros included) and the most visited pages, from the private visit counter. */
  app.get("/admin/visits", limit, async (req, reply) => {
    const query = DaysQuery.safeParse(req.query);
    if (!query.success) return reply.status(400).send({ error: "bad_request", message: "days must be 1 to 365." });
    const days = lastDays(dayIn(new Date(), app.config.timeZone), query.data.days);
    const since = days[0]!;
    const counts = new Map(app.store.viewsByDay(since).map((d) => [d.day, Number(d.views)]));
    const perDay = days.map((day) => ({ day, views: counts.get(day) ?? 0 }));
    return {
      timeZone: app.config.timeZone,
      total: perDay.reduce((sum, d) => sum + d.views, 0),
      days: perDay,
      pages: app.store.viewsByPage(since).map((p) => ({ page: p.page, views: Number(p.views) })),
    };
  });
};
