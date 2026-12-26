import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** Repo root, whether running from server/ (tsx) or dist/server/ (built). */
export const ROOT = here.includes(`${path.sep}dist${path.sep}`)
  ? path.resolve(here, "..", "..")
  : path.resolve(here, "..");

export interface Config {
  port: number;
  host: string;
  dbPath: string;
  contentDir: string;
  webDir: string;
  adminToken?: string;
  notifyWebhookUrl?: string;
  /** Holds the address contact messages are emailed to. See email.ts. */
  emailSettings: string;
  siteUrl: string;
  serverLabel: string;
  trustProxy: boolean;
  logLevel: string;
  /** Days in the private visit counter follow this time zone. */
  timeZone: string;
}

function intEnv(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return {
    port: intEnv(env.PORT, 8787),
    // Bind to localhost by default: the tunnel connects locally, nothing is exposed on the LAN.
    host: env.HOST ?? "127.0.0.1",
    dbPath: env.DB_PATH ?? path.join(ROOT, "data", "site.db"),
    contentDir: env.CONTENT_DIR ?? path.join(ROOT, "content"),
    webDir: env.WEB_DIR ?? path.join(ROOT, "dist", "web"),
    adminToken: env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 24 ? env.ADMIN_TOKEN : undefined,
    notifyWebhookUrl: env.NOTIFY_WEBHOOK_URL || undefined,
    emailSettings: env.EMAIL_SETTINGS ?? path.join(ROOT, "data", "email.json"),
    siteUrl: env.SITE_URL ?? "https://uttam-portfolio.tail5d8148.ts.net",
    serverLabel: env.SERVER_LABEL ?? "home-server",
    trustProxy: env.TRUST_PROXY === "true",
    logLevel: env.LOG_LEVEL ?? "info",
    timeZone: env.SITE_TIME_ZONE || "Australia/Adelaide",
  };
}
