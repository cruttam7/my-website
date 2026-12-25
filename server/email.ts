import fs from "node:fs";
import type { FastifyBaseLogger } from "fastify";
import type { ContactMessage, Store } from "./db.js";

const TOPIC_NAMES: Record<string, string> = {
  website: "a website",
  automation: "a form or tool",
  job: "a job",
  other: "something else",
};
const WEEK = 7 * 24 * 60 * 60 * 1000;

/**
 * Emails contact messages through FormSubmit (formsubmit.co). Every message is already saved before
 * this runs, so if the service is down nothing is lost: unsent messages are tried again each hour for a week.
 *
 * The address lives in data/email.json as {"to": "..."}. It isn't in the code because the code is public.
 * The file is read on every send, so changing it needs no restart. No file means no emails.
 */
export class Emailer {
  private running = false;

  constructor(
    private store: Store,
    private settingsFile: string,
    private siteUrl: string,
    private log: FastifyBaseLogger,
  ) {}

  private address(): string | undefined {
    try {
      const { to } = JSON.parse(fs.readFileSync(this.settingsFile, "utf8")) as { to?: unknown };
      return typeof to === "string" && to.trim() ? to.trim() : undefined;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") this.log.warn({ err }, "email settings unreadable");
      return undefined;
    }
  }

  /** Sends everything not sent yet, oldest first. Stops at the first failure and leaves the rest for later. */
  async sendWaiting(): Promise<number> {
    const to = this.address();
    if (!to || this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      // Read one at a time, so a message that arrives while sending is picked up too.
      for (;;) {
        const msg = this.store.nextUnsent(Date.now() - WEEK);
        if (!msg || !(await this.send(to, msg))) return sent;
        this.store.markSent(msg.id);
        sent += 1;
      }
    } finally {
      this.running = false;
    }
  }

  private async send(to: string, msg: ContactMessage): Promise<boolean> {
    try {
      const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(to)}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
          origin: this.siteUrl,
          referer: `${this.siteUrl}/contact.html`,
        },
        body: JSON.stringify({
          name: msg.name,
          email: msg.email,
          needs: TOPIC_NAMES[msg.topic] ?? msg.topic,
          message: msg.message,
          _replyto: msg.email,
          _subject: `Website message from ${msg.name.replace(/\s+/g, " ")}`,
          _template: "table",
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: unknown; message?: unknown };
      if (res.ok && String(body.success) === "true") {
        this.log.info({ id: msg.id }, "contact message emailed");
        return true;
      }
      this.log.warn({ id: msg.id, status: res.status, reason: String(body.message ?? "").slice(0, 200) }, "contact message not emailed yet");
    } catch (err) {
      this.log.warn({ id: msg.id, err }, "contact message not emailed yet");
    }
    return false;
  }
}
