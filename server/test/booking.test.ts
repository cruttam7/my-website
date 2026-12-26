import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { ROOT } from "../config.js";
import { buildEmail } from "../email.js";
import { BookingSchema, bookingMessage, packageNames } from "../routes/contact.js";
import { makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

const valid = {
  name: "Priya Shah",
  email: "priya@example.com",
  business: "Shah's Bakery",
  package: "business",
  way: "phone",
  times: "Weekday mornings",
  phone: "0400 000 000",
  notes: "We want our menu online.",
};

describe("POST /api/book", () => {
  it("saves a booking as a free-chat message with every detail", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "POST", url: "/api/book", payload: valid });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ ok: true, id: 1 });
    const [msg] = app.store.listMessages();
    expect(msg).toMatchObject({ name: "Priya Shah", email: "priya@example.com", topic: "chat" });
    expect(msg!.message).toContain("Small business site");
    expect(msg!.message).toContain("Phone call");
    expect(msg!.message).toContain("Weekday mornings");
    expect(msg!.message).toContain("0400 000 000");
    expect(msg!.message).toContain("Shah's Bakery");
    expect(msg!.message).toContain("We want our menu online.");
  });

  it("needs a phone number only for a phone call", async () => {
    app = await makeApp();
    const noPhone = await app.inject({ method: "POST", url: "/api/book", payload: { ...valid, phone: "" } });
    expect(noPhone.statusCode).toBe(400);
    expect(noPhone.json().fields).toHaveProperty("phone");
    const video = await app.inject({ method: "POST", url: "/api/book", payload: { ...valid, way: "video", phone: "" } });
    expect(video.statusCode).toBe(201);
  });

  it("returns field errors and saves nothing for bad input", async () => {
    app = await makeApp();
    const res = await app.inject({
      method: "POST",
      url: "/api/book",
      payload: { name: "P", email: "nope", way: "fax", times: "" },
    });
    expect(res.statusCode).toBe(400);
    expect(Object.keys(res.json().fields)).toEqual(expect.arrayContaining(["name", "email", "way", "times"]));
    expect(app.store.countMessages()).toBe(0);
  });

  it("pretends success but stores nothing when the honeypot is filled", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "POST", url: "/api/book", payload: { ...valid, website: "spam" } });
    expect(res.statusCode).toBe(201);
    expect(app.store.countMessages()).toBe(0);
  });

  it("rate-limits to 5 bookings per window", async () => {
    app = await makeApp();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await app.inject({ method: "POST", url: "/api/book", payload: valid })).statusCode);
    expect(codes.slice(0, 5).every((c) => c === 201)).toBe(true);
    expect(codes[5]).toBe(429);
  });
});

describe("booking message", () => {
  it("says 'Not sure yet' for an unknown package and leaves out empty extras", () => {
    const b = BookingSchema.parse({ name: "Sam", email: "s@example.com", way: "video", times: "Any evening" });
    const text = bookingMessage(b, { business: "Small business site" });
    expect(text).toContain("Not sure yet");
    expect(text).not.toContain("Phone:");
    expect(text).not.toContain("Business:");
    expect(text).not.toContain("Notes:");
  });

  it("emails with a subject that says it's a free chat", () => {
    const mail = buildEmail(
      { to: "me@example.com", gmail: { user: "me@example.com", appPassword: "x" } },
      { id: 3, name: "Sam", email: "s@example.com", topic: "chat", message: "Would like a free chat.", createdAt: "2026-12-26T01:00:00Z" },
      "https://example.com",
    );
    expect(mail.subject).toBe("New enquiry from Sam: a free chat");
  });

  it("knows every package on the pricing page", () => {
    const pricing = JSON.parse(readFileSync(path.join(ROOT, "content", "pricing.json"), "utf8")) as {
      packages: { id: string; name: string }[];
    };
    const names = packageNames(path.join(ROOT, "content"));
    for (const p of pricing.packages) expect(names[p.id]).toBe(p.name);
  });
});
