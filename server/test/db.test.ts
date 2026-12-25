import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Store } from "../db.js";

describe("Store", () => {
  it("creates the database file and keeps data across restarts", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "site-db-"));
    const file = path.join(dir, "nested", "site.db");
    const a = new Store(file);
    a.insertMessage({ name: "A", email: "a@example.com", topic: "other", message: "hello there", ipHash: "x" });
    a.close();
    const b = new Store(file);
    expect(b.countMessages()).toBe(1);
    b.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
