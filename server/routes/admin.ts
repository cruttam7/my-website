import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/** Read-only inbox. Registered only when ADMIN_TOKEN (24+ chars) is set. */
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

  app.get("/admin/messages", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (_req, reply) => {
    reply.header("cache-control", "no-store");
    return { total: app.store.countMessages(), items: app.store.listMessages(100) };
  });
};
