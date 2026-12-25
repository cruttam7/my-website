import type { Profile, Project } from "./types";
import { $, html, raw } from "./util";

const ICONS = [
  // Website: a browser window
  '<path d="M3 5h18v14H3z"/><path d="M3 9h18"/><circle cx="6" cy="7" r=".6"/><circle cx="8.5" cy="7" r=".6"/>',
  // Forms: a clipboard with lines
  '<path d="M8 4h8v3H8z"/><path d="M6 6H5v15h14V6h-1"/><path d="M8 12h8M8 16h5"/>',
  // Tools: a clock
  '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  // Care: a heart
  '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
];

const STATUS_LABEL: Record<Project["status"], string> = {
  live: "Live now",
  running: "Running now",
  paused: "Stopped",
  building: "In progress",
};

function projectCard(p: Project): string {
  return html`
    <article class="card project" id="project-${p.slug}">
      <p class="status status-${p.status}">${STATUS_LABEL[p.status]}</p>
      <h3>${p.title}</h3>
      <p>${p.summary}</p>
      <details>
        <summary>More details</summary>
        <dl class="case">
          <dt>The problem</dt><dd>${p.problem}</dd>
          <dt>What I did</dt><dd>${p.solution}</dd>
          <dt>The result</dt><dd>${p.result}</dd>
        </dl>
      </details>
    </article>`;
}

export function renderProjects(projects: Project[]): void {
  const grid = $("#projects");
  if (!grid) return;
  const sorted = [...projects].sort((a, b) => Number(b.featured) - Number(a.featured) || b.year - a.year);
  grid.innerHTML = sorted.map(projectCard).join("");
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
          <article class="card service">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${raw(ICONS[i % ICONS.length]!)}</svg>
            <h3>${s.title}</h3>
            <p>${s.body}</p>
          </article>`,
      )
      .join("");
  }

  const timeline = $("#timeline");
  if (timeline) {
    timeline.innerHTML = profile.timeline
      .map(
        (t) => html`
          <li>
            <span class="when">${t.period}</span>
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
      .map(([k, url]) => html`<a href="${url}" rel="noopener">${label[k] ?? k}</a>`)
      .join(" and ");
  }
}
