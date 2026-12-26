import "./styles.css";
import { api, fallback } from "./api";
import { initBooking } from "./booking";
import { initCheck } from "./check";
import { initContact } from "./contact";
import { initHelper } from "./helper";
import { initQuickBar } from "./quickbar";
import { initShare } from "./share";
import { renderProfile, renderProjects } from "./render";
import { drawArt, initPreview } from "./preview";
import { $, formatUptime } from "./util";

function initNav() {
  const nav = $("#nav");
  const onScroll = () => nav?.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/** The footer shows live proof that the page came from the home server. Stays hidden if the server can't answer. */
async function showServer() {
  const el = $("#served");
  if (!el) return;
  try {
    const h = await api.health();
    el.textContent = `This page came from an old laptop in my home in Adelaide. It has been serving this site for ${formatUptime(h.uptimeSeconds)}.`;
    el.hidden = false;
  } catch {
    // Offline mirror: nothing to show.
  }
}

function boot() {
  // Content is bundled at build time, so the page and its words always match.
  renderProfile(fallback.profile);
  renderProjects(fallback.projects);
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  initNav();
  drawArt();
  initPreview();
  initContact();
  initBooking();
  initCheck();
  initShare();
  initHelper();
  initQuickBar();
  void showServer();
}

boot();
