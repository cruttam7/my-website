import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import faqData from "../../content/faq.json";
import pricingData from "../../content/pricing.json";
import profileData from "../../content/profile.json";
import type { FaqItem } from "./faq";
import { buildKnowledge, respond, suggestPackage, words, type State } from "./helper-brain";
import type { Pricing, Profile } from "./types";

const pricing = pricingData as Pricing;
const faq = faqData as FaqItem[];
const kb = buildKnowledge(faq, pricing, profileData as Profile);
const ask = (q: string, state: State = {}) => respond(kb, pricing, q, state);
const pkg = (id: string) => pricing.packages.find((p) => p.id === id)!;

describe("site helper: answers from the site's own words", () => {
  it("gives every starting price for a general price question", () => {
    const { reply } = ask("How much is a website?");
    expect(reply.kind).toBe("answer");
    for (const p of pricing.packages) expect(reply.text).toContain(p.price.slice(1)); // "rom $690"
    expect(reply.text).toContain(pricing.note);
  });

  it("answers about one package when asked about it", () => {
    expect(ask("price for a site with bookings").reply.text).toContain(pkg("bookings").price.toLowerCase());
    expect(ask("what's in the one page site").reply.text).toContain(pkg("starter").includes[0]!.toLowerCase());
    expect(ask("my hairdresser site needs bookings, how much?").reply.text).toContain(pkg("bookings").name);
  });

  it.each([
    ["Does it work on my iPhone?", "Will it work on phones?"],
    ["who owns the site", "Who owns the website?"],
    ["is there a monthly fee", "Is there an ongoing cost?"],
    ["are the demos real", "Are the demos real businesses?"],
    ["can I see your previous work", "Can I see work you've done?"],
    ["where are you based", "Who will I be dealing with?"],
  ])("finds the right common question for %s", (q, faqQuestion) => {
    const { reply } = ask(q);
    expect(reply.kind).toBe("answer");
    expect(reply.text).toBe(faq.find((f) => f.q === faqQuestion)!.a);
    expect(reply.source?.href).toBe("services.html#faq");
  });

  it("covers privacy, contact, services and online shops", () => {
    expect(ask("is my data safe?").reply.source?.href).toBe("privacy.html");
    expect(ask("what's your phone number").reply.text).toContain("contact.html");
    expect(ask("What can you make?").reply.text).toContain("Business websites");
    expect(ask("do you do online shops with card payments").reply.text).toContain("don't cover an online shop");
  });

  it("says it doesn't know rather than guessing", () => {
    for (const q of ["what's the weather tomorrow", "who won the football", "xyzzy"]) {
      const { reply } = ask(q);
      expect(reply.kind, q).toBe("unknown");
      expect(reply.text).toContain("don't want to guess");
    }
  });

  it("never invents a build time, because the site doesn't give one", () => {
    for (const q of ["How long does it take to build?", "When will my site be ready?"]) {
      const { reply } = ask(q);
      expect(reply.kind, q).toBe("unknown");
      expect(reply.text).not.toMatch(/\d+\s*(day|week|month)/);
    }
  });

  it("says plainly that it's automatic and not a person", () => {
    for (const q of ["are you a bot?", "Am I talking to a real person?", "who are you"]) {
      expect(ask(q).reply.text, q).toContain("not a person");
    }
    expect(ask("hi").reply.text).toContain("not a person");
  });

  it("only links to this site's own pages", () => {
    const questions = ["How much is a website?", "Which package suits me?", "is my data safe?", "hi", "thanks", "random words"];
    for (const q of questions) {
      for (const [, href] of ask(q).reply.text.matchAll(/\]\(([^)]*)\)/g)) {
        expect(href, q).toMatch(/^[a-z-]+\.html(\?package=[a-z]+)?(#[a-z]+)?$/);
      }
    }
  });
});

describe("site helper: package finder", () => {
  it.each([
    ["I run a café and want people to order coffee ahead", "bookings"],
    ["We're a salon and want customers to book appointments online", "bookings"],
    ["plumber who wants customers to send quote requests", "bookings"],
    ["salon, I want a menu of services and photos", "business"],
    ["I'd like to be found on Google, with a few pages", "business"],
    ["I'm a sole trader cleaner, just need something simple", "starter"],
    ["just starting out, one page with my hours and contact details", "starter"],
  ])("suggests a package for: %s", (text, id) => {
    const s = suggestPackage(text);
    expect(s.id).toBe(id);
    expect(s.sure).toBe(true);
    expect(s.because.length).toBeGreaterThan(0);
  });

  it("falls back to the usual pick, and says so, when there's nothing to go on", () => {
    expect(suggestPackage("hello there")).toMatchObject({ id: "business", sure: false });
  });

  it("asks for a description, then suggests and links to the booking form", () => {
    const first = ask("Which package suits me?");
    expect(first.reply.kind).toBe("ask");
    expect(first.state.awaitingDescription).toBe(true);

    const second = ask("I have a bakery and want people to pre-order cakes", first.state);
    expect(second.reply.kind).toBe("suggest");
    expect(second.reply.packageId).toBe("bookings");
    expect(second.reply.text).toContain("services.html?package=bookings#book");
    expect(second.reply.text).toContain("only a suggestion");
    expect(second.reply.text).toContain(pkg("bookings").price.toLowerCase());
    expect(second.state).toEqual({});
  });

  it("answers a question asked instead of a description", () => {
    const first = ask("which package is right for me");
    const second = ask("Who owns the website?", first.state);
    expect(second.reply.kind).toBe("answer");
  });

  it("flags card payments, which no package covers", () => {
    const s = suggestPackage("I want an online store with card payments for my products");
    expect(s.mentionsShop).toBe(true);
    expect(ask("I want an online store with card payments, which package suits me?").reply.text).toContain(
      "don't cover an online shop",
    );
    expect(ask("I run a bakery and want online orders and card payments").reply.text).toContain("isn't in any package");
  });
});

describe("site helper: words", () => {
  it("folds similar words together and drops filler", () => {
    expect(words("How much does it cost?")).toEqual(["price", "price"]);
    expect(words("Bookings on my iPhone")).toEqual(["book", "phone"]);
  });
});

describe("site helper: privacy", () => {
  it("makes no network requests and saves nothing", () => {
    for (const file of ["helper.ts", "helper-brain.ts", "faq.ts"]) {
      const src = readFileSync(resolve(import.meta.dirname, file), "utf8");
      expect(src, file).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|localStorage|sessionStorage|from "\.\/api"/);
    }
  });
});
