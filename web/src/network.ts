import { prefersReducedMotion } from "./util";

interface Node {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

/** Drifting node graph behind the page. Pauses when hidden; static when reduced motion is on. */
export function startNetwork(canvas: HTMLCanvasElement): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  let nodes: Node[] = [];
  let w = 0;
  let h = 0;
  let dpr = 1;
  let raf = 0;
  let running = true;
  const mouse = { x: -9999, y: -9999 };
  let colors = readColors();

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      node: cs.getPropertyValue("--net-node").trim() || "rgba(46,230,166,.6)",
      line: cs.getPropertyValue("--net-line").trim() || "46,230,166",
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(80, Math.floor((w * h) / 18000));
    nodes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.6,
    }));
  }

  function frame() {
    ctx!.clearRect(0, 0, w, h);
    const linkDist = 130;
    for (const n of nodes) {
      const dx = n.x - mouse.x;
      const dy = n.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 140 * 140 && d2 > 1) {
        const f = 0.6 / Math.sqrt(d2);
        n.vx += dx * f * 0.05;
        n.vy += dy * f * 0.05;
      }
      n.vx *= 0.985;
      n.vy *= 0.985;
      n.vx += (Math.random() - 0.5) * 0.01;
      n.vy += (Math.random() - 0.5) * 0.01;
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > w) n.vx *= -1;
      if (n.y < 0 || n.y > h) n.vy *= -1;
      n.x = Math.max(0, Math.min(w, n.x));
      n.y = Math.max(0, Math.min(h, n.y));
    }
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]!;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d = Math.hypot(dx, dy);
        if (d < linkDist) {
          ctx!.strokeStyle = `rgba(${colors.line},${(1 - d / linkDist) * 0.22})`;
          ctx!.lineWidth = 1;
          ctx!.beginPath();
          ctx!.moveTo(a.x, a.y);
          ctx!.lineTo(b.x, b.y);
          ctx!.stroke();
        }
      }
    }
    ctx!.fillStyle = colors.node;
    for (const n of nodes) {
      ctx!.beginPath();
      ctx!.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx!.fill();
    }
  }

  function loop() {
    if (!running) return;
    frame();
    raf = requestAnimationFrame(loop);
  }

  const onMove = (e: PointerEvent) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  };
  const onLeave = () => {
    mouse.x = mouse.y = -9999;
  };
  const onVisibility = () => {
    running = !document.hidden && !prefersReducedMotion();
    cancelAnimationFrame(raf);
    if (running) loop();
  };
  const onTheme = () => {
    colors = readColors();
    if (!running) frame();
  };

  resize();
  window.addEventListener("resize", () => {
    resize();
    if (!running) frame();
  });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerleave", onLeave);
  document.addEventListener("visibilitychange", onVisibility);
  document.addEventListener("themechange", onTheme);

  if (prefersReducedMotion()) {
    running = false;
    frame();
  } else {
    loop();
  }
  return () => {
    running = false;
    cancelAnimationFrame(raf);
  };
}
