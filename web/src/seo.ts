import { plain, type FaqItem } from "./faq";
import { startingPrice } from "./prices";

/** Search-engine basics, added to every page at build time (see vite.config.ts).
 *  The site's address lives in content/site.json (or the SITE_URL setting), so moving to a
 *  new web address later means changing it in one place and rebuilding. */

export interface Site {
  /** The site's public address, with no slash at the end. */
  url: string;
  name: string;
  /** Language and country, like "en_AU". */
  locale: string;
  /** The picture shown when a page is shared, as a path from the site root. */
  shareImage: string;
}

export interface Profile {
  name: string;
  role: string;
  location: string;
  links?: Record<string, string>;
}

export interface Pricing {
  packages: { id?: string; name: string; price: string; for: string }[];
}

/** The parts of a kind-of-business page (content/industries.json) that search engines get. */
export interface IndustryMeta {
  file: string;
  name: string;
  description: string;
  package: string;
  faq: FaqItem[];
}

/** Demo pages show made-up businesses, so search engines are asked not to list them.
 *  The 404 page isn't a real page either, and the inbox and flyer are only for Uttam.
 *  Links on them are still followed. */
export const isHidden = (file: string) => file.startsWith("demo-") || ["404.html", "inbox.html", "flyer.html"].includes(file);

/** The path a page is served at: "/" for the home page, "/about.html" for the rest. */
export const pagePath = (file: string) => (file === "index.html" ? "/" : `/${file}`);

export const pageUrl = (site: Site, file: string) => `${site.url.replace(/\/+$/, "")}${pagePath(file)}`;

const attr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** JSON inside a <script> tag: "<" is escaped so no text can close the tag early. */
const jsonScript = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;

export { startingPrice };

/** The common questions as structured data, so search engines can match a question to its answer. */
function faqPage(site: Site, items: FaqItem[], file = "services.html") {
  return {
    "@type": "FAQPage",
    "@id": `${pageUrl(site, file)}#faq`,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: plain(item.a) },
    })),
  };
}

/** A <link rel="preload"> for the heading font, so headings show in the right font straight away.
 *  `files` are the names Vite gave the built files; nothing is added if the font isn't among them. */
export function fontPreload(files: string[]): string {
  const font = files.find((f) => /(^|\/)bricolage-grotesque[-.][\w-]*\.woff2$/.test(f));
  return font ? `<link rel="preload" href="./${attr(font)}" as="font" type="font/woff2" crossorigin />` : "";
}

const areaServed = {
  "@type": "City",
  name: "Adelaide",
  containedInPlace: { "@type": "State", name: "South Australia" },
};

function person(site: Site, profile: Profile) {
  const sameAs = Object.values(profile.links ?? {}).filter((link) => /^https:\/\//.test(link));
  return {
    "@type": "Person",
    "@id": `${site.url}/#person`,
    name: profile.name,
    jobTitle: profile.role,
    url: pageUrl(site, "about.html"),
    image: `${site.url}/img/uttam.webp`,
    ...(sameAs.length ? { sameAs } : {}),
  };
}

/** Structured data (schema.org) that tells search engines who runs the site and what it offers.
 *  Only facts already on the site: no address, phone, reviews or ratings. */
export function structuredData(
  site: Site,
  file: string,
  profile: Profile,
  pricing: Pricing,
  faq: FaqItem[] = [],
  industries: IndustryMeta[] = [],
): string {
  const industry = industries.find((i) => i.file === file);
  if (industry) {
    const pkg = pricing.packages.find((p) => p.id === industry.package);
    const from = pkg ? startingPrice(pkg.price) : undefined;
    const service = {
      "@type": "Service",
      name: `Websites for ${industry.name.toLowerCase()} in Adelaide`,
      serviceType: "Website design and development",
      description: industry.description,
      url: pageUrl(site, file),
      provider: person(site, profile),
      areaServed,
      audience: { "@type": "BusinessAudience", audienceType: industry.name },
      ...(pkg && from !== undefined
        ? {
            offers: {
              "@type": "Offer",
              name: pkg.name,
              priceCurrency: "AUD",
              priceSpecification: { "@type": "PriceSpecification", minPrice: from, priceCurrency: "AUD" },
            },
          }
        : {}),
    };
    return jsonScript({
      "@context": "https://schema.org",
      "@graph": industry.faq.length ? [service, faqPage(site, industry.faq, file)] : [service],
    });
  }
  if (file === "index.html") {
    return jsonScript({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": `${site.url}/#website`, url: pageUrl(site, file), name: site.name, inLanguage: "en-AU" },
        person(site, profile),
        {
          "@type": "Service",
          "@id": `${site.url}/#service`,
          name: "Websites for small businesses",
          serviceType: "Website design and development",
          description: "Simple websites, online forms and booking tools for small businesses in Adelaide, South Australia.",
          url: pageUrl(site, "services.html"),
          provider: { "@id": `${site.url}/#person` },
          areaServed,
        },
      ],
    });
  }
  if (file === "services.html") {
    const offers = pricing.packages.flatMap((pkg) => {
      const from = startingPrice(pkg.price);
      if (from === undefined) return [];
      return [
        {
          "@type": "Offer",
          name: pkg.name,
          description: pkg.for,
          priceCurrency: "AUD",
          priceSpecification: { "@type": "PriceSpecification", minPrice: from, priceCurrency: "AUD" },
        },
      ];
    });
    const service = {
      "@type": "Service",
      name: "Small business websites in Adelaide",
      serviceType: "Website design and development",
      url: pageUrl(site, file),
      provider: person(site, profile),
      areaServed,
      ...(offers.length ? { hasOfferCatalog: { "@type": "OfferCatalog", name: "Website packages", itemListElement: offers } } : {}),
    };
    return jsonScript({
      "@context": "https://schema.org",
      "@graph": faq.length ? [service, faqPage(site, faq)] : [service],
    });
  }
  return "";
}

/** The tags added to a page's <head>: its main address, sharing details and, for demos, "don't list this". */
export function headTags(site: Site, file: string): string {
  const tags: string[] = [];
  if (isHidden(file)) tags.push(`<meta name="robots" content="noindex, follow" />`);
  if (file !== "404.html") {
    const url = attr(pageUrl(site, file));
    tags.push(
      `<link rel="canonical" href="${url}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${attr(site.url + site.shareImage)}" />`,
      `<meta property="og:site_name" content="${attr(site.name)}" />`,
      `<meta property="og:locale" content="${attr(site.locale)}" />`,
    );
  }
  return tags.join("\n    ");
}

/** The list of pages for search engines. Hidden pages (demos, 404) are left out. */
export function sitemapXml(site: Site, files: string[]): string {
  const urls = files
    .filter((file) => !isHidden(file))
    .sort((a, b) => (a === "index.html" ? -1 : b === "index.html" ? 1 : a.localeCompare(b)))
    .map((file) => `  <url><loc>${attr(pageUrl(site, file))}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

export function robotsTxt(site: Site): string {
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site.url}/sitemap.xml\n`;
}
