/**
 * The printable flyer. Prices are filled in at build time from content/pricing.json; this file adds
 * the code to scan, which opens the site's main address (the same one search engines get, so it
 * follows content/site.json or SITE_URL when the site moves to its own domain).
 */
import "./styles.css";
import industriesData from "../../content/industries.json";
import type { Industry } from "./industry";
import { $ } from "./util";

const industries = industriesData as Industry[];

/** The trade a flyer is for, from "flyer.html?for=barbers". Unknown or missing means the general flyer. */
export function flyerFor(param: string | null | undefined, items: Industry[] = industries): Industry | undefined {
  return param ? items.find((i) => i.id === param) : undefined;
}

/** The site's home address, from the page's canonical link ("https://example.com.au/flyer.html" -> "https://example.com.au/"). */
export function homeAddress(canonical: string | null | undefined, fallback: string): string {
  const url = canonical || fallback;
  return url.replace(/[^/]*$/, "");
}

/** The squares of a QR code as one SVG path, plus its size. */
export async function qrPath(text: string): Promise<{ size: number; path: string }> {
  const { default: qrcode } = await import("qrcode-generator");
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let path = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return { size: n, path };
}

async function init() {
  const svg = $<SVGSVGElement>("#flyer-qr");
  if (!svg) return;
  const home = homeAddress($<HTMLLinkElement>('link[rel="canonical"]')?.href, location.href);
  // A flyer for one trade, like barbers, has its own headline, colours and code to that trade's page.
  const trade = flyerFor(new URLSearchParams(location.search).get("for"));
  let target = home;
  if (trade) {
    document.documentElement.dataset.trade = trade.trade;
    $("#flyer-kicker")!.textContent = `For ${trade.name.toLowerCase()} in Adelaide`;
    $("#flyer-title")!.textContent = trade.flyer;
    $("#flyer-lede")!.textContent = trade.lede;
    document.title = `Printable flyer for ${trade.name.toLowerCase()} · Uttam Dhakal`;
    target = home + trade.file;
    $(`[data-flyer="${trade.id}"]`)?.setAttribute("aria-current", "page");
  } else {
    $('[data-flyer="any"]')?.setAttribute("aria-current", "page");
  }
  const { size, path } = await qrPath(target);
  svg.setAttribute("viewBox", `-2 -2 ${size + 4} ${size + 4}`);
  svg.innerHTML = `<path d="${path}"/>`;
  $("#flyer-url")!.textContent = target.replace(/^https?:\/\//, "").replace(/\/$/, "");
  $("#flyer-print")?.addEventListener("click", () => window.print());
}

if (typeof document !== "undefined") void init();
