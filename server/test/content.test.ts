import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

describe("content API", () => {
  it("lists projects with their tags", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/projects" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.count).toBeGreaterThan(0);
    expect(body.tags).toContain("TypeScript");
  });

  it("filters projects by tag, case-insensitively", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/projects?tag=sqlite" });
    const body = res.json();
    expect(body.items.length).toBeGreaterThan(0);
    for (const p of body.items) expect(p.tags.map((t: string) => t.toLowerCase())).toContain("sqlite");
  });

  it("filters featured projects", async () => {
    app = await makeApp();
    const body = (await app.inject({ method: "GET", url: "/api/projects?featured=true" })).json();
    expect(body.items.every((p: { featured: boolean }) => p.featured)).toBe(true);
  });

  it("rejects a bad query", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/projects?featured=maybe" });
    expect(res.statusCode).toBe(400);
  });

  it("gets one project, and 404s for an unknown slug", async () => {
    app = await makeApp();
    const ok = await app.inject({ method: "GET", url: "/api/projects/portfolio-platform" });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().slug).toBe("portfolio-platform");
    const missing = await app.inject({ method: "GET", url: "/api/projects/nope" });
    expect(missing.statusCode).toBe(404);
  });

  it("lists posts without bodies and serves one post in full", async () => {
    app = await makeApp();
    const list = (await app.inject({ method: "GET", url: "/api/posts" })).json();
    expect(list.items[0].body).toBeUndefined();
    const post = (await app.inject({ method: "GET", url: `/api/posts/${list.items[0].slug}` })).json();
    expect(Array.isArray(post.body)).toBe(true);
  });

  it("serves the profile without any phone, email or street address", async () => {
    app = await makeApp();
    const raw = (await app.inject({ method: "GET", url: "/api/profile" })).body;
    expect(raw).not.toMatch(/@[a-z0-9-]+\.[a-z]/i); // no email addresses
    expect(raw).not.toMatch(/\b04\d{2}\s?\d{3}\s?\d{3}\b/); // no AU mobile numbers
    expect(raw).not.toMatch(/\b(Avenue|Street|Road|Terrace)\b/);
  });
});
