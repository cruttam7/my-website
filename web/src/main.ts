import "./styles.css";
import { api, fallback } from "./api";
import { initContact } from "./contact";
import { startNetwork } from "./network";
import { initPalette } from "./palette";
import { renderPosts, renderProfile, renderProjects } from "./render";
import { initStatus } from "./status";
import { initTerminal } from "./terminal";
import { initTheme } from "./theme";
import type { Project } from "./types";
import { $, $$, prefersReducedMotion } from "./util";

let projects: Project[] = fallback.projects;

function initReveal() {
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    $$(".reveal").forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
  );
  const observeAll = () => $$(".reveal:not(.in)").forEach((el) => io.observe(el));
  observeAll();
  return observeAll;
}

function initSpotlight() {
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!(e.target instanceof Element)) return;
      const card = e.target.closest<HTMLElement>(".card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    },
    { passive: true },
  );
}

function initNav() {
  const nav = $("#nav");
  const links = $$<HTMLAnchorElement>(".nav-links a");
  const onScroll = () => nav?.classList.toggle("scrolled", window.scrollY > 12);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => a.classList.toggle("current", a.getAttribute("href") === `#${e.target.id}`));
      }
    },
    { rootMargin: "-45% 0px -50% 0px" },
  );
  $$("main section[id]").forEach((s) => io.observe(s));
}

async function boot() {
  initTheme($<HTMLButtonElement>("#theme-toggle"));
  const canvas = $<HTMLCanvasElement>("#bg");
  if (canvas) startNetwork(canvas);

  // Paint instantly from bundled content, then refresh from the live API.
  renderProfile(fallback.profile);
  renderProjects(projects);
  renderPosts(fallback.posts);
  const rescan = initReveal();

  initNav();
  initSpotlight();
  initPalette();
  initContact();
  initStatus();
  initTerminal(() => projects);

  const [p, pr, po] = await Promise.all([api.projects(), api.profile(), api.posts()]);
  document.documentElement.dataset.api = p.live ? "live" : "offline";
  if (p.live) {
    projects = p.data;
    renderProjects(projects);
  }
  if (pr.live) renderProfile(pr.data);
  if (po.live) renderPosts(po.data);
  rescan?.();
  $$(".reveal").forEach((el) => {
    if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("in");
  });
}

void boot();
