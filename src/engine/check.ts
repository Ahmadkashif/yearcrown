// Looks at finished visit plans. It shares no code with the planner, so that it can catch the planner's mistakes.
import { num, works } from "./days.ts";
import type { Case, Done } from "./types.ts";
export type Fault = { item: string; kind: "missing" | "early" | "closed" | "gap" | "late" | "order" | "apart" | "full" | "pace"; other?: string };
export function check(c: Case, done: Done[]): Fault[] {
  const out: Fault[] = [], of = new Map(done.map((d) => [d.item, d])), load = new Map<string, number>();
  for (const i of c.items) {
    const d = of.get(i.id); if (!d) { out.push({ item: i.id, kind: "missing" }); continue; }
    if (i.did) { load.set(d.start, 0); load.set(d.finish, 0); continue; }
    if (d.start < c.from) out.push({ item: i.id, kind: "early" }); if (!works(num(d.start)) || !works(num(d.finish))) out.push({ item: i.id, kind: "closed" });
    const gap = num(d.finish) - num(d.start); if (i.second ? gap < i.gap[0] || gap > i.gap[1] : gap !== 0) out.push({ item: i.id, kind: "gap" });
    if (i.need !== "can" && i.by && d.finish > i.by) out.push({ item: i.id, kind: "late" });
    for (const a of i.after) { const p = of.get(a.id); if (p && num(d.start) < num(p.finish) + a.days) out.push({ item: i.id, kind: "order", other: a.id }); }
    if (i.together) for (const j of c.items) if (j.id > i.id && j.together === i.together && of.get(j.id) && of.get(j.id)!.start !== d.start) out.push({ item: i.id, kind: "apart", other: j.id });
    load.set(d.start, (load.get(d.start) ?? 0) + i.minutes); if (i.second) load.set(d.finish, (load.get(d.finish) ?? 0) + i.second);
  }
  const days = [...load.keys()].sort(), long = (day: string) => c.items.filter((i) => of.get(i.id)?.start === day || (i.second && of.get(i.id)?.finish === day));
  days.forEach((day, k) => { const here = long(day); if (load.get(day)! > c.sitting && here.length > 1 && !(here[0].together && here.every((i) => i.together === here[0].together))) out.push({ item: here[0].id, kind: "full" }); if (k && here.length && day >= c.from && num(day) - num(days[k - 1]) < c.pace) out.push({ item: here[0].id, kind: "pace" }); });
  return out;
}
