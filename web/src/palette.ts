import { toggleTheme } from "./theme";
import { $, esc } from "./util";

interface Item {
  label: string;
  hint: string;
  run: () => void;
}

const go = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

const ITEMS: Item[] = [
  { label: "Go to Work", hint: "section", run: go("work") },
  { label: "Go to Services", hint: "section", run: go("services") },
  { label: "Go to Stack", hint: "section", run: go("stack") },
  { label: "Go to Journey", hint: "section", run: go("journey") },
  { label: "Go to Build log", hint: "section", run: go("log") },
  { label: "Go to System status", hint: "section", run: go("status") },
  { label: "Start a project", hint: "contact", run: () => {
      const t = document.getElementById("cf-topic") as HTMLSelectElement | null;
      if (t) t.value = "website";
      go("contact")();
    } },
  { label: "Open the terminal", hint: "fun", run: () => {
      go("top")();
      setTimeout(() => $<HTMLInputElement>("#term-input")?.focus({ preventScroll: true }), 400);
    } },
  { label: "Toggle theme", hint: "action", run: () => toggleTheme() },
  { label: "View source on GitHub", hint: "link", run: () => window.open("https://github.com/cruttam7/my-website", "_blank", "noopener") },
  { label: "Copy link to this page", hint: "action", run: () => void navigator.clipboard?.writeText(location.href.split("#")[0]!) },
];

export function initPalette(): void {
  const dialog = $<HTMLDialogElement>("#palette");
  const input = $<HTMLInputElement>("#palette-input");
  const list = $("#palette-list");
  if (!dialog || !input || !list) return;
  let filtered = ITEMS;
  let active = 0;

  const render = () => {
    list.innerHTML = filtered
      .map(
        (it, i) =>
          `<li role="option" id="pi-${i}" aria-selected="${i === active}" data-i="${i}"><span>${esc(it.label)}</span><span class="mono hint">${esc(it.hint)}</span></li>`,
      )
      .join("") || `<li class="empty">No matches</li>`;
    input.setAttribute("aria-activedescendant", filtered.length ? `pi-${active}` : "");
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  };

  const open = () => {
    input.value = "";
    filtered = ITEMS;
    active = 0;
    render();
    dialog.showModal();
    input.focus();
  };
  const runActive = () => {
    const item = filtered[active];
    if (!item) return;
    dialog.close();
    item.run();
  };

  input.addEventListener("input", () => {
    const q = input.value.toLowerCase().trim();
    filtered = ITEMS.filter((it) => `${it.label} ${it.hint}`.toLowerCase().includes(q));
    active = 0;
    render();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") active = Math.min(active + 1, filtered.length - 1);
    else if (e.key === "ArrowUp") active = Math.max(active - 1, 0);
    else if (e.key === "Enter") {
      e.preventDefault();
      runActive();
      return;
    } else return;
    e.preventDefault();
    render();
  });
  list.addEventListener("click", (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>("li[data-i]");
    if (!li) return;
    active = Number(li.dataset.i);
    runActive();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });

  $("#open-palette")?.addEventListener("click", open);
  document.addEventListener("keydown", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const typing = target?.closest("input, textarea, select, [contenteditable]");
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
      e.preventDefault();
      if (dialog.open) dialog.close();
      else open();
    }
  });
}
