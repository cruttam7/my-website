/**
 * The quick-contact bar along the bottom of the screen on phones: "Book a free chat" and "Send a message",
 * always one tap away. CSS shows it on small screens only. It stays off demo pages (they have their own
 * bottom bar), the contact page (the form is already there) and pages for Uttam alone (inbox, flyer).
 */
import { $ } from "./util";

export const QUICKBAR_HTML = `<nav class="quickbar" id="quickbar" aria-label="Quick contact">
  <a class="btn pop" href="services.html#book">Book a free chat</a>
  <a class="btn" href="contact.html">Send a message</a>
</nav>`;

/** True when the page should get the bar. */
export function wantsQuickBar(doc: Document = document): boolean {
  return !$("#demo", doc) && !$("#contact-form", doc) && !$("#quickbar", doc) && !doc.body.hasAttribute("data-no-quickbar");
}

export function initQuickBar(): void {
  if (!wantsQuickBar()) return;
  document.body.insertAdjacentHTML("beforeend", QUICKBAR_HTML);
  document.body.classList.add("has-quickbar");
}
