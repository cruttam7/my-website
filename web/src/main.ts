import "./styles.css";
import { api, fallback } from "./api";
import { initContact } from "./contact";
import { renderProfile, renderProjects } from "./render";
import { $ } from "./util";

function initNav() {
  const nav = $("#nav");
  const onScroll = () => nav?.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

async function boot() {
  // Paint instantly from bundled content, then refresh from the server.
  renderProfile(fallback.profile);
  renderProjects(fallback.projects);
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  initNav();
  initContact();

  const [projects, profile] = await Promise.all([api.projects(), api.profile()]);
  if (projects.live) renderProjects(projects.data);
  if (profile.live) renderProfile(profile.data);
}

void boot();
