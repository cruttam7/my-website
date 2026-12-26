import { esc } from "./util";

/** One common question. `a` may hold links written as [words](page.html#part). */
export interface FaqItem {
  q: string;
  a: string;
  /** Extra words people use for this question, so the site helper can find it. Not shown. */
  keywords?: string[];
}

/** Only links to this site's own pages: no "https:", "javascript:" or other schemes.
 *  A simple query like ?package=business is allowed, so a link can pick a package on the booking form. */
const SAFE_HREF = /^(?:[a-z0-9-]+\.html)?(?:\?[a-z0-9-]+=[a-z0-9-]+)?(?:#[a-z0-9-]+)?$/i;

/** Escapes the text, then turns [words](page.html) into links to this site's own pages. */
export function linkify(text: string): string {
  return esc(text).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, words: string, href: string) =>
    href && SAFE_HREF.test(href) ? `<a href="${href}">${words}</a>` : whole,
  );
}

/** Drops the link markup and keeps the words, for plain-text matching. */
export const plain = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

/** The questions list on the services page. Built into the page at build time so it works without JavaScript. */
export function faqHtml(items: FaqItem[]): string {
  return items
    .map((item) => `<details class="q"><summary>${esc(item.q)}</summary><p>${linkify(item.a)}</p></details>`)
    .join("\n          ");
}
