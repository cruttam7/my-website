import { ANY, CUTS, isKind, SERVICES, STYLISTS } from "../../server/demo/logic";
import { DemoLink } from "./demo-link";
import { cart, customerView, ownerView, type Draft } from "./demo-views";
import { $, $$ } from "./util";

type Side = "customer" | "owner";

const WORDS = {
  cafe: { customer: "the customer", owner: "the café", sent: "Your order just landed on the café's screen.", done: "Your customer can see that already." },
  trade: { customer: "the customer", owner: "the tradie", sent: "Your request just reached the tradie.", done: "Your customer can see that already." },
  salon: { customer: "the customer", owner: "the salon", sent: "You're in the salon's calendar.", done: "Your customer can see that already." },
  care: { customer: "the family", owner: "the care worker", sent: "Your message just reached Sofia.", done: "The family can see that already." },
  barber: { customer: "the customer", owner: "the barber", sent: "You're on the barber's list.", done: "Your customer can see that already." },
  restaurant: { customer: "the customer", owner: "the restaurant", sent: "Your table is in the restaurant's book.", done: "Your customer can see that already." },
};

function start(): void {
  const stage = $("#demo");
  const kind = stage?.dataset.kind;
  if (!stage || !isKind(kind)) return;
  const words = WORDS[kind];
  const panes: Record<Side, HTMLElement> = { customer: $("#pane-customer")!, owner: $("#pane-owner")! };
  const drafts: Record<Side, Draft> = { customer: { urgent: "no" }, owner: {} };
  const last: Record<Side, string> = { customer: "", owner: "" };
  const say = $("#demo-say")!;
  const flip = $<HTMLButtonElement>("#demo-flip")!;
  let busy = false;

  const draw = () => {
    for (const side of ["customer", "owner"] as Side[]) {
      const next = side === "customer" ? customerView(link.state, drafts.customer) : ownerView(link.state, drafts.owner);
      if (next === last[side]) continue;
      const pane = panes[side];
      const active = pane.contains(document.activeElement) ? (document.activeElement as HTMLInputElement) : null;
      const spot = active?.id && active.selectionStart != null ? active.selectionStart : null;
      const again = active && !active.id ? (active.dataset.act ?? active.dataset.qty ?? active.dataset.value) : null;
      pane.innerHTML = next;
      last[side] = next;
      // Drawing replaces the buttons and boxes, so put the person back where they were.
      if (active?.id) {
        const same = document.getElementById(active.id) as HTMLInputElement | null;
        same?.focus({ preventScroll: true });
        if (spot != null) same?.setSelectionRange(spot, spot);
      } else if (again) {
        $$<HTMLElement>("button", pane).find((b) => [b.dataset.act, b.dataset.qty, b.dataset.value].includes(again))?.focus({ preventScroll: true });
      }
    }
    $("#demo-mode")!.textContent =
      link.mode === "local" ? "Running in your browser only." : link.mode === "live" ? "Live. Saved on my server and deleted after a day." : "Made-up business. Nothing is charged or sent.";
  };
  const link = new DemoLink(kind, draw);

  const show = (side: Side) => {
    stage.dataset.show = side;
    $<HTMLInputElement>(`input[name="side"][value="${side}"]`)!.checked = true;
  };
  const tell = (message: string, to?: Side) => {
    say.textContent = message;
    say.dataset.state = to ? "ok" : "stop";
    flip.hidden = !to;
    if (to) {
      flip.textContent = `See it as ${words[to]}`;
      flip.dataset.to = to;
    }
    $("#demo-bar")!.hidden = false;
  };

  const run = async (action: Record<string, unknown>, side: Side, clear: string[] = []) => {
    if (busy) return;
    busy = true;
    const newest = link.state.next;
    const problem = await link.act(action);
    busy = false;
    if (problem) {
      // A time that was just taken must not stay picked.
      if (action.type === "book") delete drafts.customer.start;
      draw();
      return tell(problem);
    }
    for (const key of clear) delete drafts[side][key];
    if (["order", "request", "book", "join"].includes(String(action.type))) drafts.customer = { urgent: "no", mine: String(newest) };
    if (side === "customer" && ["cancel", "leave"].includes(String(action.type))) delete drafts.customer.mine;
    draw();
    try {
      sessionStorage.setItem("demo", kind);
    } catch {
      // Only used to start the contact message.
    }
    tell(side === "customer" ? words.sent : words.done, side === "customer" ? "owner" : "customer");
  };

  for (const side of ["customer", "owner"] as Side[]) {
    const draft = () => drafts[side];
    panes[side].addEventListener("input", (e) => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.draft) draft()[el.dataset.draft] = el.value;
    });
    panes[side].addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button");
      if (!b) return;
      if (b.dataset.act) return void run(JSON.parse(b.dataset.act), side);
      if (b.dataset.pick) {
        draft()[b.dataset.pick] = b.dataset.value!;
        if (["service", "stylist", "day", "size"].includes(b.dataset.pick)) delete draft().start;
        draw();
      } else if (b.dataset.qty) {
        const key = `q-${b.dataset.qty}`;
        draft()[key] = String(Math.min(9, Math.max(0, Number(draft()[key] ?? 0) + Number(b.dataset.by))));
        draw();
      } else if ("clear" in b.dataset) {
        drafts.customer = { urgent: "no" };
        draw();
      }
    });
    panes[side].addEventListener("submit", (e) => {
      e.preventDefault();
      const form = e.target as HTMLFormElement;
      const d = draft();
      switch (form.dataset.form) {
        case "order":
          return void run({ type: "order", name: d.name, items: cart(d) }, side);
        case "request":
          return void run({ type: "request", name: d.name, job: d.job, urgent: d.urgent === "yes" }, side);
        case "quote":
          return void run({ type: "quote", id: Number(form.dataset.id), price: Number($<HTMLInputElement>("input", form)!.value) }, side);
        case "book":
          return void run(
            {
              type: "book", name: d.name, service: d.service ?? SERVICES[0].id, stylist: d.stylist ?? STYLISTS[0],
              day: d.day ?? (link.state.kind === "salon" ? link.state.days[0] : ""), start: d.start ? Number(d.start) : undefined,
            },
            side,
          );
        case "join":
          return void run({ type: "join", name: d.name, cut: d.cut ?? CUTS[0].id, barber: d.barber ?? ANY }, side);
        case "table":
          return void run(
            {
              type: "book", name: d.name, size: Number(d.size ?? 2), note: d.note ?? "",
              day: d.day ?? (link.state.kind === "restaurant" ? link.state.days[0] : ""), start: d.start ? Number(d.start) : undefined,
            },
            side,
          );
        case "ask":
          return void run({ type: "ask", text: d.ask }, side, ["ask"]);
        case "note":
          return void run({ type: "note", text: d.note }, side, ["note"]);
      }
    });
  }

  $$<HTMLInputElement>('input[name="side"]').forEach((r) => r.addEventListener("change", () => show(r.value as Side)));
  flip.addEventListener("click", () => {
    show(flip.dataset.to as Side);
    $("#demo-bar")!.hidden = true;
    stage.scrollIntoView({ block: "start" });
  });
  $("#demo-reset")!.addEventListener("click", () => {
    drafts.customer = { urgent: "no" };
    drafts.owner = {};
    history.replaceState(null, "", location.pathname);
    delete stage.dataset.single;
    $("#demo-bar")!.hidden = true;
    $("#share-box")!.hidden = true;
    link.reset();
  });

  /* Open the owner's screen on a second device. The room id sits after the #, so it is never sent in web logs. */
  $("#demo-share")!.addEventListener("click", async () => {
    const box = $("#share-box")!;
    if (!(await link.ensure())) {
      box.hidden = false;
      box.textContent = "A second screen needs my server, and it isn't answering right now. The demo still works here.";
      return;
    }
    const url = `${location.origin}${location.pathname}#owner-${link.room}`;
    const { default: qrcode } = await import("qrcode-generator");
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    let path = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
    box.innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="Code to open the second screen"><path d="${path}"/></svg>
      <div><h3>Scan this with your phone</h3><p>Your phone becomes ${words.owner}'s screen. Keep using this one as ${words.customer} and watch both change.</p><p><a href="${url}" target="_blank" rel="noopener">Or open it in a new tab</a></p></div>`;
    box.hidden = false;
  });

  const joined = /^#owner-([a-f0-9]{32})$/.exec(location.hash);
  if (joined) {
    stage.dataset.single = "owner";
    show("owner");
    void link.join(joined[1]!).then((ok) => {
      if (ok) return;
      delete stage.dataset.single;
      tell("That demo has finished, so here's a new one.");
    });
  } else {
    show("customer");
  }
  draw();
}

start();
