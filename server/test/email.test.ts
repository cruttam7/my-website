import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp } from "./helpers.js";

let app: FastifyInstance | undefined;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-email-"));
const settings = path.join(dir, "email.json");
const payload = { name: "Kim Lee", email: "kim@example.com", topic: "website", message: "I need a website for my shop." };
const reply = (success: string) => new Response(JSON.stringify({ success, message: "x" }), { status: 200 });
const send = () => app!.inject({ method: "POST", url: "/api/contact", payload });
const waiting = () => app!.store.nextUnsent(0);

afterEach(async () => {
  await app?.close();
  vi.unstubAllGlobals();
  fs.rmSync(settings, { force: true });
});

describe("contact emails", () => {
  it("emails the message with the visitor as the reply address", async () => {
    fs.writeFileSync(settings, JSON.stringify({ to: "me@example.com" }));
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => reply("true"));
    vi.stubGlobal("fetch", fetchMock);
    app = await makeApp({ EMAIL_SETTINGS: settings });
    expect((await send()).statusCode).toBe(201);
    await vi.waitFor(() => expect(waiting()).toBeUndefined());
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://formsubmit.co/ajax/me%40example.com");
    expect(JSON.parse(String(init.body))).toMatchObject({ _replyto: "kim@example.com", message: payload.message });
  });

  it("keeps a message that couldn't be emailed and sends it with the next one", async () => {
    fs.writeFileSync(settings, JSON.stringify({ to: "me@example.com" }));
    const fetchMock = vi.fn(async () => reply("false"));
    vi.stubGlobal("fetch", fetchMock);
    app = await makeApp({ EMAIL_SETTINGS: settings });
    await send();
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(waiting()?.id).toBe(1);
    fetchMock.mockImplementation(async () => reply("true"));
    await new Promise((r) => setTimeout(r, 10));
    await send();
    await vi.waitFor(() => expect(waiting()).toBeUndefined());
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("still accepts messages when the service is down or not set up", async () => {
    const fetchMock = vi.fn(async () => Promise.reject(new Error("offline")));
    vi.stubGlobal("fetch", fetchMock);
    app = await makeApp({ EMAIL_SETTINGS: settings });
    expect((await send()).statusCode).toBe(201);
    expect(fetchMock).not.toHaveBeenCalled();
    fs.writeFileSync(settings, JSON.stringify({ to: "me@example.com" }));
    expect((await send()).statusCode).toBe(201);
    expect(app.store.countMessages()).toBe(2);
  });
});
