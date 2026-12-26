import { ApiError, api } from "./api";
import { savedIdea } from "./preview";
import { countLinks, formTimer, LINKS_MESSAGE, MAX_LINKS } from "./spam";
import { $ } from "./util";

type Field = "name" | "email" | "message";

export function validate(data: Record<string, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if ((data.name ?? "").trim().length < 2) errors.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email ?? "")) errors.email = "Please enter a valid email.";
  if ((data.message ?? "").trim().length < 10) errors.message = "A little more detail, please (10+ characters).";
  else if (countLinks(data.message ?? "") > MAX_LINKS) errors.message = LINKS_MESSAGE;
  return errors;
}

export function initContact(): void {
  const form = $<HTMLFormElement>("#contact-form");
  if (!form) return;
  const status = $("#cf-status")!;
  const submit = $<HTMLButtonElement>("#cf-submit")!;
  const elapsed = formTimer();

  const message = $<HTMLTextAreaElement>("#cf-message");
  if (message && !message.value) message.value = savedIdea();

  const showErrors = (errors: Partial<Record<string, string>>) => {
    for (const f of ["name", "email", "message"] as Field[]) {
      const input = form.elements.namedItem(f) as HTMLInputElement | null;
      const err = $(`#cf-${f}-err`);
      const msg = errors[f] ?? "";
      if (err) err.textContent = msg;
      input?.setAttribute("aria-invalid", String(Boolean(msg)));
      if (msg) input?.setAttribute("aria-describedby", `cf-${f}-err`);
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    const errors = validate(data);
    showErrors(errors);
    if (Object.keys(errors).length) {
      status.textContent = "";
      (form.elements.namedItem(Object.keys(errors)[0]!) as HTMLElement | null)?.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = "Sending…";
    status.dataset.state = "";
    status.textContent = "";
    try {
      await api.contact({ ...data, elapsed: elapsed() });
      form.reset();
      try {
        sessionStorage.removeItem("idea"); // sent, so it shouldn't fill the form again
      } catch {
        // Private browsing: nothing was saved.
      }
      status.dataset.state = "ok";
      status.textContent = "Thanks! Your message has been sent. I'll reply by email.";
    } catch (err) {
      status.dataset.state = "error";
      if (err instanceof ApiError && err.status === 400) {
        showErrors((err.body.fields as Record<string, string>) ?? {});
        status.textContent = "Please check the fields above.";
      } else if (err instanceof ApiError && err.status === 429) {
        status.textContent = "Too many messages in a short time. Please try again in a few minutes.";
      } else {
        status.textContent = "Sorry, the message couldn't be sent right now. Please try again later, or contact me on LinkedIn.";
      }
    } finally {
      submit.disabled = false;
      submit.textContent = "Send message";
    }
  });
}
