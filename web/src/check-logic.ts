/**
 * The free website check: yes or no questions about how customers find a business online.
 * Everything runs in the visitor's browser. Nothing is sent anywhere unless they choose to send it.
 * No page code here, so it can be tested on its own.
 */

export interface Question {
  id: string;
  text: string;
  /** Shown when the answer is "no". */
  tip: string;
  /** Questions that describe the business but don't count towards the score. */
  scored: boolean;
}

export const QUESTIONS: Question[] = [
  {
    id: "takes-bookings",
    text: "Do your customers book, order or ask you for quotes?",
    tip: "",
    scored: false,
  },
  {
    id: "own-site",
    text: "Does your business have its own website, not just a Facebook page or a booking app?",
    tip: "A site of your own is the one place online that you control. Facebook and booking apps are great, but they decide what customers see.",
    scored: true,
  },
  {
    id: "hours-fast",
    text: "Can someone find your opening hours and how to contact you within 10 seconds on a phone?",
    tip: "Put your hours, address and contact details at the top of the page. It's what most people are looking for.",
    scored: true,
  },
  {
    id: "tap-to-call",
    text: "Can customers call or message you with one tap on a phone?",
    tip: "Add a tap-to-call button. On a phone, typing a number out is the moment many people give up.",
    scored: true,
  },
  {
    id: "online-anytime",
    text: "Can customers book, order or ask for a quote online, at any time of day?",
    tip: "Let customers book or ask for a quote online, even at 10pm. Otherwise they may try the next business on the list.",
    scored: true,
  },
  {
    id: "prices",
    text: "Are your prices, or a price guide, online?",
    tip: "Show your prices or a guide. It saves you the same phone calls and helps customers decide.",
    scored: true,
  },
  {
    id: "google",
    text: "When you search Google for what you do and your suburb, does your business come up?",
    tip: "Set up a free Google Business Profile in your own name, and link it to your website.",
    scored: true,
  },
  {
    id: "up-to-date",
    text: "Are your hours, prices and photos online up to date?",
    tip: "Check your hours and prices everywhere they appear. Wrong hours online cost you trust.",
    scored: true,
  },
  {
    id: "own-photos",
    text: "Do you use your own photos of your work, shop or team?",
    tip: "Use your own photos, even phone photos. They show customers what they'll really get.",
    scored: true,
  },
];

export type Answers = Record<string, boolean | undefined>;

export interface Result {
  score: number;
  total: number;
  /** A short headline for the score. */
  band: string;
  /** What the score means, in one sentence. */
  summary: string;
  /** One tip for every "no", in question order. */
  tips: string[];
  /** The package from content/pricing.json that would fix most of the gaps, if any. */
  packageId?: "starter" | "business" | "bookings";
}

const scored = QUESTIONS.filter((q) => q.scored);

/** The questions not answered yet. */
export const unanswered = (answers: Answers) => QUESTIONS.filter((q) => answers[q.id] === undefined);

export function checkResult(answers: Answers): Result {
  const total = scored.length;
  const score = scored.filter((q) => answers[q.id] === true).length;
  const tips = scored.filter((q) => answers[q.id] === false).map((q) => q.tip);

  let band: string;
  let summary: string;
  if (score === total) {
    band = "In great shape";
    summary = "Customers can find you, see what you offer and get in touch easily. Keep it up to date.";
  } else if (score >= total - 2) {
    band = "A good start, with a few gaps";
    summary = "Most of the basics are there. The tips below are quick wins.";
  } else if (score >= Math.ceil(total / 2)) {
    band = "Some customers may be slipping away";
    summary = "People can find you, but a few gaps might send them to the next business on the list.";
  } else {
    band = "Customers may be missing you";
    summary = "Right now it's hard for new customers to find you and get in touch online. The good news is that it's very fixable.";
  }

  let packageId: Result["packageId"];
  const wantsBookings = answers["takes-bookings"] === true && answers["online-anytime"] === false;
  if (wantsBookings) packageId = "bookings";
  else if (answers["own-site"] === false) packageId = score <= 2 ? "starter" : "business";
  else if (score <= total - 3) packageId = "business";

  return { score, total, band, summary, tips, packageId };
}

/** A first message for the contact form, so the visitor doesn't have to explain it again. */
export function resultMessage(result: Result, packageName?: string): string {
  const base = `Hi Uttam, I did the free website check on your site and got ${result.score} out of ${result.total}.`;
  return packageName ? `${base} I'd like to talk about the ${packageName.toLowerCase()}.` : `${base} I'd like some help with my website.`;
}
