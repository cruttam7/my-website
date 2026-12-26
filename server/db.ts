import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
  /** When Uttam marked it as replied in the inbox, or null. */
  doneAt?: string | null;
}

export interface DayCount {
  day: string;
  views: number;
}

export interface PageCount {
  page: string;
  views: number;
}

export interface NewContactMessage {
  name: string;
  email: string;
  topic: string;
  message: string;
  ipHash: string;
}

const MIGRATIONS: string[] = [
  `CREATE TABLE IF NOT EXISTS messages (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     email TEXT NOT NULL,
     topic TEXT NOT NULL,
     message TEXT NOT NULL,
     ip_hash TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
   );
   CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);`,
  `CREATE TABLE IF NOT EXISTS demo_rooms (
     id TEXT PRIMARY KEY,
     state TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE INDEX IF NOT EXISTS idx_demo_rooms_updated ON demo_rooms(updated_at);`,
  `ALTER TABLE messages ADD COLUMN emailed_at TEXT;`,
  // Visit counts: one row per page per day. No cookies, no IP addresses, nothing about the visitor.
  `CREATE TABLE IF NOT EXISTS page_views (
     day TEXT NOT NULL,
     page TEXT NOT NULL,
     views INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (day, page)
   );`,
  `ALTER TABLE messages ADD COLUMN done_at TEXT;`,
];

export class Store {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    this.migrate();
  }

  private migrate(): void {
    const current = (this.db.prepare("PRAGMA user_version").get() as { user_version: number })
      .user_version;
    for (let v = current; v < MIGRATIONS.length; v++) {
      this.db.exec("BEGIN");
      try {
        this.db.exec(MIGRATIONS[v]!);
        this.db.exec(`PRAGMA user_version = ${v + 1}`);
        this.db.exec("COMMIT");
      } catch (err) {
        this.db.exec("ROLLBACK");
        throw err;
      }
    }
  }

  insertMessage(msg: NewContactMessage): number {
    const result = this.db
      .prepare("INSERT INTO messages (name, email, topic, message, ip_hash) VALUES (?, ?, ?, ?, ?)")
      .run(msg.name, msg.email, msg.topic, msg.message, msg.ipHash);
    return Number(result.lastInsertRowid);
  }

  listMessages(limit = 50): ContactMessage[] {
    return this.db
      .prepare(
        `SELECT id, name, email, topic, message, created_at AS createdAt, done_at AS doneAt
         FROM messages ORDER BY id DESC LIMIT ?`,
      )
      .all(limit) as unknown as ContactMessage[];
  }

  /** Marks a message as replied (or not). False when there's no such message. */
  setDone(id: number, done: boolean): boolean {
    const result = this.db
      .prepare("UPDATE messages SET done_at = ? WHERE id = ?")
      .run(done ? new Date().toISOString() : null, id);
    return Number(result.changes) > 0;
  }

  countOpen(): number {
    return (this.db.prepare("SELECT COUNT(*) AS n FROM messages WHERE done_at IS NULL").get() as { n: number }).n;
  }

  addView(day: string, page: string): void {
    this.db
      .prepare(
        `INSERT INTO page_views (day, page, views) VALUES (?, ?, 1)
         ON CONFLICT(day, page) DO UPDATE SET views = views + 1`,
      )
      .run(day, page);
  }

  /** Visits per day from `since` (YYYY-MM-DD) on, oldest first. */
  viewsByDay(since: string): DayCount[] {
    return this.db
      .prepare("SELECT day, SUM(views) AS views FROM page_views WHERE day >= ? GROUP BY day ORDER BY day")
      .all(since) as unknown as DayCount[];
  }

  /** Visits per page from `since` on, most visited first. */
  viewsByPage(since: string, limit = 20): PageCount[] {
    return this.db
      .prepare("SELECT page, SUM(views) AS views FROM page_views WHERE day >= ? GROUP BY page ORDER BY views DESC, page LIMIT ?")
      .all(since, limit) as unknown as PageCount[];
  }

  /** The oldest message that hasn't been emailed, ignoring anything from before `since`. */
  nextUnsent(since: number): ContactMessage | undefined {
    return this.db
      .prepare(
        `SELECT id, name, email, topic, message, created_at AS createdAt
         FROM messages WHERE emailed_at IS NULL AND created_at >= ? ORDER BY id LIMIT 1`,
      )
      .get(new Date(since).toISOString()) as ContactMessage | undefined;
  }

  markSent(id: number): void {
    this.db.prepare("UPDATE messages SET emailed_at = ? WHERE id = ?").run(new Date().toISOString(), id);
  }

  countMessages(): number {
    return (this.db.prepare("SELECT COUNT(*) AS n FROM messages").get() as { n: number }).n;
  }

  saveDemo(id: string, state: string): void {
    this.db
      .prepare(
        `INSERT INTO demo_rooms (id, state, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`,
      )
      .run(id, state, Date.now());
  }

  getDemo(id: string): string | undefined {
    const row = this.db.prepare("SELECT state FROM demo_rooms WHERE id = ?").get(id) as { state: string } | undefined;
    return row?.state;
  }

  deleteDemosBefore(time: number): number {
    return Number(this.db.prepare("DELETE FROM demo_rooms WHERE updated_at < ?").run(time).changes);
  }

  ping(): boolean {
    return (this.db.prepare("SELECT 1 AS ok").get() as { ok: number }).ok === 1;
  }

  close(): void {
    this.db.close();
  }
}
