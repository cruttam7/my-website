/**
 * The rules behind the working demos. No server or browser code in here, so the same rules run
 * on the server (saved, live on every screen) and in the browser if the server can't be reached.
 */
export const KINDS = ["cafe", "trade", "salon", "care", "barber", "restaurant"] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (v: unknown): v is Kind => KINDS.includes(v as Kind);

/** A problem to show the person, such as "that time was just taken". */
export class DemoError extends Error {}

interface Base {
  /** Goes up by one with every change, so a late update can't replace a newer one. */
  v: number;
  next: number;
}

/* ---------- Café ---------- */
export const MENU = [
  { id: "flat-white", name: "Flat white", price: 500, group: "Drinks" },
  { id: "long-black", name: "Long black", price: 450, group: "Drinks" },
  { id: "iced-latte", name: "Iced latte", price: 650, group: "Drinks" },
  { id: "eggs", name: "Eggs on toast", price: 1400, group: "Food" },
  { id: "toastie", name: "Ham and cheese toastie", price: 1100, group: "Food" },
  { id: "banana-bread", name: "Banana bread", price: 700, group: "Food" },
] as const;
export const ORDER_STEPS = ["Received", "Being made", "Ready to pick up", "Picked up"] as const;
export interface Order { id: number; name: string; items: { id: string; qty: number }[]; total: number; step: number; at: string }
export interface CafeState extends Base { kind: "cafe"; orders: Order[]; soldOut: string[] }

/* ---------- Trades ---------- */
export const JOBS = [
  { id: "tap", name: "Leaking tap", low: 140, high: 220 },
  { id: "drain", name: "Blocked drain", low: 220, high: 420 },
  { id: "hot-water", name: "Hot water problem", low: 260, high: 900 },
  { id: "toilet", name: "Toilet repair", low: 160, high: 340 },
] as const;
export const JOB_STEPS = ["Quote requested", "Quote sent", "Booked", "On the way", "Finished"] as const;
export interface Job { id: number; name: string; job: string; urgent: boolean; low: number; high: number; price: number | null; day: string | null; step: number; at: string }
export interface TradeState extends Base { kind: "trade"; jobs: Job[]; days: string[] }

/* ---------- Salon ---------- */
export const SERVICES = [
  { id: "cut", name: "Cut and blow-dry", mins: 60, price: 85 },
  { id: "fringe", name: "Fringe trim", mins: 30, price: 25 },
  { id: "colour", name: "Colour", mins: 120, price: 180 },
] as const;
export const STYLISTS = ["Mia", "Leo"] as const;
export const OPEN = 9 * 60;
export const CLOSE = 17 * 60;
export const SLOT = 30;
export interface Booking { id: number; name: string; service: string; stylist: string; day: string; start: number; mins: number; mine: boolean }
export interface SalonState extends Base { kind: "salon"; bookings: Booking[]; days: string[] }

/* ---------- Care ---------- */
export const TASKS = ["Breakfast together", "Walk in the garden", "Music", "Call with the grandkids"] as const;
export interface CareEvent { id: number; at: string; text: string }
export interface CareRequest { id: number; at: string; text: string; seen: boolean }
export interface CareState extends Base { kind: "care"; visit: "due" | "here" | "done"; done: string[]; events: CareEvent[]; requests: CareRequest[] }

/* ---------- Barber: an online walk-in queue ---------- */
export const CUTS = [
  { id: "cut", name: "Haircut", mins: 30, price: 35 },
  { id: "fade", name: "Skin fade", mins: 40, price: 45 },
  { id: "beard", name: "Beard trim", mins: 15, price: 20 },
] as const;
export const BARBERS = ["Dan", "Ravi"] as const;
export const ANY = "Anyone";
export interface QueueEntry { id: number; name: string; cut: string; barber: string; chair: string | null; at: string; mine: boolean }
export interface BarberState extends Base { kind: "barber"; queue: QueueEntry[]; open: boolean; served: number; takings: number }

/* ---------- Restaurant: table bookings ---------- */
export const TABLES = [
  { id: "T1", seats: 2 }, { id: "T2", seats: 2 }, { id: "T3", seats: 2 },
  { id: "T4", seats: 4 }, { id: "T5", seats: 4 }, { id: "T6", seats: 6 }, { id: "T7", seats: 8 },
] as const;
/** Booking times from 5:30 pm to 8:30 pm. A table is kept for 90 minutes. */
export const SITTINGS: readonly number[] = [1050, 1080, 1110, 1140, 1170, 1200, 1230];
export const STAY = 90;
export const MOST = 8;
export interface TableBooking { id: number; name: string; size: number; day: string; start: number; table: string; note: string; seated: boolean; mine: boolean }
export interface RestaurantState extends Base { kind: "restaurant"; bookings: TableBooking[]; days: string[]; closed: string[] }

export type DemoState = CafeState | TradeState | SalonState | CareState | BarberState | RestaurantState;

/* ---------- Helpers ---------- */
const MAX = 40;

/** The next three days the business is open (closed Sundays), counted from tomorrow in Adelaide. */
export function nextDays(now: Date): string[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Adelaide" }).format(now);
  const d = new Date(`${today}T00:00:00Z`);
  const out: string[] = [];
  while (out.length < 3) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (d.getUTCDay() !== 0) out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function clock(mins: number): string {
  const h = Math.floor(mins / 60);
  return `${h % 12 || 12}:${String(mins % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Start times when a stylist is free for the whole service. */
export function freeTimes(s: SalonState, stylist: string, day: string, mins: number): number[] {
  const busy = s.bookings.filter((b) => b.stylist === stylist && b.day === day);
  const out: number[] = [];
  for (let t = OPEN; t + mins <= CLOSE; t += SLOT) {
    if (busy.every((b) => t + mins <= b.start || t >= b.start + b.mins)) out.push(t);
  }
  return out;
}

/** People still waiting, in the order they joined. */
export const waiting = (s: BarberState) => s.queue.filter((q) => !q.chair);

const cutMins = (id: string) => CUTS.find((c) => c.id === id)?.mins ?? 30;

/**
 * Roughly how long until a chair is free for someone who wants this barber (or anyone),
 * counting the people already in the chairs and everyone ahead in the line. Rounded to 5 minutes.
 */
export function waitMins(s: BarberState, barber: string, beforeId = Infinity): number {
  const free: Record<string, number> = {};
  for (const b of BARBERS) {
    const sat = s.queue.find((q) => q.chair === b);
    free[b] = sat ? Math.ceil(cutMins(sat.cut) / 2) : 0;
  }
  for (const q of waiting(s).filter((x) => x.id < beforeId)) {
    const who: string = q.barber === ANY ? BARBERS.reduce((a, b) => ((free[b] ?? 0) < (free[a] ?? 0) ? b : a)) : q.barber;
    free[who] = (free[who] ?? 0) + cutMins(q.cut);
  }
  const mins = barber === ANY ? Math.min(...BARBERS.map((b) => free[b] ?? 0)) : (free[barber] ?? 0);
  return Math.round(mins / 5) * 5;
}

/** The smallest free table that fits the group at that time, or null if there isn't one. */
export function tableFor(s: RestaurantState, size: number, day: string, start: number): string | null {
  if (s.closed.includes(`${day}@${start}`)) return null;
  const busy = new Set(s.bookings.filter((b) => b.day === day && Math.abs(b.start - start) < STAY).map((b) => b.table));
  return TABLES.find((t) => t.seats >= size && !busy.has(t.id))?.id ?? null;
}

/** Times a group of this size can still book on that day. */
export const tableTimes = (s: RestaurantState, size: number, day: string): number[] =>
  SITTINGS.filter((t) => tableFor(s, size, day, t) !== null);

export function estimate(jobId: string, urgent: boolean): { low: number; high: number } {
  const job = JOBS.find((j) => j.id === jobId);
  if (!job) throw new DemoError("Please choose a job.");
  const extra = urgent ? 90 : 0;
  return { low: job.low + extra, high: job.high + extra };
}

type Input = Record<string, unknown>;
const text = (v: unknown, what: string, max: number): string => {
  const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (!t) throw new DemoError(`Please enter ${what}.`);
  return t.slice(0, max);
};
const find = <T extends { id: number }>(list: T[], id: unknown): T => {
  const hit = list.find((x) => x.id === id);
  if (!hit) throw new DemoError("That one is no longer there.");
  return hit;
};
const room = (list: unknown[]) => {
  if (list.length >= MAX) throw new DemoError("This demo is full. Start a new one to keep going.");
};

/* ---------- Starting points: a few made-up entries so no screen is empty ---------- */
export function seed(kind: Kind, now: Date): DemoState {
  const ago = (m: number) => new Date(now.getTime() - m * 60_000).toISOString();
  const days = nextDays(now);
  switch (kind) {
    case "cafe":
      return { kind, v: 1, next: 3, soldOut: [], orders: [
        { id: 1, name: "Priya", items: [{ id: "flat-white", qty: 2 }, { id: "banana-bread", qty: 1 }], total: 1700, step: 1, at: ago(6) },
        { id: 2, name: "Tom", items: [{ id: "toastie", qty: 1 }], total: 1100, step: 0, at: ago(2) },
      ] };
    case "trade":
      return { kind, v: 1, next: 3, days, jobs: [
        { id: 1, name: "Helen", job: "drain", urgent: false, low: 220, high: 420, price: 290, day: days[0]!, step: 2, at: ago(190) },
        { id: 2, name: "Marcus", job: "toilet", urgent: false, low: 160, high: 340, price: null, day: null, step: 0, at: ago(25) },
      ] };
    case "salon":
      return { kind, v: 1, next: 5, days, bookings: [
        { id: 1, name: "Ana", service: "colour", stylist: "Mia", day: days[0]!, start: 600, mins: 120, mine: false },
        { id: 2, name: "Jo", service: "cut", stylist: "Mia", day: days[0]!, start: 780, mins: 60, mine: false },
        { id: 3, name: "Sam", service: "cut", stylist: "Leo", day: days[0]!, start: 540, mins: 60, mine: false },
        { id: 4, name: "Bea", service: "fringe", stylist: "Leo", day: days[1]!, start: 690, mins: 30, mine: false },
      ] };
    case "care":
      return { kind, v: 1, next: 2, visit: "due", done: [], requests: [], events: [
        { id: 1, at: ago(1440), text: "Visit finished. Joan beat everyone at cards." },
      ] };
    case "barber":
      return { kind, v: 1, next: 5, open: true, served: 6, takings: 230, queue: [
        { id: 1, name: "Josh", cut: "fade", barber: "Dan", chair: "Dan", at: ago(18), mine: false },
        { id: 2, name: "Ahmed", cut: "cut", barber: "Ravi", chair: "Ravi", at: ago(12), mine: false },
        { id: 3, name: "Leon", cut: "beard", barber: ANY, chair: null, at: ago(7), mine: false },
        { id: 4, name: "Chris", cut: "cut", barber: "Dan", chair: null, at: ago(3), mine: false },
      ] };
    case "restaurant":
      return { kind, v: 1, next: 7, days, closed: [], bookings: [
        { id: 1, name: "Nguyen", size: 2, day: days[0]!, start: 1080, table: "T1", note: "", seated: false, mine: false },
        { id: 2, name: "Rossi", size: 4, day: days[0]!, start: 1110, table: "T4", note: "One gluten free", seated: false, mine: false },
        { id: 3, name: "Patel", size: 6, day: days[0]!, start: 1140, table: "T6", note: "Birthday", seated: false, mine: false },
        { id: 4, name: "Walsh", size: 8, day: days[0]!, start: 1140, table: "T7", note: "", seated: false, mine: false },
        { id: 5, name: "Kaur", size: 3, day: days[0]!, start: 1170, table: "T5", note: "Highchair please", seated: false, mine: false },
        { id: 6, name: "Brooks", size: 2, day: days[1]!, start: 1110, table: "T1", note: "", seated: false, mine: false },
      ] };
  }
}

/** Applies one action and returns the new state. Throws DemoError when the action isn't allowed. */
export function apply<S extends DemoState>(state: S, action: unknown, now: Date): S {
  const s = structuredClone(state) as DemoState;
  const a = (action && typeof action === "object" ? action : {}) as Input;
  const at = now.toISOString();
  s.v += 1;
  if (s.kind === "cafe") cafe(s, a, at);
  else if (s.kind === "trade") trade(s, a, at);
  else if (s.kind === "salon") salon(s, a);
  else if (s.kind === "care") care(s, a, at);
  else if (s.kind === "barber") barber(s, a, at);
  else restaurant(s, a);
  return s as S;
}

function cafe(s: CafeState, a: Input, at: string): void {
  switch (a.type) {
    case "order": {
      room(s.orders);
      const name = text(a.name, "a name for the order", 24);
      const wanted = (a.items && typeof a.items === "object" ? a.items : {}) as Record<string, unknown>;
      const items: Order["items"] = [];
      let total = 0;
      for (const m of MENU) {
        const qty = Object.hasOwn(wanted, m.id) ? Number(wanted[m.id]) : 0;
        if (!Number.isInteger(qty) || qty <= 0) continue;
        if (s.soldOut.includes(m.id)) throw new DemoError(`Sorry, ${m.name.toLowerCase()} just sold out.`);
        if (qty > 9) throw new DemoError("Nine of one item is the most you can order.");
        items.push({ id: m.id, qty });
        total += m.price * qty;
      }
      if (!items.length) throw new DemoError("Please add something to the order.");
      s.orders.push({ id: s.next++, name, items, total, step: 0, at });
      return;
    }
    case "advance": {
      const o = find(s.orders, a.id);
      if (o.step < ORDER_STEPS.length - 1) o.step += 1;
      return;
    }
    case "soldout": {
      const m = MENU.find((x) => x.id === a.item);
      if (!m) throw new DemoError("That isn't on the menu.");
      s.soldOut = s.soldOut.includes(m.id) ? s.soldOut.filter((x) => x !== m.id) : [...s.soldOut, m.id];
      return;
    }
  }
  throw new DemoError("Sorry, that didn't work.");
}

function trade(s: TradeState, a: Input, at: string): void {
  switch (a.type) {
    case "request": {
      room(s.jobs);
      const name = text(a.name, "your name", 24);
      const urgent = a.urgent === true;
      const { low, high } = estimate(String(a.job), urgent);
      s.jobs.push({ id: s.next++, name, job: String(a.job), urgent, low, high, price: null, day: null, step: 0, at });
      return;
    }
    case "quote": {
      const j = find(s.jobs, a.id);
      const price = Number(a.price);
      if (j.step > 1) throw new DemoError("That job is already booked.");
      if (!Number.isFinite(price) || price < 1 || price > 20000) throw new DemoError("Please enter a price in dollars.");
      j.price = Math.round(price);
      j.step = 1;
      return;
    }
    case "accept": {
      const j = find(s.jobs, a.id);
      if (j.step !== 1) throw new DemoError("There's no quote to accept yet.");
      if (!s.days.includes(String(a.day))) throw new DemoError("Please choose a day.");
      j.day = String(a.day);
      j.step = 2;
      return;
    }
    case "advance": {
      const j = find(s.jobs, a.id);
      if (j.step < 2) throw new DemoError("The customer needs to accept the quote first.");
      if (j.step < JOB_STEPS.length - 1) j.step += 1;
      return;
    }
  }
  throw new DemoError("Sorry, that didn't work.");
}

function salon(s: SalonState, a: Input): void {
  switch (a.type) {
    case "book": {
      room(s.bookings);
      const service = SERVICES.find((x) => x.id === a.service);
      if (!service || !STYLISTS.includes(a.stylist as "Mia") || !s.days.includes(String(a.day))) {
        throw new DemoError("Please choose a service, a stylist and a day.");
      }
      if (typeof a.start !== "number") throw new DemoError("Please choose a time.");
      const name = text(a.name, "your name", 24);
      // Checked again here, at the moment of saving. This is what stops double bookings.
      if (!freeTimes(s, String(a.stylist), String(a.day), service.mins).includes(a.start)) {
        throw new DemoError("Sorry, that time was just taken. Please choose another.");
      }
      s.bookings.push({ id: s.next++, name, service: service.id, stylist: String(a.stylist), day: String(a.day), start: a.start, mins: service.mins, mine: true });
      return;
    }
    case "block": {
      room(s.bookings);
      if (!STYLISTS.includes(a.stylist as "Mia") || !s.days.includes(String(a.day))) throw new DemoError("Please choose a time.");
      if (!freeTimes(s, String(a.stylist), String(a.day), SLOT).includes(a.start as number)) throw new DemoError("That time isn't free.");
      s.bookings.push({ id: s.next++, name: "Break", service: "break", stylist: String(a.stylist), day: String(a.day), start: a.start as number, mins: SLOT, mine: false });
      return;
    }
    case "cancel": {
      const b = find(s.bookings, a.id);
      s.bookings = s.bookings.filter((x) => x !== b);
      return;
    }
  }
  throw new DemoError("Sorry, that didn't work.");
}

function care(s: CareState, a: Input, at: string): void {
  const log = (t: string) => {
    s.events.push({ id: s.next++, at, text: t });
    if (s.events.length > MAX) s.events.shift();
  };
  switch (a.type) {
    case "arrive":
      if (s.visit === "here") throw new DemoError("The visit has already started.");
      s.visit = "here";
      s.done = [];
      log("Sofia has arrived.");
      return;
    case "task": {
      const t = TASKS.find((x) => x === a.task);
      if (!t) throw new DemoError("That isn't on the list.");
      if (s.visit !== "here") throw new DemoError("Start the visit first.");
      if (s.done.includes(t)) return;
      s.done.push(t);
      log(`${t}: done.`);
      return;
    }
    case "note":
      if (s.visit !== "here") throw new DemoError("Start the visit first.");
      log(text(a.text, "a note", 160));
      return;
    case "finish":
      if (s.visit !== "here") throw new DemoError("Start the visit first.");
      s.visit = "done";
      log("Sofia has finished the visit.");
      return;
    case "ask":
      room(s.requests);
      s.requests.push({ id: s.next++, at, text: text(a.text, "a message", 160), seen: false });
      return;
    case "seen":
      find(s.requests, a.id).seen = true;
      return;
  }
  throw new DemoError("Sorry, that didn't work.");
}

function barber(s: BarberState, a: Input, at: string): void {
  switch (a.type) {
    case "join": {
      if (!s.open) throw new DemoError("The online queue is paused right now. Walk-ins are still welcome.");
      room(s.queue);
      const cut = CUTS.find((c) => c.id === a.cut);
      if (!cut) throw new DemoError("Please choose what you'd like done.");
      const who = a.barber === ANY ? ANY : BARBERS.find((b) => b === a.barber);
      if (!who) throw new DemoError("Please choose a barber, or anyone.");
      const name = text(a.name, "your name", 24);
      s.queue.push({ id: s.next++, name, cut: cut.id, barber: who, chair: null, at, mine: true });
      return;
    }
    case "next": {
      const chair = BARBERS.find((b) => b === a.barber);
      if (!chair) throw new DemoError("Please choose a chair.");
      if (s.queue.some((q) => q.chair === chair)) throw new DemoError(`Finish ${chair}'s customer first.`);
      const up = waiting(s).find((q) => q.barber === chair || q.barber === ANY);
      if (!up) throw new DemoError(`Nobody is waiting for ${chair} right now.`);
      up.chair = chair;
      return;
    }
    case "finish": {
      const sat = s.queue.find((q) => q.chair === a.barber);
      if (!sat) throw new DemoError("That chair is already empty.");
      s.queue = s.queue.filter((q) => q !== sat);
      s.served += 1;
      s.takings += CUTS.find((c) => c.id === sat.cut)?.price ?? 0;
      return;
    }
    case "leave": {
      const q = find(s.queue, a.id);
      if (q.chair) throw new DemoError("You're already in the chair.");
      s.queue = s.queue.filter((x) => x !== q);
      return;
    }
    case "pause":
      s.open = !s.open;
      return;
  }
  throw new DemoError("Sorry, that didn't work.");
}

function restaurant(s: RestaurantState, a: Input): void {
  switch (a.type) {
    case "book": {
      room(s.bookings);
      const size = Number(a.size);
      if (!Number.isInteger(size) || size < 1 || size > MOST) throw new DemoError(`Please choose how many people, up to ${MOST}.`);
      if (!s.days.includes(String(a.day))) throw new DemoError("Please choose a day.");
      if (typeof a.start !== "number" || !SITTINGS.includes(a.start)) throw new DemoError("Please choose a time.");
      const name = text(a.name, "a name for the booking", 24);
      const note = typeof a.note === "string" ? a.note.replace(/\s+/g, " ").trim().slice(0, 60) : "";
      // Checked again at the moment of saving, so two groups can't get the same table.
      const table = tableFor(s, size, String(a.day), a.start);
      if (!table) throw new DemoError("Sorry, that time was just taken. Please choose another.");
      s.bookings.push({ id: s.next++, name, size, day: String(a.day), start: a.start, table, note, seated: false, mine: true });
      return;
    }
    case "seat": {
      const b = find(s.bookings, a.id);
      b.seated = !b.seated;
      return;
    }
    case "cancel": {
      const b = find(s.bookings, a.id);
      s.bookings = s.bookings.filter((x) => x !== b);
      return;
    }
    case "close": {
      if (!s.days.includes(String(a.day)) || !SITTINGS.includes(a.start as number)) throw new DemoError("Please choose a time.");
      const key = `${String(a.day)}@${String(a.start)}`;
      s.closed = s.closed.includes(key) ? s.closed.filter((k) => k !== key) : [...s.closed, key];
      return;
    }
  }
  throw new DemoError("Sorry, that didn't work.");
}
