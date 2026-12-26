/**
 * Pages for one kind of business (barbers, salons, takeaways, tradies), built from content/industries.json
 * at build time (see vite.config.ts). A page holds <!--industry:barbers--> and gets the whole page body;
 * <!--industries--> becomes a row of cards linking to every one of them.
 * Prices stay as <!--price:id--> markers here and are filled from content/pricing.json afterwards.
 */
import { linkify, type FaqItem } from "./faq";
import { esc } from "./util";

export interface Industry {
  id: string;
  /** The page, like "websites-for-barbers.html". */
  file: string;
  /** The colours and artwork to use (a kind the home page preview knows). */
  trade: string;
  /** Plural name, like "Barbers". */
  name: string;
  /** One person, for "Know a barber who needs a website?". */
  who: string;
  title: string;
  description: string;
  headline: string;
  lede: string;
  /** The headline on this trade's printable flyer. */
  flyer: string;
  pains: { q: string; fix: string }[];
  features: string[];
  keepApp: string;
  demo: { href: string; art: string; title: string; body: string };
  /** The package id from content/pricing.json that suits most of these businesses. */
  package: string;
  faq: FaqItem[];
}

const SAFE_PAGE = /^[a-z0-9-]+\.html$/;

/** Stops the build on a mistake in content/industries.json, so a broken page never goes live. */
export function checkIndustries(items: Industry[], packageIds: string[]): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (!/^[a-z0-9-]+$/.test(item.id)) throw new Error(`Bad industry id "${item.id}"`);
    if (seen.has(item.id)) throw new Error(`Industry "${item.id}" is listed twice`);
    seen.add(item.id);
    if (!SAFE_PAGE.test(item.file) || !SAFE_PAGE.test(item.demo.href)) throw new Error(`Bad page name in industry "${item.id}"`);
    if (!packageIds.includes(item.package)) throw new Error(`Industry "${item.id}" names a package that doesn't exist: "${item.package}"`);
    if (item.pains.length < 1 || item.features.length < 1 || item.faq.length < 1) throw new Error(`Industry "${item.id}" is missing pains, features or questions`);
  }
}

export const bookHref = (item: Industry) => `services.html?package=${item.package}#book`;

/** Cards linking to each kind-of-business page. The artwork is drawn by the page script. */
export function industryCardsHtml(items: Industry[]): string {
  return `<div class="demo-cards trade-cards">${items
    .map(
      (item) => `
            <a class="demo-card" data-trade="${esc(item.trade)}" href="${esc(item.file)}">
              <svg viewBox="0 0 200 200" aria-hidden="true" data-art="${esc(item.trade)}"></svg>
              <h3>${esc(item.name)}</h3>
              <p>${esc(item.pains[0]!.fix)}</p>
              <span>See websites for ${esc(item.name.toLowerCase())}</span>
            </a>`,
    )
    .join("")}
          </div>`;
}

/** The body of one kind-of-business page. */
export function industryHtml(item: Industry): string {
  const book = esc(bookHref(item));
  const pains = item.pains
    .map((p) => `<div class="row"><h3 class="h3">${esc(p.q)}</h3><p>${esc(p.fix)}</p></div>`)
    .join("\n            ");
  const features = item.features.map((f) => `<li>${esc(f)}</li>`).join("");
  const faq = item.faq
    .map((f) => `<details class="q"><summary>${esc(f.q)}</summary><p>${linkify(f.a)}</p></details>`)
    .join("\n            ");
  return `<section class="page-head">
        <div class="wrap">
          <p class="kicker">Websites for ${esc(item.name.toLowerCase())} in Adelaide</p>
          <h1>${esc(item.headline)}</h1>
          <p class="lede">${esc(item.lede)}</p>
          <div class="head-actions">
            <a class="btn pop" href="${book}">Book a free chat</a>
            <a class="btn ghost" href="${esc(item.demo.href)}">Try the demo</a>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <h2>Sound familiar?</h2>
          <div class="rows">
            ${pains}
          </div>
        </div>
      </section>

      <section class="section tint">
        <div class="wrap fit-split">
          <div>
            <h2>What your site could have</h2>
            <ul class="ticks">${features}</ul>
            <p class="keep-app">${esc(item.keepApp)}</p>
          </div>
          <div class="fit-side">
            <article class="price-card featured">
              <p class="price-flag">Suits most ${esc(item.name.toLowerCase())}</p>
              <h3><!--package:${esc(item.package)}--></h3>
              <p class="price"><!--price:${esc(item.package)}--></p>
              <p class="price-for">I'll confirm your exact price in writing before any work starts.</p>
              <a class="btn" href="${book}">Book a free chat</a>
              <p class="more-small"><a href="services.html#prices">See all prices</a></p>
            </article>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="wrap">
          <h2>Try it before you talk to me</h2>
          <p class="section-sub">A working demo with a made-up business. Use it as the customer, then see what the owner sees.</p>
          <div class="demo-cards trade-demo">
            <a class="demo-card" data-trade="${esc(item.demo.art)}" href="${esc(item.demo.href)}">
              <svg viewBox="0 0 200 200" aria-hidden="true" data-art="${esc(item.demo.art)}"></svg>
              <h3>${esc(item.demo.title)}</h3>
              <p>${esc(item.demo.body)}</p>
              <span>Try it</span>
            </a>
            <a class="demo-card" data-trade="${esc(item.trade)}" href="check.html">
              <svg viewBox="0 0 200 200" aria-hidden="true" data-art="check"></svg>
              <h3>Free website check</h3>
              <p>A few quick yes or no questions about how customers find you online, with tips you can use straight away.</p>
              <span>Take the check</span>
            </a>
          </div>
        </div>
      </section>

      <section class="section tint" id="faq">
        <div class="wrap split">
          <h2>Questions ${esc(item.name.toLowerCase())} ask</h2>
          <div>
            ${faq}
          </div>
        </div>
      </section>

      <section class="section share-section">
        <div class="wrap share-line">
          <p>Know ${esc(item.who)} who needs a website? Send them this page.</p>
          <button type="button" class="btn" data-share="Websites for ${esc(item.name.toLowerCase())} in Adelaide" hidden>Share this page</button>
          <p class="share-status" role="status"></p>
        </div>
      </section>

      <section class="cta-band">
        <div class="wrap">
          <h2>Let's talk about your website.</h2>
          <p>A short, free chat by phone or video. No cost, and no pressure to go ahead.</p>
          <a class="btn pop" href="${book}">Book a free chat</a>
        </div>
      </section>`;
}

/** Fills <!--industry:id--> and <!--industries--> markers. An unknown id stops the build. */
export function fillIndustries(html: string, items: Industry[]): string {
  return html
    .replace(/<!--industries-->/g, () => industryCardsHtml(items))
    .replace(/<!--industry:([a-z0-9-]+)-->/g, (_m, id: string) => {
      const item = items.find((i) => i.id === id);
      if (!item) throw new Error(`No industry "${id}" in content/industries.json`);
      return industryHtml(item);
    });
}
