import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildEmail, readSettings } from "../email.js";
import { makeApp } from "./helpers.js";

// Replace Gmail with a fake, so tests never send real email.
const mail = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: mail.createTransport } }));

let app: FastifyInstance | undefined;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-email-"));
const settings = path.join(dir, "email.json");
const good = { to: "me@example.com", gmail: { user: "site@gmail.com", appPassword: "abcd efgh ijkl mnop" } };
const payload = { name: "Kim Lee", email: "kim@example.com", topic: "website", message: "I need a website for my shop." };
const send = () => app!.inject({ method: "POST", url: "/api/contact", payload });
const waiting = () => app!.store.nextUnsent(0);

beforeEach(() => {
  mail.sendMail.mockReset().mockResolvedValue({});
  mail.createTransport.mockReset().mockReturnValue({ sendMail: mail.sendMail });
});

afterEach(async () => {
  await app?.close();
  fs.rmSync(settings, { force: true });
});

describe("contact emails through Gmail", () => {
  it("emails the full message, with Reply going to the visitor", async () => {
    fs.writeFileSync(settings, JSON.stringify(good));
    app = await makeApp({ EMAIL_SETTINGS: settings });
    expect((await send()).statusCode).toBe(201);
    await vi.waitFor(() => expect(waiting()).toBeUndefined());
    expect(mail.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: "smtp.gmail.com", auth: { user: "site@gmail.com", pass: "abcdefghijklmnop" } }),
    );
    const sent = mail.sendMail.mock.calls[0]![0];
    expect(sent).toMatchObject({ to: "me@example.com", replyTo: { address: "kim@example.com" }, subject: "New enquiry from Kim Lee: a website" });
    expect(sent.text).toContain(payload.message);
    expect(sent.html).toContain(payload.message);
    expect(sent.html).toContain("mailto:kim%40example.com");
  });

  it("keeps a message that couldn't be emailed and sends it with the next one", async () => {
    fs.writeFileSync(settings, JSON.stringify(good));
    mail.sendMail.mockRejectedValue(new Error("Gmail unreachable"));
    app = await makeApp({ EMAIL_SETTINGS: settings });
    await send();
    await vi.waitFor(() => expect(mail.sendMail).toHaveBeenCalledTimes(1));
    expect(waiting()?.id).toBe(1);
    mail.sendMail.mockResolvedValue({});
    await new Promise((r) => setTimeout(r, 10));
    await send();
    await vi.waitFor(() => expect(waiting()).toBeUndefined());
    expect(mail.sendMail).toHaveBeenCalledTimes(3);
  });

  it("sends nothing until the Gmail app password is set, but still accepts messages", async () => {
    fs.writeFileSync(settings, JSON.stringify({ to: "me@example.com" }));
    app = await makeApp({ EMAIL_SETTINGS: settings });
    expect((await send()).statusCode).toBe(201);
    await new Promise((r) => setTimeout(r, 20));
    expect(mail.sendMail).not.toHaveBeenCalled();
    expect(waiting()?.id).toBe(1);
  });
});

describe("email details", () => {
  it("needs the address, Gmail user and app password", () => {
    fs.writeFileSync(settings, JSON.stringify({ to: "me@example.com", gmail: { user: "a@gmail.com" } }));
    expect(readSettings(settings)).toBeUndefined();
  });

  it("keeps header values on one line", () => {
    const email = buildEmail(readSettingsFrom(good), {
      id: 1,
      name: "Eve\r\nBcc: victim@example.com",
      email: "eve@example.com",
      topic: "other",
      message: "hello there friend",
      createdAt: "2026-12-26T01:00:00.000Z",
    }, "https://example.com");
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.replyTo.name).not.toMatch(/[\r\n]/);
  });

  it("escapes visitor text in the HTML version and keeps line breaks", () => {
    const email = buildEmail(readSettingsFrom(good), {
      id: 2,
      name: '<img src=x onerror="alert(1)">',
      email: "x@example.com",
      topic: "website",
      message: "Line one\n<script>alert(1)</script>",
      createdAt: "2026-12-26T01:00:00.000Z",
    }, "https://example.com");
    expect(email.html).not.toContain("<script>");
    expect(email.html).not.toContain("<img src=x");
    expect(email.html).toContain("Line one<br>&lt;script&gt;");
  });
});

function readSettingsFrom(value: unknown) {
  fs.writeFileSync(settings, JSON.stringify(value));
  return readSettings(settings)!;
}
