// What the plan pays and what the patient pays, for treatments on known days.
import { yearOf } from "./days.ts";
import type { Benefit, Bill, Case, Done, Item, Line, Standing, Year } from "./types.ts";

export const countedDay = (d: Done, b: Benefit) => (b.counts === "start" ? d.start : d.finish);
/** Claims are worked out in the order of the day that counts. On one day, in the order of the list. */
export function bill(c: Pick<Case, "benefit" | "standing" | "items" | "from" | "asOf">, done: Done[]): Bill {
  const b: Benefit = c.benefit, s: Standing = c.standing, item = new Map<string, Item>(c.items.map((i) => [i.id, i])), place = new Map(c.items.map((i, k) => [i.id, k]));
  const thisYear = yearOf(c.asOf ?? c.from, b.starts), years = new Map<string, { plan: number; patient: number; used: number; ded: number; max: number | null }>(), lines: Line[] = [];
  const at = (y: string) => { let v = years.get(y); if (!v) { const first = y === thisYear, second = Number(y.slice(0, 4)) === Number(thisYear.slice(0, 4)) + 1; years.set(y, (v = { plan: 0, patient: 0, used: first ? s.used : 0, ded: first ? s.deductibleMet : 0, max: b.max === null ? null : b.max + (second ? s.carry : 0) })); } return v; };
  at(thisYear);
  for (const d of [...done].sort((x, y) => countedDay(x, b).localeCompare(countedDay(y, b)) || place.get(x.item)! - place.get(y.item)!)) {
    const i = item.get(d.item)!, day = countedDay(d, b), year = yearOf(day, b.starts), y = at(year); let plan = 0, deductible = 0, why: Line["why"] = "none";
    if (i.cls === "N") why = "not-covered"; else if (s.ends && day > s.ends) why = "ended"; else if (s.waits[i.cls] && day < s.waits[i.cls]!) why = "waiting"; else if (i.paidFrom && day < i.paidFrom) why = "too-soon";
    else {
      const allow = Math.min(i.allow, i.fee); if (b.deductibleOn.includes(i.cls)) { deductible = Math.min(allow, Math.max(0, b.deductible - y.ded)); y.ded += deductible; }
      plan = Math.round(((allow - deductible) * b.pays[i.cls]) / 100);
      if (y.max !== null && !b.outside.includes(i.cls)) { const left = Math.max(0, y.max - y.used); if (plan > left) { plan = left; why = "max"; } y.used += plan; }
    }
    // A real payment replaces the estimate, and uses up the maximum in its place.
    const paid = i.did?.finish ? i.did.paid : null;
    if (paid !== null && paid !== undefined) { if (i.cls !== "N" && !b.outside.includes(i.cls)) y.used += paid - plan; plan = paid; why = "none"; }
    y.plan += plan; y.patient += i.fee - plan; lines.push({ item: i.id, day, year, plan, patient: i.fee - plan, deductible, why });
  }
  const list: Year[] = [...years].sort((x, y) => x[0].localeCompare(y[0])).map(([from, y]) => ({ from, plan: y.plan, patient: y.patient, left: y.max === null ? null : Math.max(0, y.max - y.used) }));
  return { lines, years: list, plan: list.reduce((n, y) => n + y.plan, 0), patient: list.reduce((n, y) => n + y.patient, 0) };
}
