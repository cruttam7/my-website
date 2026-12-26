import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { countedPage, dayIn, isPrefetch, isRobot, lastDays } from "../visits.js";
import { ADMIN_TOKEN, makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

// A tiny built site, so the static file server and the visit counter run as they do on the home server.
const webDir = mkdtempSync(path.join(tmpdir(), "site-"));
const page = (title: string) => `<!doctype html><title>${title}</title>${"<p>Words for a page.</p>".repeat(80)}`;
writeFileSync(path.join(webDir, "index.html"), page("Home"));
writeFileSync(path.join(webDir, "index.html.br"), brotliCompressSync(page("Home")));
writeFileSync(path.join(webDir, "about.html"), page("About"));
writeFileSync(path.join(webDir, "inbox.html"), page("Inbox"));
writeFileSync(path.join(webDir, "404.html"), page("Not found"));
afterAll(() => rmSync(webDir, { recursive: true, force: true }));

const browser = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1" };
const admin = { authorization: `Bearer ${ADMIN_TOKEN}` };

describe("visit counter rules", () => {
  it("counts pages, not files or private pages", () => {
    expect(countedPage("/")).toBe("/");
    expect(countedPage("/index.html?x=1")).toBe("/");
    expect(countedPage("/services.html#book")).toBe("/services.html");
    expect(countedPage("/assets/main-abc.js")).toBeUndefined();
    expect(countedPage("/api/health")).toBeUndefined();
    expect(countedPage("/inbox.html")).toBeUndefined();
    expect(countedPage("/flyer.html")).toBeUndefined();
  });

  it("skips robots and early loads", () => {
    expect(isRobot("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isRobot("curl/8.5.0")).toBe(true);
    expect(isRobot(undefined)).toBe(true);
    expect(isRobot(browser["user-agent"])).toBe(false);
    expect(isPrefetch({ "sec-purpose": "prefetch;prerender" })).toBe(true);
    expect(isPrefetch({})).toBe(false);
  });

  it("uses the site's own time zone and lists days oldest first", () => {
    // 14:00 UTC on 31 Dec is already 1 Jan in Adelaide.
    expect(dayIn(new Date("2026-12-31T14:00:00Z"), "Australia/Adelaide")).toBe("2027-01-01");
    expect(lastDays("2027-01-02", 3)).toEqual(["2026-12-31", "2027-01-01", "2027-01-02"]);
  });
});

describe("visits on the home server", () => {
  it("counts a visit per page, and shows the counts only in the private inbox", async () => {
    app = await makeApp({ WEB_DIR: webDir, ADMIN_TOKEN });
    expect((await app.inject({ method: "GET", url: "/", headers: browser })).statusCode).toBe(200);
    await app.inject({ method: "GET", url: "/", headers: browser });
    await app.inject({ method: "GET", url: "/about.html", headers: browser });
    await app.inject({ method: "GET", url: "/about.html", headers: { "user-agent": "Googlebot/2.1" } });
    await app.inject({ method: "GET", url: "/inbox.html", headers: browser });
    await app.inject({ method: "GET", url: "/missing.html", headers: browser });

    expect((await app.inject({ method: "GET", url: "/api/admin/visits" })).statusCode).toBe(401);
    const res = await app.inject({ method: "GET", url: "/api/admin/visits?days=7", headers: admin });
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const body = res.json();
    expect(body.total).toBe(3);
    expect(body.days).toHaveLength(7);
    expect(body.days.at(-1).views).toBe(3);
    expect(body.pages).toEqual([
      { page: "/", views: 2 },
      { page: "/about.html", views: 1 },
    ]);
  });

  it("sends the small pre-compressed copy to browsers that accept it", async () => {
    app = await makeApp({ WEB_DIR: webDir });
    const br = await app.inject({ method: "GET", url: "/", headers: { ...browser, "accept-encoding": "br, gzip" } });
    expect(br.headers["content-encoding"]).toBe("br");
    expect(br.headers["content-type"]).toMatch(/text\/html/);
    const plain = await app.inject({ method: "GET", url: "/about.html", headers: { ...browser, "accept-encoding": "br" } });
    expect(plain.statusCode).toBe(200);
    expect(plain.headers["content-encoding"]).toBeUndefined();
  });
});

describe("marking messages as replied", () => {
  it("ticks and unticks a message, and counts the ones still to answer", async () => {
    app = await makeApp({ ADMIN_TOKEN });
    app.store.insertMessage({ name: "Sam", email: "sam@example.com", topic: "website", message: "Need a site please.", ipHash: "x" });
    const done = await app.inject({ method: "PUT", url: "/api/admin/messages/1/done", headers: admin, payload: { done: true } });
    expect(done.json()).toEqual({ ok: true, id: 1, done: true });
    let list = (await app.inject({ method: "GET", url: "/api/admin/messages", headers: admin })).json();
    expect(list.open).toBe(0);
    expect(list.items[0].doneAt).toMatch(/^\d{4}-/);
    await app.inject({ method: "PUT", url: "/api/admin/messages/1/done", headers: admin, payload: { done: false } });
    list = (await app.inject({ method: "GET", url: "/api/admin/messages", headers: admin })).json();
    expect(list.open).toBe(1);
    expect(list.items[0].doneAt).toBeNull();
  });

  it("refuses bad requests and strangers", async () => {
    app = await makeApp({ ADMIN_TOKEN });
    expect((await app.inject({ method: "PUT", url: "/api/admin/messages/9/done", headers: admin, payload: { done: true } })).statusCode).toBe(404);
    expect((await app.inject({ method: "PUT", url: "/api/admin/messages/1/done", headers: admin, payload: { done: "yes" } })).statusCode).toBe(400);
    expect((await app.inject({ method: "PUT", url: "/api/admin/messages/1/done", payload: { done: true } })).statusCode).toBe(401);
  });
});
