import { api, fallback } from "./api";
import { toggleTheme } from "./theme";
import { esc, formatUptime, html, prefersReducedMotion, raw, sleep } from "./util";
import type { Project } from "./types";

type Line = string; // already-escaped HTML

interface Ctx {
  print: (line: Line) => void;
  projects: () => Project[];
}

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

const COMMANDS: Record<string, { help: string; run: (args: string[], ctx: Ctx) => Promise<void> | void }> = {
  help: {
    help: "list commands",
    run: (_a, { print }) => {
      for (const [name, c] of Object.entries(COMMANDS)) {
        if (name.startsWith("_")) continue;
        print(html`<span class="t-cmd">${name.padEnd(10)}</span><span class="t-dim">${c.help}</span>`);
      }
    },
  },
  whoami: {
    help: "who runs this server",
    run: (_a, { print }) => {
      const p = fallback.profile;
      print(html`<span class="t-ok">${p.name}</span> · ${p.role} · ${p.location}`);
      print(html`<span class="t-dim">${p.headline}</span>`);
    },
  },
  projects: {
    help: "list my projects",
    run: (_a, { print, projects }) => {
      for (const p of projects()) {
        print(
          html`<span class="t-st t-${p.status}">●</span> <span class="t-cmd">${p.slug.padEnd(20)}</span><span class="t-dim">${p.summary}</span>`,
        );
      }
      print(html`<span class="t-dim">tip: </span>open &lt;slug&gt;`);
    },
  },
  open: {
    help: "open a project, e.g. open clipforge",
    run: (args, { print, projects }) => {
      const slug = args[0];
      const p = projects().find((x) => x.slug === slug);
      if (!p) {
        print(html`<span class="t-err">no such project:</span> ${slug ?? ""} (try <span class="t-cmd">projects</span>)`);
        return;
      }
      print(html`opening <span class="t-cmd">${p.title}</span>…`);
      const card = document.getElementById(`project-${p.slug}`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.querySelector("details")?.setAttribute("open", "");
    },
  },
  stack: {
    help: "what I build with",
    run: (_a, { print }) => {
      for (const g of fallback.profile.stack) {
        print(html`<span class="t-cmd">${g.group.padEnd(10)}</span>${g.items.join(", ")}`);
      }
    },
  },
  status: {
    help: "ping the live server",
    run: async (_a, { print }) => {
      const t0 = performance.now();
      try {
        const h = await api.health();
        const ms = Math.round(performance.now() - t0);
        print(
          html`<span class="t-ok">● ${h.status}</span>  uptime ${formatUptime(h.uptimeSeconds)} · ${ms} ms · node ${h.node} · db ${h.checks.database}`,
        );
      } catch {
        print(html`<span class="t-warn">● offline</span>  the API is not reachable from here (static mirror)`);
      }
    },
  },
  contact: {
    help: "jump to the contact form",
    run: (_a, { print }) => {
      print("scrolling to contact…");
      go("contact");
    },
  },
  theme: {
    help: "toggle light/dark",
    run: (_a, { print }) => {
      toggleTheme();
      print(html`theme: <span class="t-cmd">${document.documentElement.dataset.theme ?? ""}</span>`);
    },
  },
  ls: {
    help: "list files",
    run: (_a, { print }) =>
      print(html`<span class="t-cmd">projects/</span>  <span class="t-cmd">log/</span>  about.txt  stack.txt  contact.sh`),
  },
  cat: {
    help: "read a file",
    run: (args, ctx) => {
      const f = args[0] ?? "";
      if (f === "about.txt") return COMMANDS.whoami!.run([], ctx);
      if (f === "stack.txt") return COMMANDS.stack!.run([], ctx);
      if (f === "contact.sh") return COMMANDS.contact!.run([], ctx);
      ctx.print(html`<span class="t-err">cat:</span> ${f || "(missing file)"}: No such file`);
    },
  },
  clear: { help: "clear the screen", run: () => {} },
  _sudo: {
    help: "",
    run: (args, { print }) => {
      if (args.join(" ") === "hire-me" || args.join(" ") === "hire me") {
        print(html`<span class="t-ok">permission granted.</span> opening a job enquiry…`);
        const topic = document.getElementById("cf-topic") as HTMLSelectElement | null;
        if (topic) topic.value = "job";
        go("contact");
      } else {
        print(html`<span class="t-err">nice try.</span> this incident will be reported to /dev/null`);
      }
    },
  },
};

export function initTerminal(getProjects: () => Project[]): void {
  const out = document.getElementById("term-out");
  const form = document.getElementById("term-form") as HTMLFormElement | null;
  const input = document.getElementById("term-input") as HTMLInputElement | null;
  if (!out || !form || !input) return;

  const history: string[] = [];
  let hIndex = -1;

  const print = (line: Line) => {
    const div = document.createElement("div");
    div.className = "t-line";
    div.innerHTML = line;
    out.appendChild(div);
    while (out.childElementCount > 120) out.firstElementChild?.remove();
    out.scrollTop = out.scrollHeight;
  };
  const ctx: Ctx = { print, projects: getProjects };

  async function run(cmdline: string, echo = true) {
    const trimmed = cmdline.trim();
    if (echo) print(html`<span class="prompt">➜</span> <span class="cwd">~</span> ${trimmed}`);
    if (!trimmed) return;
    const [name, ...args] = trimmed.split(/\s+/);
    const key = name === "sudo" ? "_sudo" : name!.toLowerCase();
    if (key === "clear") {
      out!.innerHTML = "";
      return;
    }
    const cmd = COMMANDS[key];
    if (!cmd) {
      print(html`<span class="t-err">command not found:</span> ${name} · try <span class="t-cmd">help</span>`);
      return;
    }
    await cmd.run(args, ctx);
  }

  async function typeIn(text: string) {
    if (prefersReducedMotion()) {
      await run(text);
      return;
    }
    const line = document.createElement("div");
    line.className = "t-line";
    line.innerHTML = `<span class="prompt">➜</span> <span class="cwd">~</span> <span class="typed"></span><span class="cursor"></span>`;
    out!.appendChild(line);
    const typed = line.querySelector(".typed")!;
    for (const ch of text) {
      typed.textContent += ch;
      await sleep(38 + Math.random() * 40);
    }
    line.querySelector(".cursor")?.remove();
    await sleep(180);
    await run(text, false);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const value = input.value;
    input.value = "";
    if (value.trim()) history.unshift(value);
    hIndex = -1;
    await run(value);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowUp" && history.length) {
      hIndex = Math.min(hIndex + 1, history.length - 1);
      input.value = history[hIndex]!;
      e.preventDefault();
    } else if (e.key === "ArrowDown") {
      hIndex = Math.max(hIndex - 1, -1);
      input.value = hIndex >= 0 ? history[hIndex]! : "";
      e.preventDefault();
    } else if (e.key === "Tab") {
      const partial = input.value.trim();
      const match = Object.keys(COMMANDS).find((c) => !c.startsWith("_") && c.startsWith(partial));
      if (partial && match) {
        input.value = `${match} `;
        e.preventDefault();
      }
    }
  });

  document.getElementById("terminal")?.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    if (window.getSelection()?.toString()) return;
    input.focus({ preventScroll: true });
  });

  // Intro sequence, once the terminal is on screen.
  const io = new IntersectionObserver(
    async (entries) => {
      if (!entries.some((en) => en.isIntersecting)) return;
      io.disconnect();
      print(html`<span class="t-dim">Welcome to ${raw(esc("uttam@home-server"))}. Type </span><span class="t-cmd">help</span><span class="t-dim"> to explore.</span>`);
      await typeIn("whoami");
      await typeIn("status");
    },
    { threshold: 0.3 },
  );
  io.observe(out);
}
