import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import faqData from "../../content/faq.json";
import { faqHtml, linkify, plain, type FaqItem } from "./faq";

const faq = faqData as FaqItem[];

describe("common questions", () => {
  it("has a question and answer for every item", () => {
    expect(faq.length).toBeGreaterThan(5);
    for (const item of faq) {
      expect(item.q.trim().length, item.q).toBeGreaterThan(5);
      expect(item.a.trim().length, item.q).toBeGreaterThan(5);
    }
  });

  it("turns links to the site's own pages into links, and escapes everything else", () => {
    expect(linkify("See [prices](services.html#prices).")).toBe('See <a href="services.html#prices">prices</a>.');
    expect(linkify("<b>hi</b> & [x](#book)")).toBe('&lt;b&gt;hi&lt;/b&gt; &amp; <a href="#book">x</a>');
    expect(linkify("[Book](services.html?package=business#book)")).toBe(
      '<a href="services.html?package=business#book">Book</a>',
    );
    expect(linkify("[bad](services.html?a=1&b=2)")).not.toContain("<a");
    expect(linkify("[bad](https://example.com)")).toBe("[bad](https://example.com)");
    expect(linkify("[bad](javascript:alert(1))")).not.toContain("<a");
  });

  it("strips link markup for plain text", () => {
    expect(plain("See [prices](services.html#prices).")).toBe("See prices.");
  });

  it("builds into the services page, where every link works", () => {
    const out = faqHtml(faq);
    for (const item of faq) expect(out).toContain(`<summary>${item.q.replace(/'/g, "&#39;")}</summary>`);
    expect(out).not.toContain("](");
    expect(readFileSync(resolve(import.meta.dirname, "..", "services.html"), "utf8")).toContain("<!--faq-->");
    // Every linked page must be a real page of the site.
    const pages = new Set(readdirSync(resolve(import.meta.dirname, "..")).filter((f) => f.endsWith(".html")));
    for (const [, page] of out.matchAll(/href="([a-z-]+\.html)/g)) expect(pages.has(page!), page).toBe(true);
  });
});
