import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { ADMIN_TOKEN, makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

const valid = {
  name: "Sam Taylor",
  email: "sam@example.com",
  topic: "website",
  message: "Hi, I run a small cafe and need a simple website with a booking form.",
};

describe("POST /api/contact", () => {
  it("stores a valid message", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "POST", url: "/api/contact", payload: valid });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ ok: true, id: 1 });
    expect(app.store.countMessages()).toBe(1);
  });

  it("returns field errors for invalid input", async () => {
    app = await makeApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/contact",
      payload: { name: "S", email: "not-an-email", message: "short" },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBe("validation_error");
    expect(Object.keys(body.fields)).toEqual(expect.arrayContaining(["name", "email", "message"]));
    expect(app.store.countMessages()).toBe(0);
  });

  it("pretends success but stores nothing when the honeypot is filled", async () => {
    app = await makeApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/contact",
      payload: { ...valid, website: "http://spam.example" },
    });
    expect(res.statusCode).toBe(201);
    expect(app.store.countMessages()).toBe(0);
  });

  it("rate-limits to 5 messages per window", async () => {
    app = await makeApp();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) {
      codes.push((await app.inject({ method: "POST", url: "/api/contact", payload: valid })).statusCode);
    }
    expect(codes.slice(0, 5).every((c) => c === 201)).toBe(true);
    expect(codes[5]).toBe(429);
  });

  it("rejects oversized bodies", async () => {
    app = await makeApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/contact",
      payload: { ...valid, message: "x".repeat(20_000) },
    });
    expect(res.statusCode).toBe(413);
  });
});

describe("admin inbox", () => {
  it("does not exist when no token is configured", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/admin/messages" });
    expect(res.statusCode).toBe(404);
  });

  it("requires the bearer token", async () => {
    app = await makeApp({ ADMIN_TOKEN });
    const res = await app.inject({
      method: "GET",
      url: "/api/admin/messages",
      headers: { authorization: "Bearer wrong" },
    });
    expect(res.statusCode).toBe(401);
  });

  it("lists stored messages newest first", async () => {
    app = await makeApp({ ADMIN_TOKEN });
    await app.inject({ method: "POST", url: "/api/contact", payload: valid });
    await app.inject({ method: "POST", url: "/api/contact", payload: { ...valid, name: "Second Person" } });
    const res = await app.inject({
      method: "GET",
      url: "/api/admin/messages",
      headers: { authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.total).toBe(2);
    expect(body.items[0].name).toBe("Second Person");
    expect(body.items[0].ip_hash).toBeUndefined();
  });
});
