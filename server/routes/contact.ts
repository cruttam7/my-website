import fs from "node:fs";
import path from "node:path";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { Emailer } from "../email.js";
import { notifyNewMessage } from "../notify.js";

export const TOPICS = ["website", "automation", "job", "other"] as const;

export const CHAT_WAYS = { phone: "Phone call", video: "Video call" } as const;

/** Spam checks on top of the honeypot and rate limit. People rarely paste more than a few links,
 *  and nobody fills in a form within two seconds of the page opening. Bots do both. */
export const MAX_LINKS = 3;
export const MIN_FILL_MS = 2000;
export const LINKS_MESSAGE = `Please include no more than ${MAX_LINKS} links.`;

export const countLinks = (text: string) => (text.match(/\b(?:https?:\/\/|www\.)\S+/gi) ?? []).length;

/** True when the form says it was sent faster than a person could fill it in. Missing or odd values pass. */
export function tooFast(elapsed: string | undefined): boolean {
  if (elapsed === undefined || elapsed.trim() === "") return false;
  const ms = Number(elapsed);
  return Number.isFinite(ms) && ms >= 0 && ms < MIN_FILL_MS;
}

/** How long the visitor had the form open, in milliseconds, as the page reports it. */
const elapsedField = z.union([z.string().max(15), z.number().transform(String)]).optional();

/** Booking a free chat. The server turns it into an ordinary message, so it is saved and emailed like one. */
export const BookingSchema = z
  .object({
    name: z.string().trim().min(2, "Please enter your name.").max(80),
    email: z.email("Please enter a valid email.").max(120),
    business: z.string().trim().max(100).optional().default(""),
    package: z.string().trim().max(40).optional().default("unsure"),
    way: z.enum(Object.keys(CHAT_WAYS) as [keyof typeof CHAT_WAYS], "Please pick phone or video."),
    times: z.string().trim().min(2, "Please tell me some days or times that suit you.").max(200),
    phone: z
      .string()
      .trim()
      .max(20)
      .regex(/^$|^\+?[0-9 ()-]{8,20}$/, "Please enter a valid phone number.")
      .optional()
      .default(""),
    notes: z
      .string()
      .trim()
      .max(1000)
      .refine((t) => countLinks(t) <= MAX_LINKS, LINKS_MESSAGE)
      .optional()
      .default(""),
    /** Honeypot: hidden from people, often filled by bots. */
    website: z.string().max(200).optional(),
    elapsed: elapsedField,
  })
  .refine((b) => b.way !== "phone" || b.phone !== "", {
    path: ["phone"],
    message: "Please add a phone number so I can call you.",
  });

export type Booking = z.infer<typeof BookingSchema>;

/** Package names come from content/pricing.json, so the site and the emails always agree. */
export function packageNames(contentDir: string): Record<string, string> {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(contentDir, "pricing.json"), "utf8")) as {
      packages?: { id: string; name: string }[];
    };
    return Object.fromEntries((data.packages ?? []).map((p) => [p.id, p.name]));
  } catch {
    return {};
  }
}

/** The message saved and emailed for a booking, one fact per line. */
export function bookingMessage(b: Booking, packages: Record<string, string>): string {
  const lines = [
    "Would like a free chat.",
    "",
    `Package:     ${packages[b.package] ?? "Not sure yet"}`,
    `How:         ${CHAT_WAYS[b.way]}`,
    `Best times:  ${b.times}`,
  ];
  if (b.phone) lines.push(`Phone:       ${b.phone}`);
  if (b.business) lines.push(`Business:    ${b.business}`);
  if (b.notes) lines.push("", "Notes:", b.notes);
  return lines.join("\n");
}

function fieldErrors(reply: FastifyReply, issues: z.core.$ZodIssue[]) {
  return reply.status(400).send({
    error: "validation_error",
    message: "Some fields need attention.",
    fields: Object.fromEntries(issues.map((i) => [String(i.path[0] ?? "form"), i.message])),
  });
}

/** Bot checks that fail quietly: the sender sees "sent", and nothing is saved or emailed. */
const looksLikeBot = (req: FastifyRequest, data: { website?: string; elapsed?: string }) => {
  if (data.website && data.website.trim() !== "") {
    req.log.info("honeypot triggered");
    return true;
  }
  if (tooFast(data.elapsed)) {
    req.log.info("form sent too fast");
    return true;
  }
  return false;
};

export const ContactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  email: z.email("Please enter a valid email.").max(120),
  topic: z.enum(TOPICS).default("other"),
  message: z
    .string()
    .trim()
    .min(10, "A little more detail, please (10+ characters).")
    .max(2000)
    .refine((t) => countLinks(t) <= MAX_LINKS, LINKS_MESSAGE),
  /** Honeypot: hidden from people, often filled by bots. */
  website: z.string().max(200).optional(),
  elapsed: elapsedField,
});

export const contactRoutes: FastifyPluginAsync = async (app) => {
  const emailer = new Emailer(app.store, app.config.emailSettings, app.config.siteUrl, app.log);
  app.addHook("onListen", async () => void emailer.sendWaiting());
  const retry = setInterval(() => void emailer.sendWaiting(), 60 * 60 * 1000);
  retry.unref();
  app.addHook("onClose", async () => clearInterval(retry));

  const save = (req: FastifyRequest, reply: FastifyReply, msg: { name: string; email: string; topic: string; message: string }) => {
    const id = app.store.insertMessage({ ...msg, ipHash: app.hashIp(req.ip) });
    req.log.info({ id, topic: msg.topic }, "message stored");
    void notifyNewMessage(app.config.notifyWebhookUrl, req.log, { id, name: msg.name, topic: msg.topic });
    void emailer.sendWaiting();
    return reply.status(201).send({ ok: true, id });
  };

  app.post(
    "/contact",
    {
      config: {
        rateLimit: { max: 5, timeWindow: "10 minutes" },
      },
    },
    async (req, reply) => {
      const parsed = ContactSchema.safeParse(req.body);
      if (!parsed.success) return fieldErrors(reply, parsed.error.issues);
      const { website, elapsed, ...msg } = parsed.data;

      // Looks like a bot: pretend success, store nothing.
      if (looksLikeBot(req, { website, elapsed })) return reply.status(201).send({ ok: true });

      return save(req, reply, msg);
    },
  );

  app.post("/book", { config: { rateLimit: { max: 5, timeWindow: "10 minutes" } } }, async (req, reply) => {
    const parsed = BookingSchema.safeParse(req.body);
    if (!parsed.success) return fieldErrors(reply, parsed.error.issues);
    if (looksLikeBot(req, parsed.data)) return reply.status(201).send({ ok: true });
    const b = parsed.data;
    return save(req, reply, {
      name: b.name,
      email: b.email,
      topic: "chat",
      message: bookingMessage(b, packageNames(app.config.contentDir)),
    });
  });
};
