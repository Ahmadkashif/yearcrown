// Finds the visit plan that costs the patient least, inside the dentist's limits.
import { bill, countedDay } from "./bill.ts";
import { book, ordered, units, type Unit } from "./book.ts";
import { iso, nextYear, num, works, yearOf } from "./days.ts";
import type { Case, Done, Item, Way } from "./types.ts";

export type Plan = { soon: Way; hand: Way; best: Way; /** The cheapest dates found on which nothing waits more than 12 months. Null when that is one of the other ways. */ near: Way | null;
  /** False when a cheaper plan could exist. */ sure: boolean; /** The most, in cents, that such a plan could save. */ gap: number; tried: number };
export type Trouble = { ok: false; why: "circle" | "dates"; items: string[] };
/** Limits on the search, shared among the treatments. Past them it stops and says how much a cheaper plan could still save. */
const STEPS = 100000, WAYS = 3000, ORDERS = 24, MADE = 6000;

/** Days on which what the plan pays can change: a new benefit year, the end of a waiting period or a frequency limit. */
export function turns(c: Case, years = 2): string[] {
  let y = yearOf(c.from, c.benefit.starts); const out = new Set([c.from]);
  for (let k = 0; k < years; k++) out.add((y = nextYear(y)));
  const end = nextYear(y); for (const d of [c.standing.waits.A, c.standing.waits.B, c.standing.waits.C, ...c.items.map((i) => i.paidFrom)]) if (d && d > c.from && d < end) out.add(d);
  return [...out].sort();
}
const rank = (c: Case, release: Map<string, number>) => (u: Unit) => Math.min(...u.items.map((i) => (i.need === "now" ? -1e9 : 0) + Math.max(release.get(i.id) ?? 0, num(c.from)) * 100 + (i.need === "by" ? -50 : 0) + c.items.indexOf(i) / 100));
/** Urgent treatments, and whatever must come before them, are never held back for money. */
export function urgent(items: Item[]): Set<string> {
  const by = new Map(items.map((i) => [i.id, i])), out = new Set<string>(), add = (id: string) => { const i = by.get(id); if (!i || out.has(id)) return; out.add(id); i.after.forEach((a) => add(a.id)); if (i.together) items.filter((j) => j.together === i.together).forEach((j) => add(j.id)); };
  items.filter((i) => i.need === "now").forEach((i) => add(i.id)); return out;
}

export function plan(c: Case): ({ ok: true } & Plan) | Trouble {
  const list = units(c.items), none = new Map<string, number>(), hot = urgent(c.items); if (!ordered(list, () => 0)) return { ok: false, why: "circle", items: c.items.filter((i) => i.after.length).map((i) => i.id) };
  // The order keeps urgent work and what it needs ahead of everything else, so that nothing that can wait takes its place.
  // `leads` are treatments whose claims should come first in their year, so that the deductible is taken from them.
  const price = (i: Item) => `${i.cls === "N" ? 0 : c.benefit.pays[i.cls]} ${i.cls !== "N" && c.benefit.outside.includes(i.cls)}`, open = (i: Item) => i.cls !== "N" && c.benefit.deductibleOn.includes(i.cls), place = new Map(c.items.map((i, k) => [i.id, k]));
  const needs = new Map(c.items.map((i) => [i.id, before(c.items, i.id)]));
  const make = (release: Map<string, number>, leads: string[] = []): Way | null => {
    const front = new Set(leads.flatMap((l) => [l, ...needs.get(l)!])); let hold = release, way: Way | null = null;
    for (let n = 0; n < 5; n++) {
      const r = rank(c, hold), order = ordered(list, (u) => (u.items.some((i) => hot.has(i.id)) ? -2e9 : u.items.some((i) => front.has(i.id)) ? -1e9 : 0) + r(u)), done = order && book(c, order, hold); if (!done) return way; way = { done, bill: bill(c, done) }; if (!leads.length) return way;
      const day = new Map(done.map((d) => [d.item, countedDay(d, c.benefit)])), next = new Map(hold); let moved = false;
      leads.forEach((l, k) => { const at = day.get(l)!, y = yearOf(at, c.benefit.starts); for (const i of c.items) { const d = day.get(i.id)!; if (i.id === l || i.did || hot.has(i.id) || !open(i) || leads.indexOf(i.id) >= 0 && leads.indexOf(i.id) < k || needs.get(l)!.has(i.id) || yearOf(d, c.benefit.starts) !== y) continue; if (d < at || (d === at && place.get(i.id)! < place.get(l)!)) { next.set(i.id, num(at) + 1); moved = true; } } });
      if (!moved) return way; hold = next;
    } return way;
  };
  const soon = make(none); if (!soon) return { ok: false, why: "dates", items: c.items.filter((i) => i.need !== "can" && i.by).map((i) => i.id) };
  const hand = byHand(c, soon, hot, make), days = turns(c), free = list.filter((u) => !u.items.some((i) => hot.has(i.id) || i.did));

  // The most the plan could still pay. It never says less than the truth, so nothing cheaper is skipped.
  const b = c.benefit, yearAt = days.map((d) => yearOf(d, b.starts)), first = yearOf(c.asOf ?? c.from, b.starts), low = Math.min(...b.deductibleOn.filter((k) => k !== "N").map((k) => b.pays[k as "A"]), 100);
  const room = (y: string) => (b.max === null ? Infinity : Math.max(0, b.max + (y === nextYear(first) ? c.standing.carry : 0) - (y === first ? c.standing.used : 0)));
  const owed = (y: string) => Math.max(0, b.deductible - (y === first ? c.standing.deductibleMet : 0));
  const full = (i: Item) => (i.cls === "N" ? 0 : (Math.min(i.allow, i.fee) * b.pays[i.cls]) / 100), dayOf = new Map(soon.done.map((d) => [d.item, countedDay(d, b)]));
  const paidAt = (i: Item, k: number) => { const end = days[k + 1] ?? "9999"; return i.cls === "N" || (c.standing.waits[i.cls] && end <= c.standing.waits[i.cls]!) || (i.paidFrom && end <= i.paidFrom) || (c.standing.ends && days[k] > c.standing.ends) ? 0 : full(i); };
  type Sum = Map<string, { in: number; out: number; ded: number }>;
  const put = (s: Sum, i: Item, y: string, pay: number): Sum => { const n = new Map(s), v = { ...(n.get(y) ?? { in: 0, out: 0, ded: 0 }) }; if (i.cls !== "N" && b.outside.includes(i.cls)) v.out += pay; else v.in += pay; if (pay && b.deductibleOn.includes(i.cls)) v.ded += Math.min(i.allow, i.fee); n.set(y, v); return n; };
  const last = [...new Set(yearAt)];
  // `rest` is what the treatments not yet placed could bring: first those that use up the maximum, then those that don't.
  const most = (s: Sum, rest: [number, number]) => { let sum = rest[1], left = 0; for (const y of new Set([...last, ...s.keys()])) { const v = s.get(y) ?? { in: 0, out: 0, ded: 0 }, all = Math.max(0, v.in + v.out - (Math.min(owed(y), v.ded) * low) / 100), counted = Math.max(0, all - v.out), paid = Math.min(room(y), counted); sum += paid + Math.min(v.out, all); left += room(y) - paid; } return sum + Math.min(rest[0], left); };
  let start: Sum = new Map(); for (const u of list) if (!free.includes(u)) for (const i of u.items) start = put(start, i, yearOf(dayOf.get(i.id)!, b.starts), Math.max(full(i), i.did?.paid ?? 0));
  // The dearest treatments decide the most, so they are placed first.
  const todo = [...free].sort((x, y) => y.items.reduce((n, i) => n + full(i), 0) - x.items.reduce((n, i) => n + full(i), 0)), out = (i: Item) => i.cls !== "N" && b.outside.includes(i.cls), later = (k: number, o: boolean) => todo.slice(k).reduce((n, u) => n + u.items.reduce((m, i) => m + (out(i) === o ? full(i) : 0), 0), 0), rest = [...todo.map((_, k): [number, number] => [later(k, false), later(k, true)]), [0, 0] as [number, number]];

  // What one benefit year pays for each choice of the claims that come first. Only those that the deductible is taken from matter.
  type Slot = { i: Item; at: string | null };
  const orders = (y: string, slots: Slot[]): { pay: number; leads: string[] }[] => {
    const got: { pay: number; leads: string[] }[] = [], can = slots.filter((s) => open(s.i)), sums = (cut: Map<string, number>) => { let inside = 0, free = 0; for (const { i } of slots) { const v = i.did?.finish && i.did.paid != null ? i.did.paid : Math.round(((Math.min(i.allow, i.fee) - (cut.get(i.id) ?? 0)) * b.pays[i.cls as "A"]) / 100); if (out(i)) free += v; else inside += v; } return Math.min(room(y), inside) + free; };
    const first = (s: Slot, left: Slot[]) => !left.some((o) => o !== s && (needs.get(s.i.id)!.has(o.i.id) || (o.at && (s.at ? o.at < s.at : early(s.i) + c.pace > num(o.at) && !(early(s.i) <= num(o.at) && place.get(s.i.id)! < place.get(o.i.id)!)))));
    const walk = (left: Slot[], ded: number, cut: Map<string, number>, leads: string[]) => { if (ded <= 0 || !left.length || got.length > 400) { got.push({ pay: sums(cut), leads }); return; } const seen = new Set<string>(); for (const s of left) { const a = Math.min(s.i.allow, s.i.fee), k = `${price(s.i)} ${Math.min(a, ded)}`; if (!first(s, left)) continue; if (a >= ded && seen.has(k) && s.at) continue; seen.add(k); walk(left.filter((o) => o !== s), ded - a, new Map(cut).set(s.i.id, Math.min(a, ded)), s.at ? leads : [...leads, s.i.id]); } };
    if (new Set(can.map((s) => price(s.i))).size < 2) { const cut = new Map<string, number>(); let ded = owed(y); for (const s of can) { const x = Math.min(ded, s.i.allow, s.i.fee); cut.set(s.i.id, x); ded -= x; } return [{ pay: sums(cut), leads: [] }]; }
    walk(can, owed(y), new Map(), []); return got.sort((x, z) => z.pay - x.pay);
  };
  // The first day on which a treatment could count, from healing times and the days between visits alone.
  const start1 = new Map<string, number>(), early = (i: Item): number => { let s = start1.get(i.id); if (s === undefined) { s = num(c.from); for (const a of i.after) { const p = c.items.find((x) => x.id === a.id); if (p) s = Math.max(s, (hot.has(p.id) || p.did ? num(soon.done.find((d) => d.item === p.id)!.finish) : early(p) + (b.counts === "start" && p.second ? p.gap[0] : 0)) + a.days); } start1.set(i.id, s); } return s + (b.counts === "finish" && i.second ? i.gap[0] : 0); };
  const held = c.items.filter((i) => !free.some((u) => u.items.includes(i))).map((i) => ({ i, at: dayOf.get(i.id)! }));
  const pays = (i: Item, d: string) => i.cls !== "N" && !(c.standing.waits[i.cls] && d < c.standing.waits[i.cls]!) && !(i.paidFrom && d < i.paidFrom) && !(c.standing.ends && d > c.standing.ends);
  let tried = 0;
  // Two treatments that differ in nothing but the tooth can trade places, so only one of the two ways is tried.
  const same = (u: Unit) => { const i = u.items[0]; return u.items.length > 1 || i.after.length || c.items.some((x) => x.after.some((a) => a.id === i.id)) ? i.id : JSON.stringify([i.cls, i.fee, i.allow, i.paidFrom, i.minutes, i.second, i.gap, i.need, i.by]); };
  const twin = todo.map((u, k) => k > 0 && same(u) === same(todo[k - 1]));
  /** Is there a working day left in this stretch before the dentist's last day? */
  const reach = (i: Item, t: number) => { if (i.need !== "by" || !i.by) return true; for (let n = Math.max(num(days[t]), early(i)); n <= num(i.by); n++) if (works(n)) return true; return false; };
  /** The cheapest plan that `fits`, and the most that a plan we couldn't book might still save. */
  const seek = (start0: Way, fits: (w: Way) => boolean): { way: Way; gap: number } => {
    let best = start0, lead: string[] = [], made = 0, steps = 0, count = 0, top = 0; const release = new Map<string, number>(), at = new Map<string, number>();
    const take = (w: Way | null, l: string[]) => { if (w && w.bill.patient < best.bill.patient && fits(w)) { best = w; lead = l; } };
    const leaf = () => {
      count++; made++; const w = make(release); take(w, []);
      const years = new Map<string, Slot[]>(), add = (y: string, s: Slot) => years.set(y, [...(years.get(y) ?? []), s]); for (const h of held) if (pays(h.i, h.at) || h.i.did?.paid) add(yearOf(h.at, b.starts), h); for (const u of todo) for (const i of u.items) if (paidAt(i, at.get(i.id)!) > 0) add(yearAt[at.get(i.id)!], { i, at: null });
      let all: { pay: number; leads: string[] }[] = [{ pay: 0, leads: [] }]; for (const [y, slots] of years) { const o = orders(y, slots); all = all.flatMap((x) => o.map((z) => ({ pay: x.pay + z.pay, leads: [...x.leads, ...z.leads] }))).sort((x, z) => z.pay - x.pay).slice(0, 60); }
      let n = 0; for (const o of all) { if (o.pay <= best.bill.plan) break; if (!o.leads.length) continue; if (n++ >= ORDERS) break; made++; take(make(release, o.leads), o.leads); } top = Math.max(top, all[0].pay);
    };
    const go = (k: number, s: Sum) => {
      if (++steps > STEPS / c.items.length || count >= WAYS || made >= MADE / c.items.length) { top = Math.max(top, most(s, rest[k])); return; } if (most(s, rest[k]) <= best.bill.plan + 0.5) return;
      if (k === todo.length) return leaf();
      for (let t = twin[k] ? at.get(todo[k - 1].items[0].id)! : 0; t < days.length; t++) { const u = todo[k]; if (u.items.some((i) => !reach(i, t))) break; if (t < days.length - 1 && u.items.some((i) => early(i) >= num(days[t + 1]))) continue; let n = s; for (const i of u.items) { n = put(n, i, yearAt[t], paidAt(i, t)); release.set(i.id, num(days[t])); at.set(i.id, t); } go(k + 1, n); u.items.forEach((i) => release.delete(i.id)); }
    };
    go(0, start); tried += count;
    // Of plans that cost the same, take the one with less waiting.
    for (let moved = true; moved; ) { moved = false; for (const u of free) { const on = new Map(best.done.map((d) => [d.item, countedDay(d, b)])), hold = new Map(c.items.filter((i) => !hot.has(i.id) && !u.items.includes(i)).map((i) => [i.id, num([...days].reverse().find((d) => d <= on.get(i.id)!) ?? c.from)])), w = make(hold, lead); if (w && fits(w) && w.bill.patient <= best.bill.patient && wait(w) < wait(best)) { best = w; moved = true; } } }
    return { way: snug(c, best, hot), gap: Math.max(0, Math.round(top - best.bill.plan)) };
  };
  const { way: best, gap } = seek(hand.bill.patient < soon.bill.patient ? hand : soon, () => true), brief = (w: Way) => !tooLong(soon, w).length;
  let near: Way | null = null; if (!brief(best)) { const from = brief(hand) && hand.bill.patient < soon.bill.patient ? hand : soon, got = seek(from, brief).way; if (got.bill.patient < from.bill.patient) near = got; }
  return { ok: true, soon, hand, best, near, sure: gap === 0, gap, tried };
}
/** Everything that has to be finished before a treatment. */
function before(items: Item[], id: string): Set<string> { const out = new Set<string>(), add = (x: string) => items.find((i) => i.id === x)?.after.forEach((a) => { if (!out.has(a.id)) { out.add(a.id); add(a.id); } }); add(id); return out; }
/** Treatments that end more than 12 months after the day they would end when nothing waits. */
export const tooLong = (soon: { done: Done[] }, w: { done: Done[] }): string[] => { const was = new Map(soon.done.map((d) => [d.item, d.finish])); return w.done.filter((d) => was.has(d.item) && d.finish > nextYear(was.get(d.item)!)).map((d) => d.item); };
/** A first visit that waits for a finish in another year moves up to it, so that nobody wears a temporary crown longer than needed. */
function snug(c: Case, w: Way, hot: Set<string>): Way {
  let out = w;
  for (const day of [...new Set(w.done.map((d) => d.start))]) {
    const group = c.items.filter((i) => out.done.find((d) => d.item === i.id)!.start === day), finish = out.done.find((d) => d.item === group[0]?.id)?.finish;
    if (!group.length || !finish || group.some((i) => !i.second || i.did || hot.has(i.id) || out.done.find((d) => d.item === i.id)!.finish !== finish) || out.done.some((d) => d.finish === day)) continue;
    const visits = out.done.flatMap((d) => [d.start, d.finish]).filter((d) => d > day).sort(); let n = Math.min(num(finish) - Math.max(...group.map((i) => i.gap[0])), num(visits[0]) - c.pace); while (n > num(day) && !works(n)) n--; if (n <= num(day)) continue;
    const done = out.done.map((d) => (group.some((i) => i.id === d.item) ? { ...d, start: iso(n) } : d)), sums = bill(c, done); if (sums.patient <= out.bill.patient) out = { done, bill: sums };
  }
  return out;
}
export const wait = (w: Way) => w.done.reduce((n, d) => n + num(d.finish), 0);

/** The usual way at the desk: go down the list until the maximum is used up, and leave the rest for next year. */
function byHand(c: Case, soon: Way, hot: Set<string>, make: (r: Map<string, number>) => Way | null): Way {
  const next = num(nextYear(yearOf(c.from, c.benefit.starts))), release = new Map<string, number>(); let full = false;
  for (const l of soon.bill.lines) { if (l.why === "max") full = true; const i = c.items.find((x) => x.id === l.item)!; if (full && !i.did && !hot.has(i.id) && !(i.need === "by" && i.by && num(i.by) < next)) release.set(i.id, next); }
  return (release.size && make(release)) || soon;
}

/** An extra year of waiting has to save the patient at least this much, or it isn't suggested. In cents. A practice can change it. */
export const WAIT_WORTH = 20000;
export const lastDay = (w: { done: Done[] }) => w.done.reduce((m, d) => (d.finish > m ? d.finish : m), "");
export type Pick = "soon" | "hand" | "best" | "near";
/** Which way to suggest. Money alone never holds a treatment back more than 12 months, and a long wait has to be worth it. */
export function suggest(p: { soon: Way; hand: Way; best: Way; near: Way | null }, worth = WAIT_WORTH): Pick {
  const cost = (w: Way) => w.bill.patient + (worth * (Date.parse(lastDay(w)) - Date.parse(lastDay(p.soon)))) / (365 * 864e5);
  return (["best", "near", "hand"] as const).reduce<Pick>((m, k) => { const w = p[k]; return w && !tooLong(p.soon, w).length && cost(w) < cost(p[m]!) ? k : m; }, "soon");
}
