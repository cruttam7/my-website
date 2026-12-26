import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { Emailer } from "../email.js";
import { notifyNewMessage } from "../notify.js";

export const TOPICS = ["website", "automation", "job", "other"] as const;

export const ContactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.email("Please enter a valid email.").max(120),
  topic: z.enum(TOPICS).default("other"),
  message: z.string().trim().min(10, "A little more detail, please (10+ characters).").max(2000),
  /** Honeypot: hidden from people, often filled by bots. */
  website: z.string().max(200).optional(),
});

export const contactRoutes: FastifyPluginAsync = async (app) => {
  const emailer = new Emailer(app.store, app.config.emailSettings, app.config.siteUrl, app.log);
  app.addHook("onListen", async () => void emailer.sendWaiting());
  const retry = setInterval(() => void emailer.sendWaiting(), 60 * 60 * 1000);
  retry.unref();
  app.addHook("onClose", async () => clearInterval(retry));

  app.post(
    "/contact",
    {
      config: {
        rateLimit: { max: 5, timeWindow: "10 minutes" },
      },
    },
    async (req, reply) => {
      const parsed = ContactSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: "validation_error",
          message: "Some fields need attention.",
          fields: Object.fromEntries(
            parsed.error.issues.map((i) => [String(i.path[0] ?? "form"), i.message]),
          ),
        });
      }
      const { website, ...msg } = parsed.data;

      // Bot filled the honeypot: pretend success, store nothing.
      if (website && website.trim() !== "") {
        req.log.info("honeypot triggered");
        return reply.status(201).send({ ok: true });
      }

      const id = app.store.insertMessage({ ...msg, ipHash: app.hashIp(req.ip) });
      req.log.info({ id, topic: msg.topic }, "contact message stored");
      void notifyNewMessage(app.config.notifyWebhookUrl, req.log, { id, name: msg.name, topic: msg.topic });
      void emailer.sendWaiting();
      return reply.status(201).send({ ok: true, id });
    },
  );
};
