import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const web = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(web, file), "utf8");
const pages = readdirSync(web).filter((f) => f.endsWith(".html"));

describe("trust basics", () => {
  it("builds every page, including privacy", () => {
    const vite = readFileSync(resolve(web, "..", "vite.config.ts"), "utf8");
    for (const page of pages) expect(vite, page).toContain(`web("${page}")`);
  });

  it("links the privacy page from the footer and the contact form", () => {
    expect(read("partials/footer.html")).toContain('href="privacy.html"');
    expect(read("contact.html")).toContain('href="privacy.html"');
  });

  it("shows prices and a booking form on the services page", () => {
    const services = read("services.html");
    expect(services).toContain('id="pricing-list"');
    expect(services).toContain('id="book-form"');
    expect(services).toContain('href="privacy.html"');
    expect(read("contact.html")).toContain('href="services.html#book"');
    expect(read("privacy.html")).toContain("When you book a free chat");
  });

  it("explains the question helper on the privacy page", () => {
    expect(read("privacy.html")).toContain("The question helper");
    expect(read("privacy.html")).toMatch(/isn't sent to me or anyone else/);
  });

  it("labels every demo as a made-up business", () => {
    for (const page of pages.filter((f) => f.startsWith("demo-"))) {
      expect(read(page), page).toMatch(/class="demo-tag">Demo · .+ is a made-up /);
    }
  });

  it("lists every demo on the demos page and links each from the others", () => {
    const demos = pages.filter((f) => f.startsWith("demo-"));
    expect(demos.length).toBeGreaterThanOrEqual(6);
    for (const page of demos) {
      expect(read("demos.html"), page).toContain(`href="${page}"`);
      for (const other of demos.filter((f) => f !== page)) expect(read(other), `${other} links ${page}`).toContain(`href="${page}"`);
    }
  });

  it("keeps placeholders out of what visitors can read", () => {
    for (const page of [...pages, "partials/footer.html", "partials/header.html"]) {
      const visible = read(page).replace(/<!--[\s\S]*?-->/g, "");
      expect(visible, page).not.toMatch(/\bPLACEHOLDER\b|\bTODO\b|[Ll]orem ipsum/);
    }
  });
});
