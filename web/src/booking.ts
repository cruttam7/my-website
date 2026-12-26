import pricingData from "../../content/pricing.json";
import { ApiError, api } from "./api";
import { countLinks, formTimer, LINKS_MESSAGE, MAX_LINKS } from "./spam";
import type { Pricing } from "./types";
import { $, $$, html, raw } from "./util";

export const pricing = pricingData as Pricing;

type Field = "name" | "email" | "way" | "times" | "phone" | "notes";
const FIELDS: Field[] = ["name", "email", "way", "times", "phone", "notes"];

export function validateBooking(data: Record<string, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if ((data.name ?? "").trim().length < 2) errors.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email ?? "")) errors.email = "Please enter a valid email.";
  if (data.way !== "phone" && data.way !== "video") errors.way = "Please pick phone or video.";
  if ((data.times ?? "").trim().length < 2) errors.times = "Please tell me some days or times that suit you.";
  const phone = (data.phone ?? "").trim();
  if (data.way === "phone" && !phone) errors.phone = "Please add a phone number so I can call you.";
  else if (phone && !/^\+?[0-9 ()-]{8,20}$/.test(phone)) errors.phone = "Please enter a valid phone number.";
  if (countLinks(data.notes ?? "") > MAX_LINKS) errors.notes = LINKS_MESSAGE;
  return errors;
}

export function pricingHtml(p: Pricing): string {
  const cards = p.packages
    .map(
      (pkg) => html`
        <article class="price-card${pkg.featured ? " featured" : ""}">
          ${raw(pkg.featured ? `<p class="price-flag">Suits most businesses</p>` : "")}
          <h3>${pkg.name}</h3>
          <p class="price">${pkg.price}</p>
          <p class="price-for">${pkg.for}</p>
          <ul class="price-list">${raw(pkg.includes.map((i) => html`<li>${i}</li>`).join(""))}</ul>
          <a class="btn${pkg.featured ? " pop" : ""}" href="#book" data-package="${pkg.id}">Book a free chat</a>
        </article>`,
    )
    .join("");
  const extras = p.extras
    .map((x) => html`<div class="row"><h3 class="h3">${x.name}</h3><p><strong>${x.price}.</strong> ${x.body}</p></div>`)
    .join("");
  return html`<div class="price-grid">${raw(cards)}</div>
    <p class="price-note">${p.note}</p>
    <div class="rows extras">${raw(extras)}</div>`;
}

export function initBooking(): void {
  const list = $("#pricing-list");
  if (list) list.innerHTML = pricingHtml(pricing);

  const form = $<HTMLFormElement>("#book-form");
  if (!form) return;
  const select = $<HTMLSelectElement>("#bk-package")!;
  select.innerHTML =
    pricing.packages.map((p) => html`<option value="${p.id}">${p.name} (${p.price.toLowerCase()})</option>`).join("") +
    `<option value="unsure">Not sure yet</option>`;
  const wanted = new URLSearchParams(location.search).get("package");
  select.value = pricing.packages.some((p) => p.id === wanted) ? wanted! : "unsure";

  // A package button fills in the form below it.
  $$<HTMLAnchorElement>("[data-package]").forEach((a) =>
    a.addEventListener("click", () => {
      select.value = a.dataset.package!;
    }),
  );

  const phoneHint = $("#bk-phone-hint")!;
  const syncPhone = () => {
    const way = (form.elements.namedItem("way") as RadioNodeList).value;
    phoneHint.textContent = way === "phone" ? "Needed so I can call you." : "Optional.";
  };
  form.addEventListener("change", syncPhone);
  syncPhone();

  const status = $("#bk-status")!;
  const submit = $<HTMLButtonElement>("#bk-submit")!;
  const elapsed = formTimer();
  const showErrors = (errors: Partial<Record<string, string>>) => {
    for (const f of FIELDS) {
      const err = $(`#bk-${f}-err`);
      const msg = errors[f] ?? "";
      if (err) err.textContent = msg;
      const inputs = f === "way" ? $$<HTMLInputElement>('input[name="way"]', form) : [form.elements.namedItem(f) as HTMLInputElement];
      for (const input of inputs) {
        input?.setAttribute("aria-invalid", String(Boolean(msg)));
        if (msg) input?.setAttribute("aria-describedby", `bk-${f}-err`);
      }
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const errors = validateBooking(data);
    showErrors(errors);
    if (Object.keys(errors).length) {
      status.textContent = "";
      const first = Object.keys(errors)[0]!;
      (first === "way" ? $<HTMLInputElement>('input[name="way"]', form) : (form.elements.namedItem(first) as HTMLElement | null))?.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = "Sending…";
    status.dataset.state = "";
    status.textContent = "";
    try {
      await api.book({ ...data, elapsed: elapsed() });
      form.reset();
      syncPhone();
      status.dataset.state = "ok";
      status.textContent = "Thanks! Your request has been sent. I'll email you to set a time.";
    } catch (err) {
      status.dataset.state = "error";
      if (err instanceof ApiError && err.status === 400) {
        showErrors((err.body.fields as Record<string, string>) ?? {});
        status.textContent = "Please check the fields above.";
      } else if (err instanceof ApiError && err.status === 429) {
        status.textContent = "Too many requests in a short time. Please try again in a few minutes.";
      } else {
        status.textContent = "Sorry, the request couldn't be sent right now. Please try again later, or contact me on LinkedIn.";
      }
    } finally {
      submit.disabled = false;
      submit.textContent = "Book my free chat";
    }
  });
}
