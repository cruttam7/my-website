import { $, $$, esc } from "./util";

export type Trade = "trade" | "cafe" | "salon" | "care" | "barber" | "restaurant";

interface Sample {
  label: string;
  line: string;
  text: string;
  button: string;
  items: [string, string, string];
  art: string;
}

/** Sample wording and artwork for each kind of business. Nothing here claims to be a real client. */
export const SAMPLES: Record<Trade, Sample> = {
  trade: {
    label: "tradie",
    line: "Fixed properly, first time.",
    text: "Tell us what's broken and we'll come and sort it.",
    button: "Get a quote",
    items: ["Repairs", "Installs", "Emergencies"],
    art: '<rect class="a1" x="0" y="0" width="200" height="200"/><path class="a2" d="M26 124 100 60l74 64v76H26z"/><path class="a3" d="M100 44 6 127l13 14 81-71 81 71 13-14z"/><rect class="a4" x="80" y="140" width="40" height="60"/><circle class="a3" cx="111" cy="172" r="3.5"/><rect class="a4" x="42" y="142" width="26" height="26"/><rect class="a4" x="132" y="142" width="26" height="26"/><circle class="a5" cx="162" cy="36" r="17"/>',
  },
  cafe: {
    label: "café",
    line: "Good coffee. Good morning.",
    text: "Breakfast, lunch and the best seat on the street.",
    button: "See the menu",
    items: ["Coffee", "Breakfast", "Lunch"],
    art: '<rect class="a1" width="200" height="200"/><circle class="a5" cx="100" cy="104" r="78"/><path class="a3" d="M52 88h86v36a38 38 0 0 1-38 38h-10a38 38 0 0 1-38-38z"/><path class="s3" d="M138 98h10a16 16 0 0 1 0 32h-12"/><ellipse class="a2" cx="95" cy="89" rx="43" ry="9"/><path class="s4" d="M80 68c-8-10 8-14 0-26M102 68c-8-10 8-14 0-26"/><rect class="a4" x="42" y="168" width="106" height="7" rx="3.5"/>',
  },
  salon: {
    label: "salon",
    line: "Walk out feeling like you.",
    text: "Cuts, colour and time to yourself.",
    button: "Book now",
    items: ["Cuts", "Colour", "Styling"],
    art: '<rect class="a1" width="200" height="200"/><path class="a5" d="M38 200V96a62 62 0 0 1 124 0v104z"/><path class="a2" d="M54 200V98a46 46 0 0 1 92 0v102z"/><path class="s4" d="m76 72 44 84M124 72l-44 84"/><circle class="s3" cx="73" cy="166" r="13"/><circle class="s3" cx="127" cy="166" r="13"/><circle class="a4" cx="100" cy="117" r="4"/>',
  },
  care: {
    label: "care provider",
    line: "Care that knows your name.",
    text: "Kind, steady support at home and in the community.",
    button: "Talk to us",
    items: ["At home", "Out and about", "Respite"],
    art: '<rect class="a1" width="200" height="200"/><circle class="a5" cx="142" cy="60" r="34"/><path class="a2" d="M-400 200v-54h400c44-34 84-30 116-6s60 16 84 0h400v60z"/><path class="a3" d="M100 164s-46-27-46-62a25 25 0 0 1 46-14 25 25 0 0 1 46 14c0 35-46 62-46 62z"/><path class="s1" d="M72 104a10 10 0 0 1 10-12"/>',
  },
  barber: {
    label: "barber",
    line: "Sharp cuts. Short waits.",
    text: "Join the queue from your phone and walk in when it's your turn.",
    button: "Join the queue",
    items: ["Cuts", "Fades", "Beards"],
    art: '<rect class="a1" width="200" height="200"/><circle class="a5" cx="100" cy="104" r="78"/><rect class="a2" x="82" y="44" width="36" height="112" rx="6"/><path class="a3" d="M82 74 118 56v12L82 86z"/><path class="a3" d="M82 96 118 78v12L82 108z"/><path class="a3" d="M82 118 118 100v12L82 130z"/><path class="a3" d="M82 140 118 122v12L82 152z"/><path class="a3" d="M82 162 118 144v12L82 174z"/><rect class="a4" x="72" y="36" width="56" height="14" rx="7"/><rect class="a4" x="72" y="150" width="56" height="14" rx="7"/><circle class="a4" cx="100" cy="27" r="8"/><rect class="a4" x="94" y="164" width="12" height="14"/>',
  },
  restaurant: {
    label: "restaurant",
    line: "Your table is ready.",
    text: "Seasonal food, good wine and a table kept just for you.",
    button: "Book a table",
    items: ["Menu", "Bookings", "Functions"],
    art: '<rect class="a1" width="200" height="200"/><circle class="a5" cx="100" cy="104" r="78"/><circle class="a2" cx="100" cy="104" r="48"/><circle class="s3" cx="100" cy="104" r="32"/><path class="s4" d="M30 50v26a10 10 0 0 0 20 0V50M40 50v108"/><path class="a4" d="M170 48c-14 8-18 32-18 52h9v58h9z"/>',
  },
};

const isTrade = (v: string | undefined): v is Trade => Boolean(v && Object.hasOwn(SAMPLES, v));

function store(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Private browsing: the preview still works, it just isn't remembered.
  }
}

function read(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/** First message for the contact form, based on what the visitor tried on the home page. */
export function ideaMessage(name: string, trade: string): string {
  if (!name || !isTrade(trade)) return "";
  return `Hi Uttam, my business is ${name} (${SAMPLES[trade].label}). I tried the preview on your site and I'd like to talk about a website.`;
}

export function savedIdea(): string {
  const demo = read("demo");
  const tried = isTrade(demo) ? `Hi Uttam, I tried your ${SAMPLES[demo].label} demo and I'd like something like it for my business.` : "";
  return ideaMessage(read("biz"), read("trade") || "trade") || tried;
}

/** Fills in the artwork on the demo cards. */
export function drawArt(): void {
  $$<SVGElement>("[data-art]").forEach((svg) => {
    const kind = svg.dataset.art;
    if (isTrade(kind)) svg.innerHTML = SAMPLES[kind].art;
  });
}

export function initPreview(): void {
  const site = $("#sample");
  const input = $<HTMLInputElement>("#biz");
  if (!site || !input) return;
  const root = document.documentElement;
  const names = () => $$("[data-name]", site);

  const setName = () => {
    const name = input.value.trim();
    names().forEach((el) => (el.textContent = name || "Your Business"));
    store("biz", name);
  };

  const setTrade = (trade: Trade) => {
    const s = SAMPLES[trade];
    root.dataset.trade = trade;
    store("trade", trade);
    site.innerHTML = `
      <div class="sm-nav"><b data-name></b><span>${s.items.map(esc).join("</span><span>")}</span></div>
      <div class="sm-hero">
        <div><p class="sm-line">${esc(s.line)}</p><p class="sm-text">${esc(s.text)}</p><span class="sm-btn">${esc(s.button)}</span></div>
        <svg class="sm-art" viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${s.art}</svg>
      </div>
      <div class="sm-items">${s.items.map((i) => `<div>${esc(i)}</div>`).join("")}</div>
      <div class="sm-foot"><span data-name></span><span>Open today</span></div>`;
    setName();
  };

  $$<HTMLInputElement>('input[name="trade"]').forEach((r) => {
    r.addEventListener("change", () => isTrade(r.value) && setTrade(r.value));
  });
  $$<HTMLInputElement>('input[name="screen"]').forEach((r) => {
    r.addEventListener("change", () => ($("#frame")!.dataset.screen = r.value));
  });
  input.addEventListener("input", setName);
  $("#try")?.addEventListener("submit", (e) => {
    e.preventDefault();
    input.blur(); // closes the phone keyboard so the sample is visible
    $("#frame")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  input.value = read("biz");
  const start = isTrade(root.dataset.trade) ? root.dataset.trade : "trade";
  const radio = $<HTMLInputElement>(`input[name="trade"][value="${start}"]`);
  if (radio) radio.checked = true;
  setTrade(start);
}
