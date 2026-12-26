/**
 * Uttam's private inbox: website enquiries and visit counts, read from his own server.
 * It asks for the secret key (ADMIN_TOKEN in .env), keeps it in this browser tab only (sessionStorage)
 * and sends it with each request. Without the key the server shows nothing.
 */
import "./styles.css";
import { ApiError } from "./api";
import { filterMessages, messageHtml, messagesCsv, visitsChart, type InboxMessage, type Visits } from "./inbox-view";
import { $ } from "./util";

function init(): void {
  const keyForm = $<HTMLFormElement>("#inbox-key");
  if (!keyForm) return;
  const box = $("#inbox")!;
  const status = $("#inbox-status")!;
  const search = $<HTMLInputElement>("#inbox-search")!;
  const openOnly = $<HTMLInputElement>("#inbox-open-only")!;
  const list = $("#messages")!;
  let items: InboxMessage[] = [];

  const stored = () => sessionStorage.getItem("inbox-key") ?? "";
  const call = async <T>(path: string, init: RequestInit = {}) => {
    const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${stored()}` };
    if (init.body) headers["content-type"] = "application/json";
    const res = await fetch(`/api${path}`, { ...init, headers, signal: AbortSignal.timeout(8000) });
    const body = (res.headers.get("content-type") ?? "").includes("application/json") ? await res.json() : {};
    if (!res.ok) throw new ApiError(res.status, body as Record<string, unknown>);
    return body as T;
  };

  const showList = () => {
    const shown = filterMessages(items, search.value, openOnly.checked);
    list.innerHTML = shown.length
      ? shown.map(messageHtml).join("")
      : `<li class="msg empty">${openOnly.checked && items.length ? "All caught up. Nothing waiting for a reply." : "No messages to show."}</li>`;
  };

  const load = async () => {
    status.textContent = "Opening…";
    try {
      const [messages, visits] = await Promise.all([
        call<{ total: number; open: number; items: InboxMessage[] }>("/admin/messages"),
        call<Visits>("/admin/visits?days=30"),
      ]);
      items = messages.items;
      $("#inbox-summary")!.textContent = `${messages.open} waiting for a reply · ${messages.total} messages in all · ${visits.total} visits in 30 days`;
      $("#visits")!.innerHTML = visitsChart(visits);
      showList();
      keyForm.hidden = true;
      box.hidden = false;
      status.textContent = "";
    } catch (err) {
      keyForm.hidden = false;
      box.hidden = true;
      if (err instanceof ApiError && err.status === 401) {
        sessionStorage.removeItem("inbox-key");
        status.textContent = "That key didn't work. Check ADMIN_TOKEN in the .env file on your laptop.";
      } else if (err instanceof ApiError && err.status === 404) {
        status.textContent = "The inbox is switched off. Set ADMIN_TOKEN in the .env file on your laptop, then restart the website.";
      } else {
        status.textContent = "Couldn't reach your server. The inbox only works on the live site, not the GitHub copy.";
      }
    }
  };

  keyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const key = (keyForm.elements.namedItem("key") as HTMLInputElement).value.trim();
    if (key.length < 24) {
      status.textContent = "The key is at least 24 characters long.";
      return;
    }
    sessionStorage.setItem("inbox-key", key);
    keyForm.reset();
    void load();
  });

  $("#inbox-refresh")!.addEventListener("click", () => void load());
  // Every message (not just the ones shown), as a file made in this browser. Nothing extra is sent anywhere.
  $("#inbox-csv")!.addEventListener("click", () => {
    if (!items.length) {
      status.textContent = "No messages to download yet.";
      return;
    }
    const url = URL.createObjectURL(new Blob([messagesCsv(items)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `website-enquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("#inbox-lock")!.addEventListener("click", () => {
    sessionStorage.removeItem("inbox-key");
    items = [];
    list.innerHTML = "";
    box.hidden = true;
    keyForm.hidden = false;
  });
  search.addEventListener("input", showList);
  openOnly.addEventListener("change", showList);

  list.addEventListener("click", async (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-done]");
    if (!button) return;
    button.disabled = true;
    try {
      const id = Number(button.dataset.done);
      const done = button.dataset.to === "1";
      await call(`/admin/messages/${id}/done`, { method: "PUT", body: JSON.stringify({ done }) });
      items = items.map((m) => (m.id === id ? { ...m, doneAt: done ? new Date().toISOString() : null } : m));
      showList();
    } catch {
      button.disabled = false;
      status.textContent = "Couldn't save that. Try Refresh.";
    }
  });

  if (stored()) void load();
}

init();
