import path from "node:path";
import { buildApp } from "../app.js";
import { loadConfig, ROOT } from "../config.js";
import { Store } from "../db.js";

export const ADMIN_TOKEN = "test-admin-token-0123456789abcdef";

export async function makeApp(env: Record<string, string> = {}) {
  const config = loadConfig({
    CONTENT_DIR: path.join(ROOT, "content"),
    EMAIL_SETTINGS: path.join(ROOT, "does-not-exist.json"),
    WEB_DIR: path.join(ROOT, "does-not-exist"),
    ...env,
  });
  const store = new Store(":memory:");
  const app = await buildApp({ config, store, logger: false });
  await app.ready();
  return app;
}
