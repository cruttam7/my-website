import { api } from "./api";
import type { PostMeta, Profile, Project } from "./types";
import { $, formatDate, html, raw } from "./util";

const STATUS_LABEL: Record<Project["status"], string> = {
  live: "Live",
  running: "Running",
  paused: "Paused",
  building: "Building",
};

const ARROW = raw(
  '<svg viewBox="0 0 24 24" aria-hidden="true" class="arrow"><path d="M7 17 17 7M8 7h9v9"/></svg>',
);

function projectCard(p: Project, i: number): string {
  return html`
    <article class="card project reveal" id="project-${p.slug}" data-tags="${p.tags.join("|").toLowerCase()}" data-index="${i}">
      <div class="card-top mono">
        <span class="badge badge-${p.status}"><i aria-hidden="true"></i>${STATUS_LABEL[p.status]}</span>
        <span class="year">${p.year}</span>
      </div>
      <h3>${p.title}</h3>
      <p class="summary">${p.summary}</p>
      <details>
        <summary class="mono">Case study</summary>
        <dl class="case">
          <div><dt>Problem</dt><dd>${p.problem}</dd></div>
          <div><dt>What I built</dt><dd>${p.solution}</dd></div>
          <div><dt>Result</dt><dd>${p.result}</dd></div>
          <div><dt>Trade-off</dt><dd>${p.tradeoffs}</dd></div>
        </dl>
      </details>
      <ul class="tags mono">${p.tags.map((t) => raw(html`<li>${t}</li>`))}</ul>
      ${p.repo ? raw(html`<a class="card-link mono" href="${p.repo}" rel="noopener">Source ${ARROW}</a>`) : ""}
    </article>`;
}

export function renderProjects(projects: Project[]): void {
  const grid = $("#projects");
  const filters = $("#tag-filters");
  if (!grid || !filters) return;

  const sorted = [...projects].sort((a, b) => Number(b.featured) - Number(a.featured) || b.year - a.year);
  grid.innerHTML = sorted.map(projectCard).join("");

  const counts = new Map<string, number>();
  for (const p of projects) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  const tags = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);

  filters.innerHTML =
    html`<button type="button" class="chip active" data-tag="" aria-pressed="true">All <span>${projects.length}</span></button>` +
    tags
      .map(([t, n]) => html`<button type="button" class="chip" data-tag="${t.toLowerCase()}" aria-pressed="false">${t} <span>${n}</span></button>`)
      .join("");

  filters.onclick = (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button.chip");
    if (!btn) return;
    const tag = btn.dataset.tag ?? "";
    filters.querySelectorAll<HTMLButtonElement>(".chip").forEach((c) => {
      c.classList.toggle("active", c === btn);
      c.setAttribute("aria-pressed", String(c === btn));
    });
    grid.querySelectorAll<HTMLElement>(".project").forEach((card) => {
      const show = !tag || (card.dataset.tags ?? "").split("|").includes(tag);
      card.hidden = !show;
    });
  };

  const fact = $("#fact-projects");
  if (fact) fact.textContent = String(projects.length);
}

export function renderProfile(profile: Profile): void {
  document.querySelectorAll<HTMLElement>("[data-bind]").forEach((el) => {
    const key = el.dataset.bind as keyof Profile;
    const value = profile[key];
    if (typeof value === "string") el.textContent = value;
  });

  const services = $("#services-list");
  if (services) {
    services.innerHTML = profile.services
      .map(
        (s, i) => html`
          <article class="card service reveal">
            <span class="mono idx">0${i + 1}</span>
            <h3>${s.title}</h3>
            <p>${s.body}</p>
          </article>`,
      )
      .join("");
  }

  const stack = $("#stack-list");
  if (stack) {
    stack.innerHTML = profile.stack
      .map(
        (g) => html`
          <div class="stack-group reveal">
            <h3 class="mono">${g.group}</h3>
            <ul>${g.items.map((it) => raw(html`<li>${it}</li>`))}</ul>
          </div>`,
      )
      .join("");
  }

  const timeline = $("#timeline");
  if (timeline) {
    timeline.innerHTML = profile.timeline
      .map(
        (t) => html`
          <li class="reveal">
            <span class="when mono">${t.period}</span>
            <h3>${t.title}</h3>
            <p>${t.body}</p>
          </li>`,
      )
      .join("");
  }

  const links = $("#links");
  if (links) {
    const label: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn" };
    links.innerHTML = Object.entries(profile.links)
      .map(([k, url]) => html`<li><a href="${url}" rel="noopener" class="mono">${label[k] ?? k} ${ARROW}</a></li>`)
      .join("");
  }
}

export function renderPosts(posts: PostMeta[]): void {
  const list = $("#posts");
  if (!list) return;
  list.innerHTML = posts
    .map(
      (p) => html`
        <button type="button" class="card post reveal" data-slug="${p.slug}">
          <span class="mono date">${formatDate(p.date)}</span>
          <h3>${p.title}</h3>
          <p>${p.summary}</p>
          <span class="mono read">Read note ${ARROW}</span>
        </button>`,
    )
    .join("");

  const dialog = $<HTMLDialogElement>("#post-dialog");
  list.onclick = async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(".post");
    if (!btn || !dialog) return;
    const { data: post } = await api.post(btn.dataset.slug ?? "");
    if (!post) return;
    $("#post-meta")!.textContent = `${formatDate(post.date)} · ${post.tags.join(" · ")}`;
    $("#post-title")!.textContent = post.title;
    $("#post-body")!.innerHTML = post.body.map((para) => html`<p>${para}</p>`).join("");
    if (!dialog.open) dialog.showModal();
  };
  if (dialog) {
    dialog.onclick = (e) => {
      if (e.target === dialog) dialog.close();
    };
  }
}
