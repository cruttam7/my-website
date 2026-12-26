import { defineConfig, type Plugin } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { faqHtml, type FaqItem } from "./web/src/faq";
import { checkIndustries, fillIndustries, type Industry } from "./web/src/industry";
import { fillPrices, type PricedPackage } from "./web/src/prices";
import { fontPreload, headTags, robotsTxt, sitemapXml, structuredData, type Pricing, type Profile, type Site } from "./web/src/seo";

const web = (file: string) => resolve(import.meta.dirname, "web", file);
const content = <T>(file: string) => JSON.parse(readFileSync(resolve(import.meta.dirname, "content", file), "utf8")) as T;

/** The pages for one kind of business, checked once so a mistake stops the build. */
function industries(): Industry[] {
  const items = content<Industry[]>("industries.json");
  checkIndustries(items, content<{ packages: PricedPackage[] }>("pricing.json").packages.map((p) => p.id));
  return items;
}

/** Puts the shared header and footer into every page, marks the current page in the menu,
 *  builds the common questions from content/faq.json (the site helper answers from the same file)
 *  and fills in prices from content/pricing.json. */
function partials(): Plugin {
  return {
    name: "partials",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const file = ctx.path.split("/").pop() || "index.html";
        const href = file === "index.html" ? "./" : file.startsWith("demo-") ? "demos.html" : file;
        const header = readFileSync(web("partials/header.html"), "utf8").replace(
          `<li><a href="${href}">`,
          `<li><a href="${href}" aria-current="page">`,
        );
        const filled = html
          .replace("    <!--header-->", header)
          .replace("    <!--footer-->", readFileSync(web("partials/footer.html"), "utf8"))
          .replace("<!--faq-->", () => faqHtml(content<FaqItem[]>("faq.json")));
        // Pages for barbers, salons and so on come from content/industries.json.
        const withIndustries = fillIndustries(filled, industries());
        // Prices like "from $690" come from content/pricing.json, so pages never show an old price.
        return fillPrices(withIndustries, content<{ packages: PricedPackage[] }>("pricing.json").packages);
      },
    },
  };
}

/** Preloads the heading font in the built pages. Vite only knows the font's final name once the build is done. */
function preloadFont(): Plugin {
  return {
    name: "preload-font",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const tag = ctx.bundle ? fontPreload(Object.keys(ctx.bundle)) : "";
        return tag ? html.replace("</title>", `</title>\n    ${tag}`) : html;
      },
    },
  };
}

/** Search basics on every page (main address, sharing tags, "don't list" on demos, structured data),
 *  plus robots.txt and sitemap.xml built from the same page list. The address comes from
 *  SITE_URL or content/site.json, so a new domain later is a one-line change. */
function seo(pages: string[]): Plugin {
  const fromFile = content<Site>("site.json");
  const site: Site = { ...fromFile, url: (process.env.SITE_URL || fromFile.url).replace(/\/+$/, "") };
  const files = { "robots.txt": () => robotsTxt(site), "sitemap.xml": () => sitemapXml(site, pages) };
  return {
    name: "seo",
    transformIndexHtml(html, ctx) {
      const file = ctx.path.split("/").pop() || "index.html";
      const extra = [
        headTags(site, file),
        structuredData(
          site,
          file,
          content<Profile>("profile.json"),
          content<Pricing>("pricing.json"),
          content<FaqItem[]>("faq.json"),
          industries(),
        ),
      ]
        .filter(Boolean)
        .join("\n    ");
      return html.replace("  </head>", `    ${extra}\n  </head>`);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const make = files[req.url as keyof typeof files];
        if (!make) return next();
        res.setHeader("Content-Type", req.url === "/sitemap.xml" ? "application/xml" : "text/plain");
        res.end(make());
      });
    },
    generateBundle() {
      for (const [fileName, make] of Object.entries(files)) this.emitFile({ type: "asset", fileName, source: make() });
    },
  };
}

const input = {
  main: web("index.html"),
  work: web("work.html"),
  demos: web("demos.html"),
  demoCafe: web("demo-cafe.html"),
  demoSalon: web("demo-salon.html"),
  demoTrades: web("demo-trades.html"),
  demoCare: web("demo-care.html"),
  demoBarber: web("demo-barber.html"),
  demoRestaurant: web("demo-restaurant.html"),
  services: web("services.html"),
  about: web("about.html"),
  contact: web("contact.html"),
  privacy: web("privacy.html"),
  notFound: web("404.html"),
  inbox: web("inbox.html"),
  flyer: web("flyer.html"),
  check: web("check.html"),
  barbers: web("websites-for-barbers.html"),
  salons: web("websites-for-salons.html"),
  takeaways: web("websites-for-takeaways.html"),
  tradies: web("websites-for-tradies.html"),
};

export default defineConfig({
  root: "web",
  plugins: [partials(), preloadFont(), seo(Object.values(input).map((path) => path.split(/[\\/]/).pop()!))],
  // Relative base so the same build works at "/" (home server) and "/my-website/" (GitHub Pages).
  base: "./",
  publicDir: "public",
  build: {
    outDir: "../dist/web",
    emptyOutDir: true,
    target: "es2022",
    modulePreload: { polyfill: false },
    rollupOptions: {
      input,
    },
  },
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
});
