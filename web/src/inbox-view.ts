/** What the private inbox shows: messages, the search, reply links and the visits chart. No network or page code here. */
import { esc, html, raw } from "./util";

export interface InboxMessage {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
  doneAt?: string | null;
}

export interface Visits {
  total: number;
  days: { day: string; views: number }[];
  pages: { page: string; views: number }[];
}

const TOPICS: Record<string, string> = {
  website: "A website",
  automation: "A form or tool",
  job: "Job opportunity",
  chat: "Free chat booking",
  other: "Something else",
};

export const topicLabel = (topic: string) => TOPICS[topic] ?? topic;

/** Messages that match the search words (all of them), newest first as the server sends them. */
export function filterMessages(items: InboxMessage[], query: string, openOnly: boolean): InboxMessage[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((m) => {
    if (openOnly && m.doneAt) return false;
    const text = `${m.name} ${m.email} ${m.message} ${topicLabel(m.topic)}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}

/** A "Reply by email" link that opens the visitor's address with a subject filled in. */
export function replyLink(m: InboxMessage): string | undefined {
  if (!/^[^\s@<>"?&]+@[^\s@<>"?&]+\.[^\s@<>"?&]+$/.test(m.email)) return undefined;
  const subject = m.topic === "chat" ? "Your free chat about a website" : "Your message on my website";
  return `mailto:${m.email}?subject=${encodeURIComponent(subject)}`;
}

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-AU", { timeZone: "Australia/Adelaide", dateStyle: "medium", timeStyle: "short" });

/** A simple bar chart of visits per day, drawn as SVG (no outside chart code). */
export function visitsChart(v: Visits): string {
  const max = Math.max(1, ...v.days.map((d) => d.views));
  const w = 10;
  const h = 80;
  const bars = v.days
    .map((d, i) => {
      const bh = Math.round((d.views / max) * (h - 4));
      return `<rect x="${i * w + 1}" y="${h - bh}" width="${w - 2}" height="${bh}" rx="2"><title>${esc(d.day)}: ${d.views}</title></rect>`;
    })
    .join("");
  const label = `${v.total} visits in the last ${v.days.length} days`;
  const pages = v.pages.length
    ? html`<ol class="visit-pages">${raw(v.pages.slice(0, 8).map((p) => html`<li><span>${p.page === "/" ? "Home" : p.page.replace(/^\/|\.html$/g, "")}</span> <strong>${p.views}</strong></li>`).join(""))}</ol>`
    : `<p class="opt">No visits counted yet.</p>`;
  return `<svg class="visit-chart" viewBox="0 0 ${v.days.length * w} ${h}" role="img" aria-label="${esc(label)}">${bars}</svg>
    <p class="opt">${esc(label)}. Each day starts at midnight Adelaide time. Robots and your own pages aren't counted.</p>${pages}`;
}

export function messageHtml(m: InboxMessage): string {
  const reply = replyLink(m);
  return html`<li class="msg${m.doneAt ? " done" : ""}">
    <div class="msg-head">
      <strong>${m.name}</strong>
      <span class="msg-topic">${topicLabel(m.topic)}</span>
      <time datetime="${m.createdAt}">${when(m.createdAt)}</time>
    </div>
    <p class="msg-email">${m.email}</p>
    <p class="msg-body">${m.message}</p>
    <div class="msg-actions">
      ${raw(reply ? html`<a class="btn pop" href="${reply}">Reply by email</a>` : "")}
      <button type="button" class="btn" data-done="${m.id}" data-to="${m.doneAt ? "0" : "1"}">${m.doneAt ? "Mark as not replied" : "Mark as replied"}</button>
    </div>
  </li>`;
}

/** One spreadsheet cell. Cells starting with = + - @ get a ' in front, so a spreadsheet never runs them as a formula. */
export function csvCell(value: unknown): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The messages as a CSV file that Excel, Numbers or Google Sheets can open. */
export function messagesCsv(items: InboxMessage[]): string {
  const rows = [
    ["Date", "Name", "Email", "Topic", "Replied", "Message"],
    ...items.map((m) => [when(m.createdAt), m.name, m.email, topicLabel(m.topic), m.doneAt ? "Yes" : "No", m.message]),
  ];
  // The byte-order mark helps Excel read accents and other characters correctly.
  return "\uFEFF" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
