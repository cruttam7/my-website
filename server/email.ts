import fs from "node:fs";
import nodemailer from "nodemailer";
import type { FastifyBaseLogger } from "fastify";
import type { ContactMessage, Store } from "./db.js";

const TOPIC_NAMES: Record<string, string> = {
  website: "a website",
  automation: "a form or tool",
  job: "a job",
  other: "something else",
  chat: "a free chat",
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

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]!);

export function buildEmail(settings: EmailSettings, msg: ContactMessage, siteUrl: string) {
  const when = new Date(msg.createdAt.endsWith("Z") ? msg.createdAt : `${msg.createdAt}Z`).toLocaleString("en-AU", {
    timeZone: "Australia/Adelaide",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const needs = TOPIC_NAMES[msg.topic] ?? msg.topic;
  const name = oneLine(msg.name);
  const replyLink = `mailto:${encodeURIComponent(oneLine(msg.email))}?subject=${encodeURIComponent("Re: your message on my website")}`;
  return {
    from: { name: "Your website", address: settings.gmail.user },
    to: settings.to,
    // Pressing Reply answers the visitor directly.
    replyTo: { name, address: oneLine(msg.email) },
    subject: oneLine(`New enquiry from ${msg.name}: ${needs}`),
    text: [
      `NEW ENQUIRY FROM YOUR WEBSITE`,
      "",
      `Name:      ${name}`,
      `Email:     ${msg.email}`,
      `Wants:     ${needs}`,
      `Received:  ${when} (Adelaide time)`,
      "",
      "MESSAGE",
      msg.message,
      "",
      "--",
      `Press Reply to answer ${name}. Sent by your website, ${siteUrl}`,
    ].join("\n"),
    html: emailHtml({ name, email: oneLine(msg.email), needs, when, message: msg.message, replyLink, siteUrl, id: msg.id }),
  };
}

/** A simple card layout with inline styles, which is what Gmail and phone mail apps display reliably. */
function emailHtml(d: { name: string; email: string; needs: string; when: string; message: string; replyLink: string; siteUrl: string; id: number }) {
  const row = (label: string, value: string) => `
              <tr>
                <td style="padding:10px 0;border-bottom:1px solid #eceef3;color:#6b7280;font-size:14px;width:96px;vertical-align:top">${label}</td>
                <td style="padding:10px 0;border-bottom:1px solid #eceef3;color:#111827;font-size:15px;font-weight:600">${value}</td>
              </tr>`;
  const message = esc(d.message).replace(/\r?\n/g, "<br>");
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#f3f4f8">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e5e7eb">
          <tr><td style="background:#1f46d8;padding:20px 24px">
            <div style="color:#c7d2fe;font-size:12px;letter-spacing:1px;text-transform:uppercase">New enquiry from your website</div>
            <div style="color:#ffffff;font-size:22px;font-weight:700;margin-top:6px">${esc(d.name)}</div>
          </td></tr>
          <tr><td style="padding:8px 24px 0">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              ${row("Email", `<a href="mailto:${esc(d.email)}" style="color:#1f46d8;text-decoration:none">${esc(d.email)}</a>`)}
              ${row("Wants", esc(d.needs.charAt(0).toUpperCase() + d.needs.slice(1)))}
              ${row("Received", `${esc(d.when)} <span style="color:#6b7280;font-weight:400">(Adelaide)</span>`)}
            </table>
          </td></tr>
          <tr><td style="padding:20px 24px 4px">
            <div style="color:#6b7280;font-size:12px;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Message</div>
            <div style="background:#f7f8fb;border-left:4px solid #1f46d8;border-radius:8px;padding:14px 16px;color:#111827;font-size:15px;line-height:1.6">${message}</div>
          </td></tr>
          <tr><td style="padding:20px 24px 24px">
            <a href="${esc(d.replyLink)}" style="display:inline-block;background:#1f46d8;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">Reply to ${esc(d.name.split(" ")[0] ?? d.name)}</a>
            <div style="color:#6b7280;font-size:13px;margin-top:10px">Or just press Reply in Gmail.</div>
          </td></tr>
          <tr><td style="padding:14px 24px;background:#fafafa;border-top:1px solid #eceef3;color:#9ca3af;font-size:12px">
            Sent by your website, <a href="${esc(d.siteUrl)}" style="color:#9ca3af">${esc(d.siteUrl.replace(/^https?:\/\//, ""))}</a> · message #${d.id}
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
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
