import {
  ANY, BARBERS, clock, CLOSE, CUTS, estimate, freeTimes, JOB_STEPS, JOBS, MENU, MOST, OPEN, ORDER_STEPS, SERVICES, SITTINGS, SLOT,
  STYLISTS, TABLES, tableTimes, TASKS, waiting, waitMins,
  type BarberState, type CafeState, type CareState, type DemoState, type RestaurantState, type SalonState, type TradeState,
} from "../../server/demo/logic";
import { html, raw, type Raw } from "./util";

/** What this screen has picked or typed but not sent yet. */
export type Draft = Record<string, string>;

const each = <T>(list: readonly T[], fn: (item: T, i: number) => string): Raw => raw(list.map(fn).join(""));
const when = (cond: unknown, s: () => string): Raw => raw(cond ? s() : "");
const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const time = (iso: string) =>
  Date.now() - Date.parse(iso) > 20 * 3_600_000 ? "Yesterday" : new Date(iso).toLocaleTimeString("en-AU", { hour: "numeric", minute: "2-digit" });
export const dayName = (iso: string, long = false) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", { weekday: long ? "long" : "short", day: "numeric", month: long ? "long" : "short", timeZone: "UTC" });

const field = (d: Draft, key: string, label: string, placeholder: string, max = 24) => html`
  <label class="d-field" for="d-${key}">${label}
    <input id="d-${key}" data-draft="${key}" maxlength="${max}" autocomplete="off" placeholder="${placeholder}" value="${d[key] ?? ""}" />
  </label>`;

const pick = (d: Draft, key: string, value: string, label: string, small = "") => html`
  <button type="button" class="d-pick" data-pick="${key}" data-value="${value}" aria-pressed="${d[key] === value}">${label}${when(small, () => html`<small>${small}</small>`)}</button>`;

const steps = (names: readonly string[], step: number) => html`
  <ol class="d-steps">${each(names, (n, i) => html`<li class="${i < step ? "was" : i === step ? "now" : ""}">${n}</li>`)}</ol>`;

const button = (action: Record<string, unknown>, label: string, cls = "") =>
  html`<button type="button" class="d-btn ${cls}" data-act="${JSON.stringify(action)}">${label}</button>`;

/* ---------- Café ---------- */
export const cart = (d: Draft): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const m of MENU) if (Number(d[`q-${m.id}`]) > 0) out[m.id] = Number(d[`q-${m.id}`]);
  return out;
};

function cafeCustomer(s: CafeState, d: Draft): string {
  const mine = s.orders.find((o) => String(o.id) === d.mine);
  if (mine) {
    return html`
      <h3>Thanks, ${mine.name}</h3>
      <p>Order ${mine.id}. ${dollars(mine.total)} to pay when you pick up.</p>
      ${raw(steps(ORDER_STEPS, mine.step))}
      <button type="button" class="d-btn quiet" data-clear>Order something else</button>`;
  }
  const items = cart(d);
  const total = MENU.reduce((t, m) => t + (s.soldOut.includes(m.id) ? 0 : m.price * (items[m.id] ?? 0)), 0);
  const group = (g: string) => html`
    <h4>${g}</h4>
    <ul class="d-menu">${each(MENU.filter((m) => m.group === g), (m) => {
      const out = s.soldOut.includes(m.id);
      const qty = items[m.id] ?? 0;
      return html`<li class="${out ? "out" : ""}"><span>${m.name}<small>${out ? "Sold out" : dollars(m.price)}</small></span>
        ${when(!out, () => html`<span class="d-qty">
          ${when(qty, () => html`<button type="button" data-qty="${m.id}" data-by="-1" aria-label="Remove one ${m.name}">−</button><b>${qty}</b>`)}
          <button type="button" data-qty="${m.id}" data-by="1" aria-label="Add one ${m.name}">+</button></span>`)}</li>`;
    })}</ul>`;
  return html`
    <h3>Order ahead</h3>
    ${raw(group("Drinks"))}${raw(group("Food"))}
    <form data-form="order">
      ${raw(field(d, "name", "Name for the order", "A made-up name is fine"))}
      <button class="d-btn">Place order${total ? ` · ${dollars(total)}` : ""}</button>
    </form>`;
}

function cafeOwner(s: CafeState): string {
  const open = s.orders.filter((o) => o.step < 3);
  const sales = s.orders.reduce((t, o) => t + o.total, 0);
  const next = ["Start making", "Mark ready", "Picked up"];
  return html`
    <div class="d-stats"><p><b>${open.length}</b> open orders</p><p><b>${dollars(sales)}</b> today</p></div>
    <div class="d-tickets">${each(open, (o) => html`
      <article class="d-ticket s${o.step}">
        <header><b>${o.id}. ${o.name}</b><span>${time(o.at)}</span></header>
        <ul>${each(o.items, (i) => html`<li><b>${i.qty}</b> ${MENU.find((m) => m.id === i.id)?.name ?? ""}</li>`)}</ul>
        ${raw(button({ type: "advance", id: o.id }, next[o.step]!))}
      </article>`)}</div>
    ${when(!open.length, () => html`<p class="d-empty">All caught up. New orders appear here by themselves.</p>`)}
    <h4>Run out of something? Tap it.</h4>
    <div class="d-picks">${each(MENU, (m) => html`<button type="button" class="d-pick" data-act="${JSON.stringify({ type: "soldout", item: m.id })}" aria-pressed="${s.soldOut.includes(m.id)}">${m.name}</button>`)}</div>`;
}

/* ---------- Trades ---------- */
function tradeCustomer(s: TradeState, d: Draft): string {
  const mine = s.jobs.find((j) => String(j.id) === d.mine);
  if (mine) {
    const job = JOBS.find((j) => j.id === mine.job)!.name;
    return html`
      <h3>${job}</h3>
      ${raw(steps(JOB_STEPS, mine.step))}
      ${when(mine.step === 0, () => html`<p>Thanks, ${mine.name}. Your guide price is $${mine.low} to $${mine.high}. We'll send a firm quote soon.</p>`)}
      ${when(mine.step === 1, () => html`
        <p class="d-price">$${mine.price}</p><p>Fixed price, parts included. Choose a day to accept.</p>
        <div class="d-picks">${each(s.days, (day) => button({ type: "accept", id: mine.id, day }, dayName(day)))}</div>`)}
      ${when(mine.step > 1, () => html`<p>${dayName(mine.day!, true)}, $${mine.price}.</p>`)}
      <button type="button" class="d-btn quiet" data-clear>Ask about another job</button>`;
  }
  const guide = d.job ? estimate(d.job, d.urgent === "yes") : null;
  return html`
    <h3>What needs fixing?</h3>
    <div class="d-picks two">${each(JOBS, (j) => pick(d, "job", j.id, j.name))}</div>
    <h4>How soon?</h4>
    <div class="d-picks two">${raw(pick(d, "urgent", "no", "This week"))}${raw(pick(d, "urgent", "yes", "Today", "$90 extra"))}</div>
    <p class="d-guide" aria-live="polite">${guide ? `Guide price: $${guide.low} to $${guide.high}` : "Pick a job to see a guide price."}</p>
    <form data-form="request">
      ${raw(field(d, "name", "Your name", "A made-up name is fine"))}
      <button class="d-btn">Ask for a quote</button>
    </form>`;
}

function tradeOwner(s: TradeState, d: Draft): string {
  const open = [...s.jobs].reverse();
  return html`
    <div class="d-stats"><p><b>${s.jobs.filter((j) => j.step === 0).length}</b> need a quote</p><p><b>$${s.jobs.reduce((t, j) => t + (j.step > 1 ? (j.price ?? 0) : 0), 0)}</b> booked</p></div>
    <div class="d-tickets">${each(open, (j) => html`
      <article class="d-ticket s${j.step}">
        <header><b>${j.name}</b><span>${JOB_STEPS[j.step]}</span></header>
        <p>${JOBS.find((x) => x.id === j.job)?.name ?? ""}${j.urgent ? ", urgent" : ""}${j.day ? `, ${dayName(j.day)}` : ""}</p>
        ${when(j.step === 0, () => html`<form data-form="quote" data-id="${j.id}">
          <label class="d-field" for="d-price-${j.id}">Your price (guide $${j.low} to $${j.high})
            <input id="d-price-${j.id}" data-draft="price-${j.id}" inputmode="numeric" maxlength="5" value="${d[`price-${j.id}`] ?? Math.round((j.low + j.high) / 20) * 10}" /></label>
          <button class="d-btn">Send quote</button></form>`)}
        ${when(j.step === 1, () => html`<p>Quoted $${j.price}. Waiting for ${j.name}.</p>`)}
        ${when(j.step === 2, () => button({ type: "advance", id: j.id }, "I'm on my way"))}
        ${when(j.step === 3, () => button({ type: "advance", id: j.id }, "Job finished"))}
        ${when(j.step === 4, () => html`<p>Finished. $${j.price}</p>`)}
      </article>`)}</div>`;
}

/* ---------- Salon ---------- */
function salonCustomer(s: SalonState, d: Draft): string {
  const mine = s.bookings.find((b) => String(b.id) === d.mine);
  if (d.mine && !mine) {
    return html`<h3>Your booking was cancelled</h3><p>The salon had to cancel. Please choose another time.</p><button type="button" class="d-btn" data-clear>Book again</button>`;
  }
  if (mine) {
    return html`
      <h3>You're booked, ${mine.name}</h3>
      <p class="d-price">${clock(mine.start)}</p>
      <p>${dayName(mine.day, true)} with ${mine.stylist}. ${SERVICES.find((x) => x.id === mine.service)?.name ?? ""}.</p>
      ${raw(button({ type: "cancel", id: mine.id }, "Cancel booking", "quiet"))}`;
  }
  const service = SERVICES.find((x) => x.id === d.service) ?? SERVICES[0];
  const stylist = d.stylist ?? STYLISTS[0];
  const day = d.day ?? s.days[0]!;
  const free = freeTimes(s, stylist, day, service.mins);
  const now: Draft = { ...d, service: service.id, stylist, day };
  return html`
    <h3>Book a time</h3>
    <div class="d-picks">${each(SERVICES, (x) => pick(now, "service", x.id, x.name, `$${x.price}, ${x.mins} min`))}</div>
    <h4>With</h4>
    <div class="d-picks two">${each(STYLISTS, (x) => pick(now, "stylist", x, x))}</div>
    <h4>Day</h4>
    <div class="d-picks three">${each(s.days, (x) => pick(now, "day", x, dayName(x)))}</div>
    <h4>Free times</h4>
    <div class="d-picks three times">${each(free, (t) => pick(now, "start", String(t), clock(t)))}</div>
    ${when(!free.length, () => html`<p class="d-empty">Fully booked. Try another day.</p>`)}
    <form data-form="book">
      ${raw(field(d, "name", "Your name", "A made-up name is fine"))}
      <button class="d-btn">Book it</button>
    </form>`;
}

function salonOwner(s: SalonState, d: Draft): string {
  const day = d.ownerDay ?? s.days[0]!;
  const rows = Array.from({ length: (CLOSE - OPEN) / SLOT }, (_, i) => OPEN + i * SLOT);
  const cell = (stylist: string, t: number) => {
    const b = s.bookings.find((x) => x.stylist === stylist && x.day === day && t >= x.start && t < x.start + x.mins);
    if (!b) return html`<td><button type="button" class="d-free" data-act="${JSON.stringify({ type: "block", stylist, day, start: t })}" aria-label="Block ${clock(t)} for ${stylist}"></button></td>`;
    if (b.start !== t) return "";
    const what = b.service === "break" ? "" : (SERVICES.find((x) => x.id === b.service)?.name ?? "");
    return html`<td rowspan="${b.mins / SLOT}" class="d-booked ${b.mine ? "mine" : ""} ${b.service === "break" ? "break" : ""}"><b>${b.name}</b>${when(b.mins > SLOT, () => html`<span>${what}</span>`)}
      <button type="button" class="d-x" data-act="${JSON.stringify({ type: "cancel", id: b.id })}" aria-label="Cancel ${b.name} at ${clock(b.start)}">×</button></td>`;
  };
  const count = s.bookings.filter((b) => b.service !== "break");
  return html`
    <div class="d-stats"><p><b>${count.length}</b> bookings</p><p><b>$${count.reduce((t, b) => t + (SERVICES.find((x) => x.id === b.service)?.price ?? 0), 0)}</b> booked</p></div>
    <div class="d-picks three">${each(s.days, (x) => pick({ ownerDay: day }, "ownerDay", x, dayName(x)))}</div>
    <table class="d-cal"><thead><tr><th><span class="vh">Time</span></th>${each(STYLISTS, (x) => html`<th>${x}</th>`)}</tr></thead>
      <tbody>${each(rows, (t) => html`<tr><th>${t % 60 ? "" : clock(t).replace(":00", "")}</th>${each(STYLISTS, (x) => cell(x, t))}</tr>`)}</tbody></table>
    <p class="d-tip">Tap a free space to block it. Customers stop seeing that time straight away.</p>`;
}

/* ---------- Care ---------- */
function careFamily(s: CareState, d: Draft): string {
  const status = { due: "Sofia's visit is due this morning", here: "Sofia is with Joan now", done: "Today's visit is finished" }[s.visit];
  return html`
    <h3>Joan's day</h3>
    <p class="d-guide">${status}</p>
    <ol class="d-feed">${each([...s.events].reverse(), (e) => html`<li><time>${time(e.at)}</time><span>${e.text}</span></li>`)}</ol>
    ${when(s.requests.length, () => html`<h4>Your messages</h4><ul class="d-feed">${each([...s.requests].reverse(), (r) => html`<li><time>${r.seen ? "Seen" : "Sent"}</time><span>${r.text}</span></li>`)}</ul>`)}
    <form data-form="ask">
      ${raw(field(d, "ask", "Message for Sofia", "Could you water the roses?", 160))}
      <button class="d-btn">Send</button>
    </form>`;
}

function careWorker(s: CareState, d: Draft): string {
  const waiting = s.requests.filter((r) => !r.seen);
  return html`
    ${each(waiting, (r) => html`<article class="d-ticket s0"><header><b>Message from the family</b><span>${time(r.at)}</span></header><p>${r.text}</p>${raw(button({ type: "seen", id: r.id }, "Got it"))}</article>`)}
    <h3>Joan, 10:00 am</h3>
    ${when(s.visit !== "here", () => button({ type: "arrive" }, s.visit === "done" ? "Start another visit" : "I've arrived"))}
    <h4>Today's plan</h4>
    <ul class="d-tasks">${each(TASKS, (t) => html`<li><button type="button" data-act="${JSON.stringify({ type: "task", task: t })}" aria-pressed="${s.done.includes(t)}" ${raw(s.visit === "here" ? "" : "disabled")}>${t}</button></li>`)}</ul>
    ${when(s.visit === "here", () => html`
      <form data-form="note">${raw(field(d, "note", "Note for the family", "We found her favourite record", 160))}<button class="d-btn">Share note</button></form>
      ${raw(button({ type: "finish" }, "Finish visit", "quiet"))}`)}`;
}

/* ---------- Barber ---------- */
const cutName = (id: string) => CUTS.find((c) => c.id === id)?.name ?? "";
const mins = (m: number) => (m <= 0 ? "No wait" : `About ${m} min`);

function barberCustomer(s: BarberState, d: Draft): string {
  const mine = s.queue.find((q) => String(q.id) === d.mine);
  if (d.mine && !mine) {
    return html`<h3>You're off the list</h3><p>Thanks for coming in. If you didn't get your cut, join again any time.</p><button type="button" class="d-btn" data-clear>Join the queue</button>`;
  }
  if (mine) {
    if (mine.chair) {
      return html`<h3>${mine.chair} is ready for you</h3><p class="d-guide">Head to ${mine.chair}'s chair, ${mine.name}.</p><p>${cutName(mine.cut)}.</p>`;
    }
    // Someone waiting only for the other barber isn't really ahead of you.
    const ahead = waiting(s).filter((q) => q.id < mine.id && (mine.barber === ANY || q.barber === ANY || q.barber === mine.barber)).length;
    return html`
      <h3>You're in the queue, ${mine.name}</h3>
      <p class="d-price">${ahead ? `${ahead} ahead` : "You're next"}</p>
      <p>${mins(waitMins(s, mine.barber, mine.id))} until a chair is free. ${cutName(mine.cut)} with ${mine.barber === ANY ? "whoever is free first" : mine.barber}.</p>
      <p class="d-tip">Wait wherever you like. This page changes when it's your turn.</p>
      ${raw(button({ type: "leave", id: mine.id }, "Leave the queue", "quiet"))}`;
  }
  if (!s.open) {
    return html`<h3>Online queue paused</h3><p class="d-guide">We're flat out right now. Walk-ins are still welcome, or check back soon.</p>`;
  }
  const now: Draft = { cut: CUTS[0].id, barber: ANY, ...d };
  return html`
    <h3>Join the queue</h3>
    <p class="d-guide" aria-live="polite">${mins(waitMins(s, now.barber!))} wait right now</p>
    <h4>What are you after?</h4>
    <div class="d-picks">${each(CUTS, (c) => pick(now, "cut", c.id, c.name, `$${c.price}, ${c.mins} min`))}</div>
    <h4>Who with?</h4>
    <div class="d-picks three">${each([ANY, ...BARBERS], (b) => pick(now, "barber", b, b, mins(waitMins(s, b)).replace("About ", "")))}</div>
    <form data-form="join">
      ${raw(field(d, "name", "Your name", "A made-up name is fine"))}
      <button class="d-btn">Join the queue</button>
    </form>`;
}

function barberOwner(s: BarberState): string {
  const line = waiting(s);
  return html`
    <div class="d-stats"><p><b>${line.length}</b> waiting</p><p><b>${s.served}</b> cuts</p><p><b>$${s.takings}</b> today</p></div>
    <div class="d-tickets">${each(BARBERS, (b) => {
      const sat = s.queue.find((q) => q.chair === b);
      return html`<article class="d-ticket ${sat ? "s1" : "s0"}">
        <header><b>${b}'s chair</b><span>${sat ? "Busy" : "Free"}</span></header>
        ${sat
          ? raw(html`<p>${sat.name}, ${cutName(sat.cut).toLowerCase()}</p>${raw(button({ type: "finish", barber: b }, "Done"))}`)
          : raw(html`<p>Ready for the next person.</p>${raw(button({ type: "next", barber: b }, "Call next"))}`)}
      </article>`;
    })}</div>
    <h4>The line</h4>
    <ol class="d-feed d-line">${each(line, (q, i) => html`<li><time>${i + 1}</time><span><b>${q.name}</b>, ${cutName(q.cut).toLowerCase()}${q.barber === ANY ? "" : `, wants ${q.barber}`}${q.mine ? " (joined online)" : ""}</span>
      <button type="button" class="d-x" data-act="${JSON.stringify({ type: "leave", id: q.id })}" aria-label="Take ${q.name} off the list">×</button></li>`)}</ol>
    ${when(!line.length, () => html`<p class="d-empty">Nobody waiting. People who join online appear here.</p>`)}
    ${raw(button({ type: "pause" }, s.open ? "Pause the online queue" : "Open the online queue", "quiet"))}
    <p class="d-tip">Pausing stops new people joining online when you're flat out.</p>`;
}

/* ---------- Restaurant ---------- */
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

function restaurantCustomer(s: RestaurantState, d: Draft): string {
  const mine = s.bookings.find((b) => String(b.id) === d.mine);
  if (d.mine && !mine) {
    return html`<h3>Your booking was cancelled</h3><p>The restaurant had to cancel. Please choose another time.</p><button type="button" class="d-btn" data-clear>Book again</button>`;
  }
  if (mine) {
    return html`
      <h3>See you soon, ${mine.name}</h3>
      <p class="d-price">${clock(mine.start)}</p>
      <p>${dayName(mine.day, true)}, table for ${people(mine.size)}.${mine.note ? ` We've noted: ${mine.note}.` : ""}</p>
      ${when(mine.seated, () => html`<p class="d-guide">You're seated. Enjoy your meal.</p>`)}
      ${when(!mine.seated, () => button({ type: "cancel", id: mine.id }, "Cancel booking", "quiet"))}`;
  }
  const size = Math.min(MOST, Math.max(1, Number(d.size) || 2));
  const day = d.day ?? s.days[0]!;
  const free = tableTimes(s, size, day);
  const now: Draft = { ...d, size: String(size), day };
  return html`
    <h3>Book a table</h3>
    <h4>How many people?</h4>
    <div class="d-picks four">${each(Array.from({ length: MOST }, (_, i) => i + 1), (n) => pick(now, "size", String(n), String(n)))}</div>
    <h4>Day</h4>
    <div class="d-picks three">${each(s.days, (x) => pick(now, "day", x, dayName(x)))}</div>
    <h4>Free times</h4>
    <div class="d-picks three times">${each(free, (t) => pick(now, "start", String(t), clock(t)))}</div>
    ${when(!free.length, () => html`<p class="d-empty">No tables left for ${people(size)} that night. Try another day.</p>`)}
    <form data-form="table">
      ${raw(field(d, "name", "Name for the booking", "A made-up name is fine"))}
      ${raw(field(d, "note", "Allergies or requests (optional)", "One vegetarian", 60))}
      <button class="d-btn">Book table</button>
    </form>`;
}

function restaurantOwner(s: RestaurantState, d: Draft): string {
  const day = d.ownerDay ?? s.days[0]!;
  const list = s.bookings.filter((b) => b.day === day).sort((a, b) => a.start - b.start || a.table.localeCompare(b.table));
  return html`
    <div class="d-picks three">${each(s.days, (x) => pick({ ownerDay: day }, "ownerDay", x, dayName(x)))}</div>
    <div class="d-stats d-stats-gap"><p><b>${list.length}</b> bookings</p><p><b>${list.reduce((t, b) => t + b.size, 0)}</b> guests</p><p><b>${TABLES.length}</b> tables</p></div>
    <div class="d-tickets">${each(list, (b) => html`
      <article class="d-ticket ${b.mine ? "s0" : ""}">
        <header><b>${clock(b.start)} · ${b.name}</b><span>${b.table}</span></header>
        <p>${people(b.size)}${b.note ? `. ${b.note}` : ""}</p>
        <div class="d-picks two">${raw(button({ type: "seat", id: b.id }, b.seated ? "Seated" : "Seat them", b.seated ? "quiet" : ""))}${raw(button({ type: "cancel", id: b.id }, "Cancel", "quiet"))}</div>
      </article>`)}</div>
    ${when(!list.length, () => html`<p class="d-empty">No bookings yet for this day.</p>`)}
    <h4>Stop online bookings at a time</h4>
    <div class="d-picks four">${each(SITTINGS, (t) => html`<button type="button" class="d-pick" data-act="${JSON.stringify({ type: "close", day, start: t })}" aria-pressed="${s.closed.includes(`${day}@${t}`)}">${clock(t)}</button>`)}</div>
    <p class="d-tip">Tap a time to stop taking bookings then, for a private event or a short-staffed night.</p>`;
}

export function customerView(s: DemoState, d: Draft): string {
  if (s.kind === "cafe") return cafeCustomer(s, d);
  if (s.kind === "trade") return tradeCustomer(s, d);
  if (s.kind === "salon") return salonCustomer(s, d);
  if (s.kind === "barber") return barberCustomer(s, d);
  if (s.kind === "restaurant") return restaurantCustomer(s, d);
  return careFamily(s, d);
}

export function ownerView(s: DemoState, d: Draft): string {
  if (s.kind === "cafe") return cafeOwner(s);
  if (s.kind === "trade") return tradeOwner(s, d);
  if (s.kind === "salon") return salonOwner(s, d);
  if (s.kind === "barber") return barberOwner(s);
  if (s.kind === "restaurant") return restaurantOwner(s, d);
  return careWorker(s, d);
}
