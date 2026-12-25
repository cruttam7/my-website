import { api } from "./api";
import { $, formatUptime } from "./util";

const samples: number[] = [];
const MAX = 30;

function drawSpark(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight || 56;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (samples.length < 2) return;
  const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#2ee6a6";
  const max = Math.max(...samples, 50);
  const step = w / (MAX - 1);
  const pts = samples.map((v, i) => [w - (samples.length - 1 - i) * step, h - 6 - (v / max) * (h - 12)] as const);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `${accent}55`);
  grad.addColorStop(1, `${accent}00`);
  ctx.beginPath();
  ctx.moveTo(pts[0]![0], h);
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.lineTo(pts[pts.length - 1]![0], h);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function initStatus(): void {
  const dot = $("#st-dot");
  const label = $("#st-label");
  const spark = $<HTMLCanvasElement>("#st-spark");
  const set = (id: string, v: string) => {
    const el = $(id);
    if (el) el.textContent = v;
  };
  let timer = 0;

  async function poll() {
    const t0 = performance.now();
    try {
      const h = await api.health();
      const ms = Math.round(performance.now() - t0);
      samples.push(ms);
      if (samples.length > MAX) samples.shift();
      dot?.setAttribute("data-state", h.status);
      if (label) label.textContent = h.status === "ok" ? "All systems normal" : "Running, with a degraded check";
      set("#st-uptime", formatUptime(h.uptimeSeconds));
      set("#st-latency", `${ms} ms`);
      set("#st-node", `Node ${h.node.replace(/^v/, "")}`);
      set("#st-db", h.checks.database === "ok" ? "SQLite · ok" : "SQLite · error");
      set("#st-host", `${h.server} · ${h.platform}`);
      set("#st-version", `v${h.version}`);
      set("#st-note", "Polled every 10 seconds.");
    } catch {
      dot?.setAttribute("data-state", "offline");
      if (label) label.textContent = "Server offline: you are viewing the static copy";
      set("#st-note", "The site still works from content bundled at build time.");
    }
    if (spark) drawSpark(spark);
  }

  const start = () => {
    void poll();
    clearInterval(timer);
    timer = window.setInterval(() => !document.hidden && void poll(), 10_000);
  };
  // Only poll while the section is anywhere near the viewport.
  const section = $("#status");
  if (section) {
    new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) start();
        else clearInterval(timer);
      },
      { rootMargin: "200px" },
    ).observe(section);
  }
  document.addEventListener("themechange", () => spark && drawSpark(spark));
  window.addEventListener("resize", () => spark && drawSpark(spark));

  // API explorer
  const body = $("#ex-body");
  const status = $("#ex-status");
  const time = $("#ex-time");
  $("#endpoints")?.addEventListener("click", async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-path]");
    if (!btn || !body || !status || !time) return;
    document.querySelectorAll("#endpoints button").forEach((b) => b.classList.toggle("active", b === btn));
    status.textContent = `GET /api${btn.dataset.path}`;
    time.textContent = "…";
    try {
      const r = await api.raw(btn.dataset.path ?? "/health");
      if (!r.json) throw new Error("API not available here");
      let pretty = r.text;
      try {
        pretty = JSON.stringify(JSON.parse(r.text), null, 2);
      } catch {
        /* not JSON */
      }
      status.textContent = `${r.status} · GET /api${btn.dataset.path}`;
      status.dataset.ok = String(r.status < 400);
      time.textContent = `${r.ms} ms`;
      body.textContent = pretty.length > 4000 ? `${pretty.slice(0, 4000)}\n…` : pretty;
    } catch {
      status.textContent = "Network error";
      status.dataset.ok = "false";
      time.textContent = "";
      body.textContent = "// The API is offline here. On the home server this returns live JSON.";
    }
  });
}
