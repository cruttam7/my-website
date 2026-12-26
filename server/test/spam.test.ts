import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { countLinks, LINKS_MESSAGE, tooFast } from "../routes/contact.js";
import { makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

const message = {
  name: "Sam Taylor",
  email: "sam@example.com",
  topic: "website",
  message: "Hi, I run a small cafe and need a simple website with a booking form.",
};

const booking = {
  name: "Priya Shah",
  email: "priya@example.com",
  way: "video",
  times: "Weekday mornings",
};

const links = (n: number) => Array.from({ length: n }, (_, i) => `https://site${i}.example`).join(" ");

describe("spam checks", () => {
  it("knows a too-fast form from a normal one", () => {
    expect(tooFast("400")).toBe(true);
    expect(tooFast("8000")).toBe(false);
    expect(tooFast(undefined)).toBe(false);
    expect(tooFast("not a number")).toBe(false);
    expect(countLinks("see https://www.a.com and www.b.com")).toBe(2);
  });

  it("pretends success but saves nothing when a form is sent too fast", async () => {
    app = await makeApp();
    const contact = await app.inject({ method: "POST", url: "/api/contact", payload: { ...message, elapsed: "300" } });
    const book = await app.inject({ method: "POST", url: "/api/book", payload: { ...booking, elapsed: 250 } });
    expect(contact.statusCode).toBe(201);
    expect(book.statusCode).toBe(201);
    expect(app.store.countMessages()).toBe(0);
  });

  it("saves a form that took a normal time, or that doesn't say", async () => {
    app = await makeApp();
    await app.inject({ method: "POST", url: "/api/contact", payload: { ...message, elapsed: "45000" } });
    await app.inject({ method: "POST", url: "/api/contact", payload: message });
    await app.inject({ method: "POST", url: "/api/book", payload: { ...booking, elapsed: "30000" } });
    expect(app.store.countMessages()).toBe(3);
  });

  it("asks for fewer links instead of saving a message full of them", async () => {
    app = await makeApp();
    const contact = await app.inject({ method: "POST", url: "/api/contact", payload: { ...message, message: `Look: ${links(4)}` } });
    expect(contact.statusCode).toBe(400);
    expect(contact.json().fields.message).toBe(LINKS_MESSAGE);
    const book = await app.inject({ method: "POST", url: "/api/book", payload: { ...booking, notes: links(5) } });
    expect(book.statusCode).toBe(400);
    expect(book.json().fields.notes).toBe(LINKS_MESSAGE);
    const ok = await app.inject({ method: "POST", url: "/api/contact", payload: { ...message, message: `Our pages: ${links(3)}` } });
    expect(ok.statusCode).toBe(201);
    expect(app.store.countMessages()).toBe(1);
  });
});
