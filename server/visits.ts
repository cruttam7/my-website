/**
 * A private visit counter. Each time someone opens a page, that page's count for the day goes up by one.
 * No cookies, no IP addresses and nothing about the visitor is kept, and nothing is sent to anyone else.
 * Search engines and other robots are skipped, as are Uttam's own pages (inbox, flyer) and the 404 page.
 * Only Uttam sees the counts, in the inbox page (GET /api/admin/visits).
 */

const PRIVATE_PAGES = new Set(["/inbox.html", "/flyer.html", "/404.html"]);

/** The page a request counts towards ("/" or "/about.html"), or undefined when it isn't a page visit. */
export function countedPage(url: string): string | undefined {
  const path = url.split(/[?#]/)[0] ?? "";
  if (path === "/" || path === "/index.html") return "/";
  if (/^\/[a-z0-9-]+\.html$/.test(path) && !PRIVATE_PAGES.has(path)) return path;
  return undefined;
}

const ROBOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|curl|wget|python|go-http|java\/|httpclient|axios|node-fetch|undici|headless|lighthouse|monitor|uptime|scan/i;

/** Robots and scripts, which aren't people visiting. A request with no browser name counts as one. */
export const isRobot = (userAgent: string | undefined) => !userAgent || ROBOT.test(userAgent);

/** Browsers sometimes load a page early in case it's clicked. That isn't a visit yet. */
export const isPrefetch = (headers: Record<string, string | string[] | undefined>) =>
  /prefetch|prerender/i.test(String(headers["sec-purpose"] ?? headers["purpose"] ?? headers["x-moz"] ?? ""));

/** The date in the site's own time zone, like "2026-12-26". */
export function dayIn(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The last `count` dates up to and including `today` ("YYYY-MM-DD"), oldest first. */
export function lastDays(today: string, count: number): string[] {
  const [y, m, d] = today.split("-").map(Number);
  const end = Date.UTC(y!, m! - 1, d!);
  return Array.from({ length: count }, (_, i) => new Date(end - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}
