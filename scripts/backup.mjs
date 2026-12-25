// Consistent online backup of the SQLite database: node scripts/backup.mjs
// Writes data/backups/site-YYYY-MM-DD.db and keeps the newest 14.
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const dbPath = process.env.DB_PATH ?? path.join("data", "site.db");
const dir = path.join(path.dirname(dbPath), "backups");
fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
const out = path.join(dir, `site-${stamp}.db`);
fs.rmSync(out, { force: true });

const db = new DatabaseSync(dbPath, { readOnly: true });
db.exec(`VACUUM INTO '${out.replaceAll("'", "''")}'`);
db.close();

const old = fs.readdirSync(dir).filter((f) => /^site-\d{4}-\d{2}-\d{2}\.db$/.test(f)).sort().reverse().slice(14);
for (const f of old) fs.rmSync(path.join(dir, f));
console.log(`backup written: ${out}`);
