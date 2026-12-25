import fs from "node:fs";
import path from "node:path";
import { buildApp } from "./app.js";
import { loadConfig, ROOT } from "./config.js";

const config = loadConfig();
const app = await buildApp({ config });

const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  process.exit(0);
};
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

// Changing data/restart.txt restarts the site: this process stops and run-server.ps1 starts the new code.
const restartFile = path.join(ROOT, "data", "restart.txt");
const stamp = () => fs.statSync(restartFile, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const first = stamp();
setInterval(() => {
  if (stamp() !== first) void shutdown("restart file changed");
}, 20_000).unref();

try {
  await app.listen({ port: config.port, host: config.host });
  if (!config.adminToken) app.log.info("ADMIN_TOKEN not set: admin routes are disabled");
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
