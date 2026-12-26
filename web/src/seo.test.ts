import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fillIndustries, type Industry } from "./industry";
import { fontPreload, headTags, isHidden, pageUrl, robotsTxt, sitemapXml, startingPrice, structuredData, type Site } from "./seo";

const root = resolve(import.meta.dirname, "..", "..");
const web = resolve(root, "web");
const json = (file: string) => JSON.parse(readFileSync(resolve(root, "content", file), "utf8"));
/** A page as the build sees it, with the kind-of-business pages filled in from content/industries.json. */
const read = (file: string) => fillIndustries(readFileSync(resolve(web, file), "utf8"), json("industries.json") as Industry[]);
const pages = readdirSync(web).filter((f) => f.endsWith(".html"));
const site: Site = { url: "https://example.com.au", name: "Uttam Dhakal", locale: "en_AU", shareImage: "/img/share.jpg" };
const meta = (html: string, name: string) => new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(html)?.[1];
const ldJson = (script: string) => JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, ""));

describe("search tags", () => {
  it("gives each page its own address and the home page the root", () => {
    expect(pageUrl(site, "index.html")).toBe("https://example.com.au/");
    expect(pageUrl(site, "services.html")).toBe("https://example.com.au/services.html");
    expect(pageUrl({ ...site, url: "https://example.com.au/" }, "about.html")).toBe("https://example.com.au/about.html");
  });

  it("asks search engines not to list demos, the 404 page, the inbox or the flyer", () => {
    expect(isHidden("inbox.html")).toBe(true);
    expect(isHidden("flyer.html")).toBe(true);
    expect(headTags(site, "demo-cafe.html")).toContain('<meta name="robots" content="noindex, follow" />');
    expect(headTags(site, "demo-cafe.html")).toContain('rel="canonical" href="https://example.com.au/demo-cafe.html"');
    expect(headTags(site, "404.html")).toBe('<meta name="robots" content="noindex, follow" />');
    expect(headTags(site, "services.html")).not.toContain("noindex");
    expect(headTags(site, "services.html")).toContain('<link rel="canonical" href="https://example.com.au/services.html" />');
    expect(headTags(site, "services.html")).toContain('<meta property="og:image" content="https://example.com.au/img/share.jpg" />');
  });

  it("lists only real pages in the sitemap, home page first", () => {
    const xml = sitemapXml(site, pages);
    expect(xml.indexOf("<loc>https://example.com.au/</loc>")).toBeGreaterThan(0);
    expect(xml.indexOf("<loc>https://example.com.au/</loc>")).toBeLessThan(xml.indexOf("services.html"));
    for (const page of pages) {
      if (isHidden(page)) expect(xml, page).not.toContain(page);
      else if (page !== "index.html") expect(xml, page).toContain(`<loc>https://example.com.au/${page}</loc>`);
    }
  });

  it("points robots.txt at the sitemap and keeps the API out", () => {
    expect(robotsTxt(site)).toContain("Sitemap: https://example.com.au/sitemap.xml");
    expect(robotsTxt(site)).toContain("Disallow: /api/");
  });

  it("reads starting prices", () => {
    expect(startingPrice("From $1,490")).toBe(1490);
    expect(startingPrice("Not included")).toBeUndefined();
  });
});

describe("structured data", () => {
  const profile = json("profile.json");
  const pricing = json("pricing.json");

  it("describes the person and service on the home page, with no made-up details", () => {
    const script = structuredData(site, "index.html", profile, pricing);
    const graph = ldJson(script)["@graph"] as Record<string, unknown>[];
    expect(graph.map((node) => node["@type"])).toEqual(["WebSite", "Person", "Service"]);
    expect(script).toContain("Adelaide");
    expect(script).not.toMatch(/"(address|telephone|aggregateRating|review|award)"/);
  });

  const node = (script: string, type: string) =>
    (ldJson(script)["@graph"] as Record<string, unknown>[]).find((n) => n["@type"] === type) as Record<string, any>;

  it("lists each package's starting price on the services page", () => {
    const data = node(structuredData(site, "services.html", profile, pricing), "Service");
    const offers = data.hasOfferCatalog.itemListElement as { name: string; priceSpecification: { minPrice: number } }[];
    expect(offers.map((o) => o.name)).toEqual(pricing.packages.map((p: { name: string }) => p.name));
    expect(offers.map((o) => o.priceSpecification.minPrice)).toEqual([690, 1490, 2490]);
  });

  it("lists the common questions and plain-text answers on the services page", () => {
    const faq = json("faq.json") as { q: string; a: string }[];
    const page = node(structuredData(site, "services.html", profile, pricing, faq), "FAQPage");
    const questions = page.mainEntity as { name: string; acceptedAnswer: { text: string } }[];
    expect(questions.map((q) => q.name)).toEqual(faq.map((f) => f.q));
    for (const q of questions) expect(q.acceptedAnswer.text).not.toMatch(/\]\(|<a /);
    expect(node(structuredData(site, "services.html", profile, pricing), "FAQPage")).toBeUndefined();
  });

  it("preloads the heading font only when the build has it", () => {
    expect(fontPreload(["assets/main-abc.js", "assets/bricolage-grotesque-Dk3f_9.woff2"])).toBe(
      '<link rel="preload" href="./assets/bricolage-grotesque-Dk3f_9.woff2" as="font" type="font/woff2" crossorigin />',
    );
    expect(fontPreload(["assets/nunito-x1.woff2"])).toBe("");
  });

  it("can't be broken out of by text in the content", () => {
    const evil = { ...profile, name: "</script><script>alert(1)</script>" };
    expect(structuredData(site, "index.html", evil, pricing)).not.toContain("</script><script>");
  });

  it("adds nothing to other pages", () => {
    expect(structuredData(site, "about.html", profile, pricing)).toBe("");
  });
});

describe("every page", () => {
  const listed = pages.filter((p) => p !== "404.html");

  it("has a title and description of a good length, different from every other page", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const page of listed) {
      const html = read(page);
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "";
      const description = meta(html, "description") ?? "";
      expect(title.length, `${page} title`).toBeGreaterThan(10);
      expect(title.length, `${page} title`).toBeLessThanOrEqual(65);
      expect(description.length, `${page} description`).toBeGreaterThanOrEqual(70);
      expect(description.length, `${page} description`).toBeLessThanOrEqual(160);
      expect(meta(html, "og:title"), page).toBe(title);
      expect(titles.has(title), `${page} title repeats`).toBe(false);
      expect(descriptions.has(description), `${page} description repeats`).toBe(false);
      titles.add(title);
      descriptions.add(description);
    }
  });

  it("mentions Adelaide in the main pages' titles", () => {
    for (const page of ["index.html", "services.html", "about.html", "contact.html"]) {
      expect(/<title>([^<]*)<\/title>/.exec(read(page))?.[1], page).toContain("Adelaide");
    }
  });

  it("only quotes prices that are in the price list", () => {
    const prices = new Set((json("pricing.json").packages as { price: string }[]).map((p) => startingPrice(p.price)));
    for (const page of pages) {
      for (const match of (meta(read(page), "description") ?? "").matchAll(/\$[\d,]+/g)) {
        expect(prices.has(startingPrice(match[0])), `${page}: ${match[0]}`).toBe(true);
      }
    }
  });

  it("has exactly one main heading", () => {
    for (const page of pages) expect(read(page).match(/<h1[\s>]/g)?.length, page).toBe(1);
  });

  it("describes every image, or marks it as decoration", () => {
    for (const page of [...pages, "partials/header.html", "partials/footer.html"]) {
      for (const img of read(page).match(/<img\b[^>]*>/g) ?? []) expect(img, page).toMatch(/\salt="[^"]*"/);
    }
  });

  it("leaves the site's address to the build, so a new domain is a one-line change", () => {
    for (const page of pages) {
      expect(read(page), page).not.toMatch(/property="og:(url|image)"|rel="canonical"/);
      expect(read(page), page).not.toContain(json("site.json").url);
    }
  });
});
