import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { homeAddress } from "./flyer";
import { QUICKBAR_HTML } from "./quickbar";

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

describe("the ten upgrades", () => {
  it("shows how it works and the starting price on the home page", () => {
    const home = read("index.html");
    expect(home).toContain('class="section how"');
    expect(home).toContain("<!--from-price-->");
    expect(home).toContain('href="services.html#prices"');
  });

  it("tells visitors how each demo could work for their business, with a package and a booking link", () => {
    for (const page of pages.filter((f) => f.startsWith("demo-"))) {
      const html = read(page);
      expect(html, page).toContain("How this could work for your business");
      expect(html, page).toMatch(/<!--price:[a-z]+-->/);
      expect(html, page).toMatch(/href="services\.html\?package=[a-z]+#book"/);
    }
  });

  it("gives the not-found page links to the main places", () => {
    const notFound = read("404.html");
    for (const href of ["./", "demos.html", "services.html#prices", "services.html#book", "contact.html"]) {
      expect(notFound, href).toContain(`href="${href}"`);
    }
  });

  it("keeps a phone number out of the quick-contact bar", () => {
    expect(QUICKBAR_HTML).toContain('href="services.html#book"');
    expect(QUICKBAR_HTML).toContain('href="contact.html"');
    expect(QUICKBAR_HTML).not.toMatch(/tel:|\d{4}\s?\d{3}\s?\d{3}/);
  });

  it("keeps the inbox and flyer for Uttam alone", () => {
    for (const page of ["inbox.html", "flyer.html"]) {
      expect(read(page), page).toContain("data-no-quickbar");
      expect(read("partials/footer.html"), page).not.toContain(`href="${page}"`);
    }
    expect(read("inbox.html")).toContain('content="no-referrer"');
  });

  it("puts the site's home address on the flyer's code", () => {
    expect(homeAddress("https://example.com.au/flyer.html", "http://localhost/flyer.html")).toBe("https://example.com.au/");
    expect(homeAddress(null, "http://localhost:5173/flyer.html")).toBe("http://localhost:5173/");
  });

  it("explains the visit count on the privacy page", () => {
    expect(read("privacy.html")).toContain("A simple visit count");
    expect(read("privacy.html")).toMatch(/doesn't keep your internet address/);
  });
});
