// Money, dates and reasons in the words the desk and the patient use. Safe in the browser.
import type { Line } from "../engine/types.ts"; import type { Fault } from "../engine/check.ts"; import type { ItemIn } from "./shapes.ts";
export const usd = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: c % 100 ? 2 : 0 });
export const day = (d: string, long = false) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", weekday: long ? "long" : undefined, month: long ? "long" : "short", day: "numeric", year: "numeric" });
export const CLASS = { A: "Preventive", B: "Basic", C: "Major", N: "Not covered" } as const;
export const WHY: Record<Line["why"], string> = { none: "", max: "The yearly maximum is used up", waiting: "Still in the waiting period", "too-soon": "Too soon since the last one", ended: "After the coverage ends", "not-covered": "Not covered by the plan" };
export const nameOf = (i: Pick<ItemIn, "name" | "tooth">) => (i.tooth ? `${i.name} (${/^\d+$/.test(i.tooth) ? "tooth " : ""}${i.tooth})` : i.name);
export function faultText(f: Fault, items: ItemIn[]): string {
  const of = (id?: string) => { const i = items.find((x) => x.id === id); return i ? nameOf(i) : "A treatment"; }, n = of(f.item);
  return { missing: `${n} has no day.`, early: `${n} is before the first day of this plan.`, closed: `${n} is on a weekend or a holiday.`, gap: `${n}: the two visits are too close or too far apart.`, late: `${n} is after the last day the dentist gave.`, order: `${n} is too soon after ${of(f.other)}.`, apart: `${n} and ${of(f.other)} should be in the same visit.`, full: `The visit with ${n} is longer than you allow.`, pace: `The visit with ${n} is too close to the one before.` }[f.kind];
}
/** Visits by day, with what happens in each. */
export type Stop = { day: string; parts: { item: ItemIn; part: "all" | "first" | "last"; line?: Line }[]; patient: number; plan: number };
export function stops(items: ItemIn[], way: { done: { item: string; start: string; finish: string }[]; bill: { lines: Line[] } }): Stop[] {
  const by = new Map<string, Stop>(), put = (d: string, item: ItemIn, part: "all" | "first" | "last", line?: Line) => { const s = by.get(d) ?? { day: d, parts: [], patient: 0, plan: 0 }; s.parts.push({ item, part, line }); if (line) { s.patient += line.patient; s.plan += line.plan; } by.set(d, s); };
  for (const i of items) { const d = way.done.find((x) => x.item === i.id), l = way.bill.lines.find((x) => x.item === i.id); if (!d || !l) continue; if (i.second) { put(d.start, i, "first", l.day === d.start && d.start !== d.finish ? l : undefined); put(d.finish, i, "last", l.day === d.finish ? l : undefined); } else put(d.start, i, "all", l); }
  return [...by.values()].sort((a, b) => a.day.localeCompare(b.day));
}
export const partText = (p: Stop["parts"][0]) => nameOf(p.item) + (p.part === "first" ? ", first visit" : p.part === "last" ? ", second visit" : "");
/** Said wherever the office works with dates. */
export const CLAIMS = "A claim must carry the day the work was really done. This plan changes when visits happen, never what is written on a claim. If a visit moves, enter the real day and the sums are worked out again.";
/** Why only an owner can delete a plan. */
export const APPROVED = "A dentist approved this plan.";
export const ESTIMATE = "These sums are estimates, not a promise. The insurance decides what it pays when it gets the claim. If it pays less, you owe the difference.";
