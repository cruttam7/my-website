import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import type { Config } from "./config.js";
import { loadContent, type Content } from "./content.js";
import { Store } from "./db.js";
import { healthRoutes } from "./routes/health.js";
import { contentRoutes } from "./routes/content.js";
import { contactRoutes } from "./routes/contact.js";
import { demoRoutes } from "./routes/demo.js";
import { adminRoutes } from "./routes/admin.js";
import { countedPage, dayIn, isPrefetch, isRobot } from "./visits.js";

declare module "fastify" {
  interface FastifyInstance {
    config: Config;
    store: Store;
    content: Content;
    startedAt: Date;
    /** Salted hash so we can rate-limit/abuse-check without storing raw IPs. */
    hashIp(ip: string): string;
  }
}

export interface BuildOptions {
  config: Config;
  /** Inject a store (tests use ":memory:"). */
  store?: Store;
  logger?: boolean;
}

export async function buildApp({ config, store, logger = true }: BuildOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: logger ? { level: config.logLevel } : false,
    trustProxy: config.trustProxy,
    bodyLimit: 16 * 1024,
  });

  const ipSalt = crypto.randomBytes(16).toString("hex");
  app.decorate("config", config);
  app.decorate("store", store ?? new Store(config.dbPath));
  app.decorate("content", loadContent(config.contentDir));
  app.decorate("startedAt", new Date());
  app.decorate("hashIp", (ip: string) =>
    crypto.createHash("sha256").update(ipSalt + ip).digest("hex").slice(0, 16),
  );

  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: null,
      },
    },
    crossOriginEmbedderPolicy: false,
  });

  await app.register(rateLimit, { global: true, max: 300, timeWindow: "1 minute" });

  app.setErrorHandler((err: Error & { statusCode?: number }, req, reply) => {
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, "unhandled error");
    reply.status(status).send({
      error: status >= 500 ? "internal_error" : (err.name === "Error" ? "bad_request" : err.name),
      message: status >= 500 ? "Something went wrong on our side." : err.message,
    });
  });

  await app.register(
    async (api) => {
      await api.register(healthRoutes);
      await api.register(contentRoutes);
      await api.register(contactRoutes);
      await api.register(demoRoutes);
      await api.register(adminRoutes);
      api.setNotFoundHandler((_req, reply) => {
        reply.status(404).send({ error: "not_found", message: "No such API route." });
      });
    },
    { prefix: "/api" },
  );

  // Serve the built front end when it exists (production). In dev, Vite serves it.
  if (fs.existsSync(config.webDir)) {
    // The private visit counter (see visits.ts): one tally per page per day, nothing about the visitor.
    app.addHook("onResponse", async (req, reply) => {
      if (req.method !== "GET" || reply.statusCode !== 200) return;
      const page = countedPage(req.url);
      if (!page || isRobot(req.headers["user-agent"]) || isPrefetch(req.headers)) return;
      try {
        app.store.addView(dayIn(new Date(), config.timeZone), page);
      } catch (err) {
        req.log.warn({ err }, "could not count visit");
      }
    });

    await app.register(fastifyStatic, {
      root: config.webDir,
      // Serves the .br or .gz copy made at build time (scripts/compress.mjs) when the browser accepts it.
      preCompressed: true,
      setHeaders(res, filePath) {
        // Vite fingerprints assets, so they can be cached for a year.
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.header("cache-control", "public, max-age=31536000, immutable");
        } else {
          res.header("cache-control", "public, max-age=300");
        }
        // Public images (like the email-signature photo) may be shown on other sites and in email.
        if (filePath.includes(`${path.sep}img${path.sep}`)) {
          res.header("cross-origin-resource-policy", "cross-origin");
        }
      },
    });
    // The built 404 page uses relative asset paths (so it also works on GitHub Pages).
    // Rewrite them to root-absolute once, so it renders at any depth on this server.
    const notFoundFile = path.join(config.webDir, "404.html");
    const notFoundHtml = fs.existsSync(notFoundFile)
      ? fs.readFileSync(notFoundFile, "utf8").replace(/(href|src)="(?:\.\/)?(?![a-z]+:|\/|#)/g, '$1="/')
      : "<h1>404</h1>";
    app.setNotFoundHandler((_req, reply) => {
      reply.status(404).type("text/html; charset=utf-8").send(notFoundHtml);
    });
  }

  app.addHook("onClose", async () => {
    app.store.close();
  });

  return app;
}
