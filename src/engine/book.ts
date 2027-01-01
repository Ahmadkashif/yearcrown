// Puts treatments on days: working days, room in the visit, days between visits, the dentist's order and limits.
import { iso, num, works } from "./days.ts";
import type { Case, Done, Item } from "./types.ts";

export const FAR = 3 * 366;
export type Unit = { items: Item[]; key: string };
/** Treatments that share a visit are booked as one. */
export function units(items: Item[]): Unit[] {
  const out: Unit[] = [], by = new Map<string, Unit>();
  for (const i of items) { const had = i.together ? by.get(i.together) : undefined; if (had) had.items.push(i); else { const u = { items: [i], key: i.id }; out.push(u); if (i.together) by.set(i.together, u); } }
  return out;
}
/** Units in an order where everything that must come first does. Null when the order goes round in a circle. */
export function ordered(list: Unit[], rank: (u: Unit) => number): Unit[] | null {
  const home = new Map(list.flatMap((u) => u.items.map((i) => [i.id, u] as const))), left = new Set(list), out: Unit[] = [];
  while (left.size) { const ready = [...left].filter((u) => u.items.every((i) => i.after.every((a) => { const h = home.get(a.id); return !h || (h !== u && !left.has(h)); }))); if (!ready.length) return null; ready.sort((a, b) => rank(a) - rank(b)); out.push(ready[0]); left.delete(ready[0]); }
  return out;
}
/** Books every unit on the first days that fit. `release` holds back the day that counts. Null when a date set by the dentist can't be met. */
export function book(c: Case, order: Unit[], release: Map<string, number>): Done[] | null {
  const from = num(c.from), load = new Map<number, number>(), done = new Map<string, { s: number; f: number }>(), startCounts = c.benefit.counts === "start";
  for (const i of c.items) if (i.did) { const s = num(i.did.start); load.set(s, (load.get(s) ?? 0) + i.minutes); if (i.did.finish) { const f = num(i.did.finish); done.set(i.id, { s, f }); if (i.second) load.set(f, (load.get(f) ?? 0) + i.second); } }
  const fits = (d: number, m: number, more: number | null) => { if (!works(d)) return false; const had = load.get(d); if (had !== undefined) return had + m <= c.sitting; for (const v of load.keys()) if (Math.abs(v - d) < c.pace) return false; return more === null || more === d || Math.abs(more - d) >= c.pace; };
  for (const u of order) {
    if (u.items.every((i) => i.did?.finish)) continue;
    // Begun but not finished: only the second visit is still to be booked.
    if (u.items.some((i) => i.did)) {
      for (const i of u.items) { if (i.did?.finish) continue; const s = i.did ? num(i.did.start) : from; let f = Math.max(from, s + (i.second ? i.gap[0] : 0), startCounts ? 0 : (release.get(i.id) ?? 0)); while (f <= from + FAR && !fits(f, i.second || i.minutes, null)) f++; if (f > from + FAR) return null; load.set(f, (load.get(f) ?? 0) + (i.second || i.minutes)); done.set(i.id, { s: i.did ? s : f, f }); }
      continue;
    }
    let s = from; const due = Math.min(...u.items.map((i) => (i.need !== "can" && i.by ? num(i.by) : Infinity)));
    for (const i of u.items) { const r = release.get(i.id) ?? 0; s = Math.max(s, startCounts || !i.second ? r : r - i.gap[1]); for (const a of i.after) { const p = done.get(a.id); if (p) s = Math.max(s, p.f + a.days); } }
    const two = u.items.filter((i) => i.second), first = u.items.reduce((n, i) => n + i.minutes, 0), last = two.reduce((n, i) => n + i.second, 0); let f = 0, ok = false;
    for (; s <= from + FAR && s <= due; s++) {
      if (!fits(s, first, null)) continue; if (!two.length) { ok = true; break; }
      const low = Math.max(s + Math.max(...two.map((i) => i.gap[0])), startCounts ? 0 : Math.max(...two.map((i) => release.get(i.id) ?? 0))), high = Math.min(due, s + Math.min(...two.map((i) => i.gap[1])));
      for (f = low; f <= high; f++) if (fits(f, last, s)) { ok = true; break; } if (ok) break;
    }
    if (!ok) return null; load.set(s, (load.get(s) ?? 0) + first); if (two.length) load.set(f, (load.get(f) ?? 0) + last);
    for (const i of u.items) done.set(i.id, { s, f: i.second ? f : s });
  }
  return c.items.map((i) => ({ item: i.id, start: iso(done.get(i.id)!.s), finish: iso(done.get(i.id)!.f) }));
}
