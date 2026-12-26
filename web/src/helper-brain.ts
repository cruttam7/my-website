/**
 * The site helper's "brain". It runs entirely in the visitor's browser: no AI service, no account,
 * no running cost, and nothing the visitor types leaves their device.
 *
 * It is a small search engine over the site's own words (content/faq.json, content/pricing.json and the
 * services in content/profile.json). It only ever answers with those words, or says it doesn't know.
 * It can't make anything up, because it has nothing to make things up from.
 */
import { plain, type FaqItem } from "./faq";
import type { Pricing, Profile } from "./types";

export interface Link {
  label: string;
  href: string;
}

export interface Entry {
  id: string;
  /** A short name for where the answer comes from, shown under the answer. */
  title: string;
  /** The answer. May hold [words](page.html) links. */
  answer: string;
  source: Link;
  keywords: string[];
}

export type ReplyKind = "answer" | "suggest" | "ask" | "unknown" | "small";

export interface Reply {
  kind: ReplyKind;
  /** May hold [words](page.html) links. */
  text: string;
  source?: Link;
  /** Short follow-up questions the visitor can tap. */
  follow?: string[];
  /** Set when the helper suggested a package. */
  packageId?: string;
}

export interface State {
  /** True after the helper asked the visitor to describe their business. */
  awaitingDescription?: boolean;
}

// ---------- Words ----------

const STOP = new Set(
  (
    "a an the and or but if of to in on at for with by from as is are was were be been being am do does did " +
    "i me my we our you your it its this that these those there here what which who whom when where why how " +
    "can could would should will shall may might must have has had not no yes so than too very just also " +
    "about into over any some all get got want wanna like please tell know let us im ive id dont cant " +
    "hi hello hey thanks thank take takes"
  ).split(" "),
);

/** Words that mean the same thing for our purposes, folded onto one word. */
const SAME: Record<string, string> = {
  cost: "price", costs: "price", pricing: "price", prices: "price", charge: "price", fee: "price", fees: "price",
  much: "price", expensive: "price", cheap: "price", afford: "price", affordable: "price", rate: "price", rates: "price",
  website: "site", websites: "site", webpage: "site", page: "site", pages: "site", sites: "site",
  mobile: "phone", iphone: "phone", android: "phone", smartphone: "phone", phones: "phone", tablet: "phone",
  booking: "book", bookings: "book", appointment: "book", appointments: "book", reservation: "book",
  reservations: "book", reserve: "book", schedule: "book",
  ordering: "order", orders: "order", takeaway: "order", pickup: "order",
  owns: "own", owner: "own", ownership: "own",
  domain: "hosting", host: "hosting",
  privacy: "private", data: "private", personal: "private", information: "private", info: "private",
  ecommerce: "shop", store: "shop", shops: "shop", stores: "shop", checkout: "shop",
  payment: "pay", payments: "pay", paying: "pay", card: "pay", cards: "pay", stripe: "pay", paypal: "pay",
  update: "change", updates: "change", changes: "change", edit: "change", edits: "change", maintenance: "change",
  maintain: "change",
  email: "contact", reach: "contact", touch: "contact", message: "contact",
  offer: "service", offers: "service", services: "service", provide: "service", make: "service", build: "service",
};

function stem(word: string): string {
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith("es") && !word.endsWith("ses")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
}

/** Lower-case words, without filler words, with similar words folded together. */
export function words(text: string): string[] {
  return plain(text)
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9$]+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => SAME[w] ?? SAME[stem(w)] ?? stem(w));
}

// ---------- What the helper knows ----------

const SERVICES_PAGE: Link = { label: "Services page", href: "services.html" };
const QUESTIONS: Link = { label: "Common questions", href: "services.html#faq" };
const PRICES: Link = { label: "Prices", href: "services.html#prices" };

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Builds everything the helper can answer from the site's own content files. */
export function buildKnowledge(faq: FaqItem[], pricing: Pricing, profile: Profile): Entry[] {
  const pkgLine = (p: Pricing["packages"][number]) => `${p.name}: ${lower(p.price)}`;
  const entries: Entry[] = [
    {
      id: "prices",
      title: "Prices",
      answer:
        `Starting prices: ${pricing.packages.map(pkgLine).join(", ")}. ` +
        `${pricing.extras.map((x) => `${x.name}: ${lower(x.price)}.`).join(" ")} ${pricing.note} [See what each includes](services.html#prices).`,
      source: PRICES,
      keywords: ["price", "package", "plan", "site", "quote", "budget", "pay"],
    },
    ...pricing.packages.map((p) => ({
      id: `package-${p.id}`,
      title: p.name,
      answer: `${p.name}, ${lower(p.price)}. ${p.for} It includes: ${p.includes.map(lower).join("; ")}. ${pricing.note} [Book a free chat about it](services.html?package=${p.id}#book).`,
      source: PRICES,
      keywords: [...words(p.name), ...(PACKAGE_WORDS[p.id] ?? []).flatMap(words)],
    })),
    ...pricing.extras.map((x, i) => ({
      id: `extra-${i}`,
      title: x.name,
      answer: `${x.name}: ${lower(x.price)}. ${x.body}`,
      source: PRICES,
      keywords: [...words(x.name), ...words(x.body)],
    })),
    {
      id: "services",
      title: "What I can make for you",
      answer: `${profile.services.map((s) => `${s.title}: ${lower(s.body)}`).join(" ")} [See the services](services.html).`,
      source: SERVICES_PAGE,
      keywords: ["service", "help", "kind", "type", "form", "tool", "automation", "care"],
    },
    {
      id: "process",
      title: "How it works",
      answer:
        "1. We talk: a short, free chat about your business. 2. I show you a plan and a draft you can click through, before any big work starts. 3. I build it and test it on phones and computers. 4. It goes live, and I help with small changes as you grow.",
      source: { label: "How it works", href: "services.html" },
      keywords: ["process", "step", "start", "begin", "work", "happen", "plan", "draft", "next"],
    },
    {
      id: "contact",
      title: "Contact",
      answer:
        "Send a message on the [contact page](contact.html), or [book a free chat](services.html#book) by phone or video. Replies usually come the same day.",
      source: { label: "Contact page", href: "contact.html" },
      keywords: ["contact", "number", "call", "speak", "talk", "hold"],
    },
    {
      id: "private",
      title: "Your details",
      answer:
        "What you send through the forms is kept on my own server at my home in Adelaide, and a copy is emailed to me. Only I see it. I never sell it, share it or add you to a mailing list. [How I handle your details](privacy.html).",
      source: { label: "Privacy page", href: "privacy.html" },
      keywords: ["private", "safe", "secure", "share", "sell", "keep", "store", "detail", "track", "cookie", "spam"],
    },
    {
      id: "shop",
      title: "Online shops",
      answer:
        "The prices on this site don't cover an online shop or taking card payments, so there's no set price for that here. Ask about it in a [free chat](services.html#book) and you'll get a straight answer on whether it can be done.",
      source: PRICES,
      keywords: ["shop", "pay", "sell", "product", "cart", "online"],
    },
    ...faq.map((item, i) => ({
      id: `faq-${i}`,
      title: item.q,
      answer: item.a,
      source: QUESTIONS,
      keywords: [...words(item.q), ...(item.keywords ?? []).flatMap(words)],
    })),
  ];
  return entries;
}

/** Extra words that point to each package, beyond its own description. */
const PACKAGE_WORDS: Record<string, string[]> = {
  starter: ["one", "single", "simple", "basic", "sole", "trader", "new", "small", "cheapest"],
  business: ["five", "multiple", "proper", "google", "seo", "cafe", "salon", "trade", "tradie", "plumber", "hairdresser", "restaurant", "most"],
  bookings: ["book", "order", "request", "form", "online"],
};

// ---------- Search ----------

export interface Hit {
  entry: Entry;
  score: number;
}

/** Scores every entry against the question. Words in an entry's title and keywords count more than words in its answer. */
export function search(kb: Entry[], question: string): Hit[] {
  const q = [...new Set(words(question))];
  if (!q.length) return [];
  const bags = kb.map((e) => {
    const strong = new Set([...words(e.title), ...e.keywords]);
    const weak = new Set(words(e.answer));
    return { e, strong, weak };
  });
  const df = (w: string) => bags.filter((b) => b.strong.has(w) || b.weak.has(w)).length;
  const idf = new Map(q.map((w) => [w, Math.log(1 + kb.length / Math.max(1, df(w)))]));
  return bags
    .map(({ e, strong, weak }) => {
      let score = 0;
      for (const w of q) score += (strong.has(w) ? 3 : weak.has(w) ? 1 : 0) * idf.get(w)!;
      return { entry: e, score };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score);
}

/** Below this, the best match is too weak to trust, and the helper says it doesn't know. */
export const MIN_SCORE = 3;

// ---------- Package finder ----------

export interface Suggestion {
  id: string;
  /** What the visitor said that led to this pick, in plain words. */
  because: string[];
  /** False when the visitor gave nothing to go on, so this is only the usual pick. */
  sure: boolean;
  /** True when they mentioned card payments or an online shop, which no package lists. */
  mentionsShop: boolean;
}

const SIGNS: Record<string, [RegExp, string][]> = {
  bookings: [
    [/\b(book|booking|bookings|appointment|appointments|reservation|reservations|reserve)\b/, "bookings or appointments"],
    [/\b(order|orders|ordering|takeaway|take-away|pre-order|pickup|click and collect)\b/, "taking orders"],
    [/\b(requests?|quote requests?|job requests?|enquiry form|request form)\b/, "requests from customers"],
    [/\b(classes|class times|sessions|timetable)\b/, "classes or sessions"],
  ],
  business: [
    [/\b(menu|services list|price list|prices)\b/, "a menu or price list"],
    [/\b(gallery|photos|pictures|portfolio)\b/, "photos"],
    [/\b(about us|our team|team|staff)\b/, "an about or team page"],
    [/\b(google|seo|found on google|search)\b/, "being found on Google"],
    [/\b(\d+|several|few|multiple|some) pages\b/, "several pages"],
    [/\b(cafe|café|restaurant|salon|barber|plumb\w*|electrician|builder|trades?|tradie|clinic|gym|bakery)\b/, "your kind of business"],
  ],
  starter: [
    [/\b(one page|one-page|single page|landing page)\b/, "one page"],
    [/\b(simple|basic|nothing fancy|just need|small)\b/, "something simple"],
    [/\b(sole trader|freelanc\w*|just me|starting out|new business|just started|start-up|startup)\b/, "a new or one-person business"],
    [/\b(cheap|cheapest|budget|low cost|not much money)\b/, "keeping the cost down"],
    [/\b(be found|found online|online presence|hours and contact|contact details)\b/, "being found online"],
  ],
};

const SHOP = /\b(online shop|online store|e-?commerce|sell products|card payments?|take payments|payments online|shopify|checkout)\b/;

/** Suggests a package from the visitor's own description of their business. */
export function suggestPackage(description: string): Suggestion {
  const text = description.toLowerCase();
  const found = (id: string) => (SIGNS[id] ?? []).filter(([re]) => re.test(text)).map(([, why]) => why);
  const bookings = found("bookings");
  const business = found("business");
  const starter = found("starter");
  const mentionsShop = SHOP.test(text);
  if (bookings.length) return { id: "bookings", because: bookings, sure: true, mentionsShop };
  if (starter.length && starter.length >= business.length)
    return { id: "starter", because: starter, sure: true, mentionsShop };
  if (business.length) return { id: "business", because: business, sure: true, mentionsShop };
  return { id: "business", because: [], sure: false, mentionsShop };
}

const listWords = (items: string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;

function suggestionReply(s: Suggestion, pricing: Pricing): Reply {
  const pkg = pricing.packages.find((p) => p.id === s.id) ?? pricing.packages[0]!;
  const why = s.sure
    ? `The ${pkg.name} (${lower(pkg.price)}) looks like the best fit, because you mentioned ${listWords(s.because)}.`
    : `I couldn't tell much from that, so here's the usual pick: the ${pkg.name} (${lower(pkg.price)}), which suits most businesses.`;
  const shop = s.mentionsShop
    ? " Taking card payments or running an online shop isn't in any package, so ask about that in the chat."
    : "";
  return {
    kind: "suggest",
    text:
      `${why} ${pkg.for}${shop} This is only a suggestion from what you typed. Uttam confirms the right package and exact price in writing before any work starts. ` +
      `[Book a free chat about the ${pkg.name}](services.html?package=${pkg.id}#book).`,
    source: PRICES,
    packageId: pkg.id,
    follow: [`What's in the ${pkg.name}?`, "How much does it cost?"],
  };
}

// ---------- Talking ----------

export const ABOUT_ME =
  "I'm an automatic helper, not a person and not a chatbot like ChatGPT. I find answers in what Uttam wrote on this website and show you his words. If it isn't on the site, I'll say so rather than guess. What you type here stays in your browser: it isn't sent to anyone or saved.";

export const WELCOME =
  "Hi! I'm this site's automatic helper, not a person. Ask about prices, packages or how it works, and I'll answer from what Uttam wrote on this site.";

export const STARTERS = ["How much does it cost?", "Which package suits me?", "What happens on the free chat?", "Who owns the website?"];

const NO_TIMES =
  "This website doesn't say how long a build takes, and I don't want to guess. Uttam can tell you for your project in a [free chat](services.html#book) or by [message](contact.html).";

const UNKNOWN =
  "I can't find that on this website, and I don't want to guess. Uttam can answer it himself: [send a message](contact.html) or [book a free chat](services.html#book).";

const ASK_DESCRIPTION =
  "Tell me a little about your business and what you'd like customers to do on the site. For example: \"I run a café and want people to order coffee ahead.\"";

const FINDER = /\b(want|need|looking for|after|get|build me) (a |an |new |my )?(web ?)?site\b|\b(which|what|best|right) (package|plan|option|one)\b|\b(suit|suits|recommend|should i (get|choose|pick)|right for me|do i need|package for me|help me (choose|pick))\b/;
const GREETING = /^(hi|hello|hey|hiya|g'?day|good (morning|afternoon|evening))\b[\s!.,]*$/;
const THANKS = /^(thanks|thank you|thx|cheers|ta|great|ok(ay)?|cool|perfect)\b[\s\w!.,]{0,20}$/;
const DURATION = /\b(how long|how many (days|weeks|months)|how soon|when (can|will|would) (it|my site|the site) be (ready|done|live|finished)|turnaround|timeframe|time frame)\b/;
/** A statement about the visitor's own business, rather than a question. */
const DESCRIBES = /\b(i|we|my|our|i'm|im|we're)\b/;
const QUESTION = /\?\s*$|^(how|what|which|who|where|when|why|can|could|do|does|is|are|will|would|should)\b/;
const IDENTITY = /\b(are you (a )?(bot|robot|ai|human|real|person|chatgpt)|who are you|what are you|is this (a )?(bot|ai|real person|human)|talking to (a )?(bot|human|person|real))\b/;

/** One turn of the conversation. Pure: same input, same answer. */
export function respond(kb: Entry[], pricing: Pricing, input: string, state: State = {}): { reply: Reply; state: State } {
  const text = input.trim().slice(0, 500);
  const low = text.toLowerCase();
  if (!text) return { reply: { kind: "small", text: "Type a question, or tap one of the suggestions." }, state };

  if (state.awaitingDescription) {
    const s = suggestPackage(text);
    // A question instead of a description: answer it normally instead.
    if (s.sure || !QUESTION.test(low)) return { reply: suggestionReply(s, pricing), state: {} };
  }

  if (IDENTITY.test(low)) return { reply: { kind: "small", text: ABOUT_ME }, state: {} };
  if (GREETING.test(low)) return { reply: { kind: "small", text: WELCOME, follow: STARTERS }, state: {} };
  if (THANKS.test(low))
    return { reply: { kind: "small", text: "You're welcome. Anything else? You can also [book a free chat](services.html#book) with Uttam." }, state: {} };

  if (DURATION.test(low)) return { reply: { kind: "unknown", text: NO_TIMES, follow: ["What happens on the free chat?"] }, state: {} };

  // Someone describing their business ("I run a café and want online orders") gets a package suggestion.
  if (DESCRIBES.test(low) && !QUESTION.test(low)) {
    const s = suggestPackage(text);
    if (s.sure) return { reply: suggestionReply(s, pricing), state: {} };
  }

  if (FINDER.test(low)) {
    const s = suggestPackage(text);
    if (s.sure) return { reply: suggestionReply(s, pricing), state: {} };
    const shop = kb.find((e) => e.id === "shop");
    if (s.mentionsShop && shop)
      return { reply: { kind: "answer", text: shop.answer, source: shop.source, follow: followUps(shop) }, state: {} };
    return { reply: { kind: "ask", text: ASK_DESCRIPTION }, state: { awaitingDescription: true } };
  }

  const [best] = search(kb, text);
  if (!best || best.score < MIN_SCORE) {
    return { reply: { kind: "unknown", text: UNKNOWN, follow: ["What can you make?", "How much does it cost?"] }, state: {} };
  }
  let entry = best.entry;
  // "Salon site with bookings, how much?": the package that fits what they described beats a loose word match.
  if (entry.id.startsWith("package-")) {
    const s = suggestPackage(text);
    if (s.sure) entry = kb.find((e) => e.id === `package-${s.id}`) ?? entry;
  }
  return {
    reply: { kind: "answer", text: entry.answer, source: entry.source, follow: followUps(entry) },
    state: {},
  };
}

function followUps(entry: Entry): string[] {
  if (entry.id === "prices" || entry.id.startsWith("package-")) return ["Which package suits me?", "Is there an ongoing cost?"];
  if (entry.id === "shop") return ["What happens on the free chat?"];
  return ["Which package suits me?", "What happens on the free chat?"].filter((q) => q !== entry.title);
}
