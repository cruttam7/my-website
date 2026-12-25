import { ApiError, api } from "./api";
import { $ } from "./util";

type Field = "name" | "email" | "message";

export function validate(data: Record<string, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if ((data.name ?? "").trim().length < 2) errors.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email ?? "")) errors.email = "Please enter a valid email.";
  if ((data.message ?? "").trim().length < 10) errors.message = "A little more detail, please (10+ characters).";
  return errors;
}

export function initContact(): void {
  const form = $<HTMLFormElement>("#contact-form");
  if (!form) return;
  const status = $("#cf-status")!;
  const submit = $<HTMLButtonElement>("#cf-submit")!;
  const message = $<HTMLTextAreaElement>("#cf-message")!;
  const count = $("#cf-count")!;
  const topic = $<HTMLSelectElement>("#cf-topic")!;

  message.addEventListener("input", () => {
    count.textContent = `${message.value.length} / 2000`;
  });

  // "Start a project" style buttons preset the topic.
  document.querySelectorAll<HTMLElement>("[data-topic]").forEach((el) =>
    el.addEventListener("click", () => {
      topic.value = el.dataset.topic ?? "other";
      setTimeout(() => $<HTMLInputElement>("#cf-name")?.focus({ preventScroll: true }), 500);
    }),
  );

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
      await api.contact(data);
      form.reset();
      count.textContent = "0 / 2000";
      status.dataset.state = "ok";
      status.textContent = "Thanks, your message arrived safely. I'll be in touch.";
    } catch (err) {
      status.dataset.state = "error";
      if (err instanceof ApiError && err.status === 400) {
        showErrors((err.body.fields as Record<string, string>) ?? {});
        status.textContent = "Some fields need attention.";
      } else if (err instanceof ApiError && err.status === 429) {
        status.textContent = "That's a lot of messages in a short time. Please try again in a few minutes.";
      } else {
        status.textContent = "The server can't be reached right now. Please try again later, or find me on LinkedIn.";
      }
    } finally {
      submit.disabled = false;
      submit.textContent = "Send message";
    }
  });

  const host = $("#curl-host");
  if (host && location.protocol.startsWith("http")) host.textContent = location.origin;
}
