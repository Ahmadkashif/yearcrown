import { STANDING, item } from "@/product/demo"; import type { Person } from "./helpers";
export const rules = { starts: "01-01", max: 150000, outside: [], deductible: 5000, deductibleOn: ["B", "C"], pays: { A: 100, B: 80, C: 50 }, counts: "finish" };
export const benefitOf = (name = "Plan", more = {}) => ({ name, rules: { ...rules, ...more } });
export const treatmentOf = (name = "Crown") => ({ name, cls: "C", fee: 145000, minutes: 60, second: 30, gap_low: 14, gap_high: 42 });
/** A practice with one patient: two crowns and a root canal that can't wait. */
export async function patient(p: Person, items = [item("r", "Root canal, back tooth", "19", { need: "now" }), item("c", "Crown", "19", { after: [{ id: "r", days: 0 }] }), item("d", "Crown", "30")], from = "2027-10-04", more = {}): Promise<string> {
  const { benefit } = await p.ok("POST", "/api/benefits", benefitOf("Plan", more)), { chart } = await p.ok("POST", "/api/charts", { label: "Chart 7", benefitId: benefit.id, standing: STANDING, from_day: from, as_of: "2027-01-01" > from ? from : "2026-12-01" });
  await p.ok("PATCH", `/api/charts/${chart.id}`, { items }); return chart.id;
}
export const dentist = (p: Person) => p.ok("POST", "/api/dentists", { userId: p.userId, name: "Dr. Example", on: true });
export async function approved(p: Person, ...rest: [Parameters<typeof patient>[1]?, string?]): Promise<string> { const id = await patient(p, ...rest); await dentist(p); await p.ok("POST", `/api/charts/${id}/approve`, { agree: true }); return id; }
