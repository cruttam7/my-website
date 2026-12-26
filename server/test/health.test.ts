import { afterEach, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp } from "./helpers.js";

let app: FastifyInstance;
afterEach(async () => app?.close());

describe("GET /api/health", () => {
  it("reports ok with a working database", async () => {
    app = await makeApp({ SERVER_LABEL: "test-box" });
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe("ok");
    expect(body.server).toBe("test-box");
    expect(body.checks.database).toBe("ok");
    expect(typeof body.uptimeSeconds).toBe("number");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("sends security headers", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("returns JSON 404 for unknown API routes", async () => {
    app = await makeApp();
    const res = await app.inject({ method: "GET", url: "/api/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json().error).toBe("not_found");
  });
});
