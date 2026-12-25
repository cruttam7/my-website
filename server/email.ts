import fs from "node:fs";
import nodemailer from "nodemailer";
import type { FastifyBaseLogger } from "fastify";
import type { ContactMessage, Store } from "./db.js";

const TOPIC_NAMES: Record<string, string> = {
  website: "a website",
  automation: "a form or tool",
  job: "a job",
  other: "something else",
};
const WEEK = 7 * 24 * 60 * 60 * 1000;

/** What data/email.json holds. It is git-ignored: the code is public, the password must not be. */
export interface EmailSettings {
  /** Who receives the messages. */
  to: string;
  /** The Gmail account that sends them, and a Google app password for it (not the normal password). */
  gmail: { user: string; appPassword: string };
}

/** The part of a mail transport the emailer uses, so tests can swap in a fake. */
export interface MailSender {
  sendMail(mail: Record<string, unknown>): Promise<unknown>;
}

export type MakeSender = (settings: EmailSettings) => MailSender;

const gmailSender: MakeSender = ({ gmail }) =>
  nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: gmail.user, pass: gmail.appPassword },
    connectionTimeout: 15_000,
  });

/** Header values must stay on one line. */
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

export function readSettings(file: string): EmailSettings | undefined {
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Partial<EmailSettings>;
  const to = typeof raw.to === "string" ? raw.to.trim() : "";
  const user = typeof raw.gmail?.user === "string" ? raw.gmail.user.trim() : "";
  // Google shows app passwords in groups of four; the spaces are not part of it.
  const appPassword = typeof raw.gmail?.appPassword === "string" ? raw.gmail.appPassword.replace(/\s+/g, "") : "";
  return to && user && appPassword ? { to, gmail: { user, appPassword } } : undefined;
}

export function buildEmail(settings: EmailSettings, msg: ContactMessage, siteUrl: string) {
  const when = new Date(msg.createdAt.endsWith("Z") ? msg.createdAt : `${msg.createdAt}Z`).toLocaleString("en-AU", {
    timeZone: "Australia/Adelaide",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return {
    from: { name: "Your website", address: settings.gmail.user },
    to: settings.to,
    // Pressing Reply answers the visitor directly.
    replyTo: { name: oneLine(msg.name), address: oneLine(msg.email) },
    subject: oneLine(`Website message from ${msg.name}`),
    text: [
      `${msg.name} sent you a message through your website.`,
      "",
      `Name:      ${msg.name}`,
      `Email:     ${msg.email}`,
      `Needs:     ${TOPIC_NAMES[msg.topic] ?? msg.topic}`,
      `Received:  ${when} (Adelaide time)`,
      "",
      msg.message,
      "",
      "--",
      `Press Reply to answer ${msg.name}. Sent by your website, ${siteUrl}`,
    ].join("\n"),
  };
}

/**
 * Emails contact messages from Uttam's own Gmail. Every message is already saved before this runs,
 * so if Gmail can't be reached nothing is lost: unsent messages are tried again each hour for a week.
 *
 * Settings live in data/email.json (see EmailSettings). The file is read on every send, so changing it
 * needs no restart. No file, or one without the Gmail app password, means no emails.
 */
export class Emailer {
  private running = false;

  constructor(
    private store: Store,
    private settingsFile: string,
    private siteUrl: string,
    private log: FastifyBaseLogger,
    private makeSender: MakeSender = gmailSender,
  ) {}

  private settings(): EmailSettings | undefined {
    try {
      return readSettings(this.settingsFile);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "ENOENT") this.log.warn({ err }, "email settings unreadable");
      return undefined;
    }
  }

  /** Sends everything not sent yet, oldest first. Stops at the first failure and leaves the rest for later. */
  async sendWaiting(): Promise<number> {
    const settings = this.settings();
    if (!settings || this.running) return 0;
    this.running = true;
    let sent = 0;
    try {
      const sender = this.makeSender(settings);
      // Read one at a time, so a message that arrives while sending is picked up too.
      for (;;) {
        const msg = this.store.nextUnsent(Date.now() - WEEK);
        if (!msg || !(await this.send(sender, settings, msg))) return sent;
        this.store.markSent(msg.id);
        sent += 1;
      }
    } finally {
      this.running = false;
    }
  }

  private async send(sender: MailSender, settings: EmailSettings, msg: ContactMessage): Promise<boolean> {
    try {
      await sender.sendMail(buildEmail(settings, msg, this.siteUrl));
      this.log.info({ id: msg.id }, "contact message emailed");
      return true;
    } catch (err) {
      this.log.warn({ id: msg.id, err }, "contact message not emailed yet");
      return false;
    }
  }
}
