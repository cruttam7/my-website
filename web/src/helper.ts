/**
 * The "Ask a question" helper in the corner of every page.
 * Everything happens in the browser: this file makes no network requests and saves nothing.
 */
import pricingData from "../../content/pricing.json";
import profileData from "../../content/profile.json";
import { linkify } from "./faq";
import type { Reply, State } from "./helper-brain";
import type { Pricing, Profile } from "./types";
import { $, esc, html, raw } from "./util";

/** The helper's brain and the site's words load only when someone opens the helper, so pages stay light on phones. */
async function loadBrain() {
  const [brain, faq] = await Promise.all([import("./helper-brain"), import("../../content/faq.json")]);
  const pricing = pricingData as Pricing;
  const kb = brain.buildKnowledge(faq.default, pricing, profileData as Profile);
  return {
    welcome: { kind: "small", text: brain.WELCOME, follow: brain.STARTERS } satisfies Reply,
    respond: (q: string, state: State) => brain.respond(kb, pricing, q, state),
  };
}

export function initHelper(): void {
  // Demo pages have their own controls along the bottom, and the inbox and flyer are only for Uttam.
  if ($("#demo") || $("#helper") || document.body.hasAttribute("data-no-quickbar")) return;

  let brain: ReturnType<typeof loadBrain> | undefined;
  let state: State = {};

  document.body.insertAdjacentHTML(
    "beforeend",
    html`
      <button class="helper-open" id="helper-open" type="button" aria-expanded="false" aria-controls="helper">
        <span aria-hidden="true">?</span> Ask a question
      </button>
      <section class="helper" id="helper" role="dialog" aria-labelledby="helper-title" hidden>
        <header class="helper-head">
          <div>
            <h2 class="helper-title" id="helper-title">Site helper</h2>
            <p class="helper-tag">Automatic helper · not a person</p>
          </div>
          <button class="helper-close" id="helper-close" type="button" aria-label="Close the helper">×</button>
        </header>
        <div class="helper-log" id="helper-log" role="log" aria-live="polite"></div>
        <div class="helper-chips" id="helper-chips"></div>
        <form class="helper-form" id="helper-form">
          <label class="vh" for="helper-input">Your question</label>
          <input id="helper-input" name="q" autocomplete="off" maxlength="500" placeholder="Ask about prices, packages…" />
          <button class="helper-send" type="submit">Ask</button>
        </form>
        <p class="helper-note">Answers come only from this website. What you type stays in your browser and isn't sent or saved.
          ${raw(`<a href="privacy.html">Privacy</a>`)}</p>
      </section>`,
  );

  const open = $<HTMLButtonElement>("#helper-open")!;
  const panel = $("#helper")!;
  const log = $("#helper-log")!;
  const chips = $("#helper-chips")!;
  const form = $<HTMLFormElement>("#helper-form")!;
  const input = $<HTMLInputElement>("#helper-input")!;

  const scroll = () => (log.scrollTop = log.scrollHeight);

  const say = (reply: Reply) => {
    const source = reply.source
      ? html`<p class="helper-src">From: <a href="${reply.source.href}">${reply.source.label}</a></p>`
      : "";
    log.insertAdjacentHTML(
      "beforeend",
      `<div class="helper-msg bot" data-kind="${esc(reply.kind)}"><p>${linkify(reply.text)}</p>${source}</div>`,
    );
    setChips(reply.follow ?? []);
    scroll();
  };

  const setChips = (questions: string[]) => {
    chips.innerHTML = questions.map((q) => html`<button type="button" class="helper-chip">${q}</button>`).join("");
  };

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q) return;
    log.insertAdjacentHTML("beforeend", html`<div class="helper-msg you"><p>${q}</p></div>`);
    scroll();
    try {
      const turn = (await (brain ??= loadBrain())).respond(q, state);
      state = turn.state;
      say(turn.reply);
    } catch {
      brain = undefined; // try loading again next time
      say({ kind: "small", text: "Sorry, the helper couldn't load just now. Please try again, or use the [contact page](contact.html)." });
    }
  };

  const show = (visible: boolean) => {
    panel.hidden = !visible;
    open.setAttribute("aria-expanded", String(visible));
    if (visible) {
      input.focus();
      if (!log.childElementCount)
        void (brain ??= loadBrain()).then(
          (b) => log.childElementCount || say(b.welcome),
          () => (brain = undefined),
        );
    } else {
      open.focus();
    }
  };

  open.addEventListener("click", () => show(Boolean(panel.hidden)));
  $("#helper-close")!.addEventListener("click", () => show(false));
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") show(false);
  });
  chips.addEventListener("click", (e) => {
    const chip = (e.target as HTMLElement).closest<HTMLButtonElement>(".helper-chip");
    if (chip) {
      void ask(chip.textContent ?? "");
      input.focus();
    }
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = "";
    void ask(q);
  });
  // Following a link (like "Book a free chat") closes the helper so the page can be seen.
  log.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a")) {
      panel.hidden = true;
      open.setAttribute("aria-expanded", "false");
    }
  });
}
