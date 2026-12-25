import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { apply, freeTimes, nextDays, seed, type CafeState, type CareState, type SalonState, type TradeState } from "../demo/logic.js";
import { makeApp } from "./helpers.js";

const now = new Date("2026-12-25T11:00:00Z");
let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe("demo rules", () => {
  it("skips Sundays and starts tomorrow in Adelaide", () => {
    expect(nextDays(now)).toEqual(["2026-12-26", "2026-12-28", "2026-12-29"]);
  });

  it("works out the café total itself and refuses sold-out items", () => {
    let s = seed("cafe", now) as CafeState;
    s = apply(s, { type: "order", name: "Kim", items: { "flat-white": 2, eggs: 1 }, total: 1 }, now);
    expect(s.orders.at(-1)).toMatchObject({ name: "Kim", total: 2400, step: 0 });
    s = apply(s, { type: "soldout", item: "eggs" }, now);
    expect(() => apply(s, { type: "order", name: "Kim", items: { eggs: 1 } }, now)).toThrow(/sold out/);
    expect(() => apply(s, { type: "order", name: "Kim", items: { __proto__: 1 } }, now)).toThrow(/add something/);
  });

  it("never double-books a stylist", () => {
    let s = seed("salon", now) as SalonState;
    const day = s.days[0]!;
    const book = { type: "book", name: "Kim", service: "cut", stylist: "Leo", day, start: 660 };
    s = apply(s, book, now);
    expect(() => apply(s, book, now)).toThrow(/just taken/);
    // Overlapping by half an hour is refused too.
    expect(() => apply(s, { ...book, start: 630 }, now)).toThrow(/just taken/);
    expect(freeTimes(s, "Leo", day, 60)).not.toContain(630);
    expect(freeTimes(s, "Leo", day, 60)).toContain(600);
  });

  it("only books a trade job after a quote is accepted", () => {
    let s = seed("trade", now) as TradeState;
    s = apply(s, { type: "request", name: "Kim", job: "tap", urgent: true }, now);
    const id = s.jobs.at(-1)!.id;
    expect(s.jobs.at(-1)).toMatchObject({ low: 230, high: 310 });
    expect(() => apply(s, { type: "advance", id }, now)).toThrow(/accept/);
    s = apply(s, { type: "quote", id, price: 250 }, now);
    s = apply(s, { type: "accept", id, day: s.days[1] }, now);
    s = apply(s, { type: "advance", id }, now);
    expect(s.jobs.at(-1)).toMatchObject({ price: 250, step: 3 });
  });

  it("shares care updates only during a visit", () => {
    let s = seed("care", now) as CareState;
    expect(() => apply(s, { type: "note", text: "Hi" }, now)).toThrow(/Start the visit/);
    s = apply(s, { type: "arrive" }, now);
    s = apply(s, { type: "task", task: "Music" }, now);
    expect(s.events.at(-1)?.text).toBe("Music: done.");
  });
});

describe("demo API", () => {
  it("saves a room, applies actions and explains refusals", async () => {
    app = await makeApp();
    const made = (await app.inject({ method: "POST", url: "/api/demo/salon" })).json();
    const url = `/api/demo/rooms/${made.room}`;
    const payload = { type: "book", name: "Kim", service: "fringe", stylist: "Mia", day: made.state.days[2], start: 540 };
    expect((await app.inject({ method: "POST", url: `${url}/actions`, payload })).statusCode).toBe(200);
    const again = await app.inject({ method: "POST", url: `${url}/actions`, payload });
    expect(again.statusCode).toBe(409);
    expect(again.json().message).toMatch(/just taken/);
    expect((await app.inject({ method: "GET", url })).json().state.bookings).toHaveLength(5);
  });

  it("keeps rooms private and 404s unknown ones", async () => {
    app = await makeApp();
    expect((await app.inject({ method: "POST", url: "/api/demo/toString" })).statusCode).toBe(404);
    expect((await app.inject({ method: "GET", url: `/api/demo/rooms/${"0".repeat(32)}` })).statusCode).toBe(404);
  });

  it("sends changes to an open screen straight away", async () => {
    app = await makeApp();
    await app.listen({ port: 0, host: "127.0.0.1" });
    const base = `http://127.0.0.1:${(app.server.address() as AddressInfo).port}/api/demo`;
    const { room } = (await (await fetch(`${base}/cafe`, { method: "POST" })).json()) as { room: string };
    const live = await fetch(`${base}/rooms/${room}/live`);
    const reader = live.body!.getReader();
    await reader.read();
    await fetch(`${base}/rooms/${room}/actions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "soldout", item: "eggs" }),
    });
    const { value } = await reader.read();
    expect(new TextDecoder().decode(value)).toContain('"soldOut":["eggs"]');
    await reader.cancel();
  });

  it("deletes old rooms", async () => {
    app = await makeApp();
    app.store.saveDemo("a", "{}");
    expect(app.store.deleteDemosBefore(Date.now() + 1000)).toBe(1);
  });
});
