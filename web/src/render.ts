import type { Profile, Project } from "./types";
import { $, html, raw } from "./util";

const STATUS_LABEL: Record<Project["status"], string> = {
  live: "Live now",
  running: "Running now",
  paused: "Stopped",
  building: "In progress",
  code: "Open source",
};

function projectCard(p: Project, short: boolean): string {
  const details = html`
      <dl class="case">
        <div><dt>The problem</dt><dd>${p.problem}</dd></div>
        <div><dt>What I did</dt><dd>${p.solution}</dd></div>
        <div><dt>The result</dt><dd>${p.result}</dd></div>
      </dl>`;
  const highlight = p.highlight
    ? html`<p class="highlight"><strong>${p.highlight.value}</strong><span>${p.highlight.label}</span></p>`
    : "";
  const code = p.repo && !short ? html`<p class="code-link"><a href="${p.repo}" rel="noopener">See the code on GitHub</a></p>` : "";
  return html`
    <article class="project" id="${p.slug}">
      <p class="status status-${p.status}">${STATUS_LABEL[p.status]}</p>
      <h3>${raw(short ? html`<a href="work.html#${p.slug}">${p.title}</a>` : html`${p.title}`)}</h3>
      ${raw(highlight)}
      <p>${p.summary}</p>${raw(short ? "" : details)}${raw(code)}
    </article>`;
}

/** The home page shows featured projects only; the work page shows every case study in full. */
export function renderProjects(projects: Project[]): void {
  const grid = $("#projects");
  if (!grid) return;
  const short = grid.dataset.view === "short";
  const shown = projects
    .filter((p) => !short || p.featured)
    // Featured first; otherwise the order in content/projects.json (sort is stable).
    .sort((a, b) => Number(b.featured) - Number(a.featured));
  grid.innerHTML = shown.map((p) => projectCard(p, short)).join("");
  // Cards are added after load, so jump to a linked project once it exists.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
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
        (s) => html`
          <article class="row">
            <h3>${s.title}</h3>
            <p>${s.body}</p>
          </article>`,
      )
      .join("");
  }

  const experience = $("#experience-list");
  if (experience) {
    experience.innerHTML = profile.experience
      .map(
        (j) => html`
          <li class="job">
            <p class="when">${j.period}</p>
            <div>
              <h3>${j.title}</h3>
              <p class="org">${j.org} · ${j.type}</p>
              <p>${j.body}</p>
            </div>
          </li>`,
      )
      .join("");
  }

  const education = $("#education-list");
  if (education) {
    education.innerHTML = profile.education
      .map((e) => html`<li><h4>${e.title}</h4><p>${e.org}, ${e.period}</p></li>`)
      .join("");
  }

  const skills = $("#skills-list");
  if (skills) {
    skills.innerHTML = profile.stack
      .map((g) => html`<div class="row"><h3>${g.group}</h3><p>${g.items.join(", ")}</p></div>`)
      .join("");
  }

  const training = $("#training-list");
  if (training) {
    training.innerHTML = profile.training
      .map((t) => html`<div class="row"><h3>${t.title}</h3><p>${t.body}</p></div>`)
      .join("");
  }

  const links = $("#links");
  if (links) {
    const label: Record<string, string> = { github: "GitHub", linkedin: "LinkedIn" };
    links.innerHTML = Object.entries(profile.links)
      .map(([k, url]) => html`<a href="${url}" rel="noopener">${label[k] ?? k}</a>`)
      .join(" and ");
  }
}
