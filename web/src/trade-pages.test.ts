import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import industriesData from "../../content/industries.json";
import pricingData from "../../content/pricing.json";
import { checkResult, QUESTIONS, resultMessage, unanswered, type Answers } from "./check-logic";
import { flyerFor } from "./flyer";
import { checkIndustries, fillIndustries, industryCardsHtml, industryHtml, type Industry } from "./industry";
import { csvCell, messagesCsv, type InboxMessage } from "./inbox-view";
import { SAMPLES, savedIdea } from "./preview";
import { fillPrices } from "./prices";
import { structuredData, type Site } from "./seo";
import { shareUrl } from "./share";

const root = resolve(import.meta.dirname, "..", "..");
const read = (file: string) => readFileSync(resolve(root, "web", file), "utf8");
const industries = industriesData as Industry[];
const packages = pricingData.packages;
const site: Site = { url: "https://example.com.au", name: "Uttam Dhakal", locale: "en_AU", shareImage: "/img/share.jpg" };
const profile = { name: "Uttam Dhakal", role: "Web developer", location: "Adelaide" };

describe("pages for each kind of business", () => {
  it("has a page for barbers, salons, takeaways and tradies, each built and themed", () => {
    expect(industries.map((i) => i.id)).toEqual(["barbers", "salons", "takeaways", "tradies"]);
    const vite = readFileSync(resolve(root, "vite.config.ts"), "utf8");
    for (const item of industries) {
      const page = read(item.file);
      expect(vite, item.file).toContain(`web("${item.file}")`);
      expect(page, item.file).toContain(`<!--industry:${item.id}-->`);
      expect(page, item.file).toContain(`<title>${item.title}</title>`);
      expect(page, item.file).toContain(`data-trade="${item.trade}" data-fixed-trade`);
      expect(Object.hasOwn(SAMPLES, item.trade), item.trade).toBe(true);
    }
  });

  it("checks the content file, so a wrong package or page name stops the build", () => {
    const ids = packages.map((p) => p.id);
    expect(() => checkIndustries(industries, ids)).not.toThrow();
    expect(() => checkIndustries([{ ...industries[0]!, package: "gold" }], ids)).toThrow(/package/);
    expect(() => checkIndustries([{ ...industries[0]!, file: "https://evil.example/x.html" }], ids)).toThrow(/page name/);
    expect(() => checkIndustries([industries[0]!, industries[0]!], ids)).toThrow(/twice/);
  });

  it("builds a page with pains, the demo, the suggested package price, questions and a booking link", () => {
    const barbers = industries.find((i) => i.id === "barbers")!;
    const page = fillPrices(industryHtml(barbers), packages);
    expect(page).toContain(barbers.headline);
    for (const p of barbers.pains) expect(page).toContain(p.fix.replace(/'/g, "&#39;"));
    expect(page).toContain('href="demo-barber.html"');
    expect(page).toContain('href="services.html?package=business#book"');
    expect(page).toContain(packages.find((p) => p.id === "business")!.price);
    expect(page).toContain('href="check.html"');
    expect(page).toContain("data-share=");
    expect(page).not.toMatch(/<!--(price|package):/);
  });

  it("only links to the site's own pages from the questions", () => {
    for (const item of industries) {
      const page = industryHtml(item);
      const hrefs = [...page.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
      for (const href of hrefs) expect(href, item.id).toMatch(/^[a-z0-9-]+\.html(\?[a-z]+=[a-z]+)?(#[a-z]+)?$/);
    }
  });

  it("fills the cards and pages, and stops on an unknown page", () => {
    const html = fillIndustries("<!--industries--><!--industry:tradies-->", industries);
    for (const item of industries) expect(industryCardsHtml(industries)).toContain(`href="${item.file}"`);
    expect(html).toContain(industries.find((i) => i.id === "tradies")!.headline.replace(/'/g, "&#39;"));
    expect(() => fillIndustries("<!--industry:dentists-->", industries)).toThrow(/dentists/);
  });

  it("links the pages from the home and services pages", () => {
    expect(read("index.html")).toContain("<!--industries-->");
    expect(read("services.html")).toContain("<!--industries-->");
  });

  it("tells search engines what each page offers, with its own questions and no address or phone", () => {
    const tradies = industries.find((i) => i.id === "tradies")!;
    const script = structuredData(site, tradies.file, profile, pricingData, [], industries);
    const data = JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, ""));
    const [service, faq] = data["@graph"];
    expect(service.name).toBe("Websites for tradies in Adelaide");
    expect(service.audience.audienceType).toBe("Tradies");
    expect(service.offers.priceSpecification.minPrice).toBe(1490);
    expect(faq["@type"]).toBe("FAQPage");
    expect(faq["@id"]).toBe(`https://example.com.au/${tradies.file}#faq`);
    expect(script).not.toMatch(/telephone|streetAddress|aggregateRating|review/i);
  });

  it("keeps the colours a page was made with", () => {
    const theme = read("public/theme.js");
    expect(theme).toContain("data-fixed-trade");
    for (const trade of Object.keys(SAMPLES)) expect(theme, trade).toContain(trade);
  });
});

describe("home page preview", () => {
  it("offers barbers, nail salons and takeaways as well", () => {
    const home = read("index.html");
    for (const trade of ["barber", "nails", "takeaway"]) {
      expect(home, trade).toContain(`name="trade" value="${trade}"`);
      expect(SAMPLES[trade as keyof typeof SAMPLES].items).toHaveLength(3);
    }
    expect(read("src/styles.css")).toContain('[data-trade="nails"]');
    expect(read("src/styles.css")).toContain('[data-trade="takeaway"]');
  });

  it("starts the contact form with the check result when there is one", () => {
    const store = new Map<string, string>([["idea", "Hi Uttam, I did the free website check"]]);
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => store.get(k) ?? null });
    try {
      expect(savedIdea()).toBe("Hi Uttam, I did the free website check");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("free website check", () => {
  const all = (value: boolean): Answers => Object.fromEntries(QUESTIONS.map((q) => [q.id, value]));
  const scoredCount = QUESTIONS.filter((q) => q.scored).length;

  it("says how many questions there are, correctly", () => {
    expect(QUESTIONS).toHaveLength(9);
    expect(read("check.html")).toContain("nine yes or no questions");
    for (const q of QUESTIONS.filter((q) => q.scored)) expect(q.tip.length, q.id).toBeGreaterThan(20);
  });

  it("knows which questions are still unanswered", () => {
    expect(unanswered({}).length).toBe(QUESTIONS.length);
    expect(unanswered(all(true))).toEqual([]);
  });

  it("gives a full score and no tips when everything is in place", () => {
    const r = checkResult(all(true));
    expect(r.score).toBe(scoredCount);
    expect(r.total).toBe(scoredCount);
    expect(r.tips).toEqual([]);
    expect(r.packageId).toBeUndefined();
    expect(r.band).toBe("In great shape");
  });

  it("gives a tip for every no and suggests a package", () => {
    const noSite = { ...all(false), "takes-bookings": false };
    const r = checkResult(noSite);
    expect(r.score).toBe(0);
    expect(r.tips).toHaveLength(scoredCount);
    expect(r.packageId).toBe("starter");
    expect(r.band).toBe("Customers may be missing you");
  });

  it("suggests bookings when customers book but can't do it online", () => {
    expect(checkResult({ ...all(true), "online-anytime": false }).packageId).toBe("bookings");
    expect(checkResult({ ...all(true), "takes-bookings": false, "online-anytime": false }).packageId).toBeUndefined();
  });

  it("only suggests packages that exist", () => {
    const ids = packages.map((p) => p.id);
    for (let mask = 0; mask < 2 ** QUESTIONS.length; mask += 7) {
      const answers = Object.fromEntries(QUESTIONS.map((q, i) => [q.id, Boolean(mask & (1 << i))]));
      const id = checkResult(answers).packageId;
      if (id) expect(ids).toContain(id);
    }
  });

  it("writes a first message for the contact form", () => {
    const r = checkResult(all(true));
    expect(resultMessage(r)).toContain(`${scoredCount} out of ${scoredCount}`);
    expect(resultMessage(r, "Site with bookings")).toContain("the site with bookings");
  });

  it("explains on the privacy page that answers stay in the browser", () => {
    expect(read("privacy.html")).toContain("The free website check");
    expect(read("partials/footer.html")).toContain('href="check.html"');
  });
});

describe("sharing and flyers", () => {
  it("shares the page's main address without extra bits", () => {
    expect(shareUrl("https://example.com.au/check.html", "http://localhost/check.html?x=1#top")).toBe("https://example.com.au/check.html");
    expect(shareUrl(null, "http://localhost/check.html?x=1#top")).toBe("http://localhost/check.html");
  });

  it("makes a flyer for each trade, and the general one otherwise", () => {
    expect(flyerFor("barbers")?.file).toBe("websites-for-barbers.html");
    expect(flyerFor("dentists")).toBeUndefined();
    expect(flyerFor(null)).toBeUndefined();
    const flyer = read("flyer.html");
    for (const item of industries) expect(flyer, item.id).toContain(`href="flyer.html?for=${item.id}"`);
  });
});

describe("inbox spreadsheet", () => {
  const m: InboxMessage = {
    id: 1,
    name: "=HYPERLINK(\"x\")",
    email: "sam@example.com",
    topic: "chat",
    message: 'Line one, "quoted"\nline two',
    createdAt: "2026-12-26T09:00:00.000Z",
    doneAt: null,
  };

  it("stops spreadsheet formulas and keeps commas, quotes and new lines in one cell", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell("plain")).toBe("plain");
  });

  it("writes a header and one row per message", () => {
    const csv = messagesCsv([m]);
    const lines = csv.replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[0]).toBe("Date,Name,Email,Topic,Replied,Message");
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain("Free chat booking,No,");
    expect(read("inbox.html")).toContain('id="inbox-csv"');
  });
});
