/** Puts prices from content/pricing.json into pages at build time (see vite.config.ts),
 *  so a price change in that file updates every page that mentions it. In the pages:
 *    <!--from-price-->       the lowest starting price, like "$690"
 *    <!--price:bookings-->   that package's price, like "From $2,490"
 *    <!--package:bookings--> that package's name, like "Site with bookings" */

export interface PricedPackage {
  id: string;
  name: string;
  price: string;
}

/** Turns "From $1,490" into 1490, or undefined when there's no number. */
export function startingPrice(price: string): number | undefined {
  const match = /\$\s?([\d,]+(?:\.\d+)?)/.exec(price);
  return match?.[1] ? Number(match[1].replace(/,/g, "")) : undefined;
}

/** The lowest starting price, written like "$690" or "$1,490". */
export function lowestPrice(packages: PricedPackage[]): string {
  const prices = packages.map((p) => startingPrice(p.price)).filter((n): n is number => n !== undefined);
  if (!prices.length) throw new Error("content/pricing.json has no starting prices");
  const n = Math.min(...prices);
  return `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Fills every price marker. A marker naming a package that doesn't exist stops the build. */
export function fillPrices(html: string, packages: PricedPackage[]): string {
  const find = (id: string) => {
    const pkg = packages.find((p) => p.id === id);
    if (!pkg) throw new Error(`No package "${id}" in content/pricing.json`);
    return pkg;
  };
  return html
    .replace(/<!--from-price-->/g, () => lowestPrice(packages))
    .replace(/<!--price:([a-z0-9-]+)-->/g, (_m, id: string) => esc(find(id).price))
    .replace(/<!--package:([a-z0-9-]+)-->/g, (_m, id: string) => esc(find(id).name));
}
