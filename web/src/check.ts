/** The free website check page. The questions and scoring live in check-logic.ts; this file draws them. */
import { pricing } from "./booking";
import { checkResult, QUESTIONS, resultMessage, unanswered, type Answers, type Result } from "./check-logic";
import { $, html, raw } from "./util";

export function questionsHtml(): string {
  return QUESTIONS.map(
    (q, i) => html`
      <fieldset class="check-q" id="q-${q.id}">
        <legend><span class="check-num">${i + 1}</span> ${q.text}</legend>
        <label><input type="radio" name="${q.id}" value="yes" /> Yes</label>
        <label><input type="radio" name="${q.id}" value="no" /> No</label>
      </fieldset>`,
  ).join("");
}

export function resultHtml(r: Result): string {
  const pkg = r.packageId ? pricing.packages.find((p) => p.id === r.packageId) : undefined;
  const tips = r.tips.length
    ? html`<h3>What to fix first</h3><ol class="check-tips">${raw(r.tips.map((t) => html`<li>${t}</li>`).join(""))}</ol>`
    : "";
  const suggest = pkg
    ? html`<p class="check-pkg">The <strong>${pkg.name.toLowerCase()}</strong> (${pkg.price.toLowerCase()}) would cover most of this.</p>`
    : "";
  const book = pkg ? `services.html?package=${pkg.id}#book` : "services.html#book";
  return html`
    <p class="check-score"><strong>${r.score}</strong> out of ${r.total}</p>
    <h2>${r.band}</h2>
    <p class="lede">${r.summary}</p>
    ${raw(tips)}
    ${raw(suggest)}
    <div class="head-actions">
      <a class="btn pop" href="${book}">Book a free chat</a>
      <a class="btn" href="contact.html" id="check-send">Send me a message about this</a>
    </div>
    <p class="opt">Your answers stay on this device. Nothing is sent to me unless you send a message.</p>`;
}

export function initCheck(): void {
  const form = $<HTMLFormElement>("#check-form");
  if (!form) return;
  const list = $("#check-questions")!;
  const out = $("#check-result")!;
  const status = $("#check-status")!;
  list.innerHTML = questionsHtml();

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const answers: Answers = {};
    for (const q of QUESTIONS) {
      const v = data.get(q.id);
      answers[q.id] = v === "yes" ? true : v === "no" ? false : undefined;
    }
    const missing = unanswered(answers);
    if (missing.length) {
      status.textContent = `Please answer question ${QUESTIONS.indexOf(missing[0]!) + 1} first.`;
      $<HTMLInputElement>(`#q-${missing[0]!.id} input`)?.focus();
      return;
    }
    status.textContent = "";
    const result = checkResult(answers);
    out.innerHTML = resultHtml(result);
    out.hidden = false;
    out.focus();
    const pkg = pricing.packages.find((p) => p.id === result.packageId);
    $("#check-send")?.addEventListener("click", () => {
      try {
        sessionStorage.setItem("idea", resultMessage(result, pkg?.name));
      } catch {
        // Private browsing: the contact form just starts empty.
      }
    });
  });
}

