import { defineConfig, type Plugin } from "vite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { faqHtml, type FaqItem } from "./web/src/faq";

const web = (file: string) => resolve(import.meta.dirname, "web", file);

/** Puts the shared header and footer into every page, marks the current page in the menu,
 *  and builds the common questions from content/faq.json (the site helper answers from the same file). */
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
        return html
          .replace("    <!--header-->", header)
          .replace("    <!--footer-->", readFileSync(web("partials/footer.html"), "utf8"))
          .replace("<!--faq-->", () => faqHtml(JSON.parse(readFileSync(resolve(import.meta.dirname, "content", "faq.json"), "utf8")) as FaqItem[]));
      },
    },
  };
}

export default defineConfig({
  root: "web",
  plugins: [partials()],
  // Relative base so the same build works at "/" (home server) and "/my-website/" (GitHub Pages).
  base: "./",
  publicDir: "public",
  build: {
    outDir: "../dist/web",
    emptyOutDir: true,
    target: "es2022",
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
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
      },
    },
  },
  server: {
    port: 5173,
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
});
