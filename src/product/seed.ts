import { db } from "../server/db.ts"; import type { Scoped } from "../server/scoped.ts"; import { bill } from "../engine/bill.ts"; import { plan, suggest } from "../engine/plan.ts"; import type { Done } from "../engine/types.ts";
import { caseOf, practiceOf, type PracticeRow, type Row, type Sheet } from "./charts.ts"; import { BENEFITS, charts, TREATMENTS } from "./demo.ts"; import { today } from "../server/zone.ts";

/** Fills a sample workspace. Every number and chart is made up, and there are no names of patients. */
export function seedSample({ id, data }: { id: string; data: Scoped }) {
  const p: PracticeRow = practiceOf({ data } as never), phone = "(555) 555-0142"; data.update("practice", p.id, { phone });
  for (const t of TREATMENTS) data.insert("treatment", t); const plans = BENEFITS.map((b) => data.insert<{ id: string }>("benefit", { ...b, rules: b.rules }));
  const who = db().prepare("select userId from member where organizationId = ? limit 1").get(id) as { userId: string } | undefined, dentist = "Dr. Sample"; if (who) data.insert("dentist", { user_id: who.userId, name: dentist });
  db().prepare("update organization set name = 'Sample Family Dental' where id = ? and name = 'Sample workspace'").run(id);
  const now = today({ id }), org = db().prepare("select name from organization where id = ?").get(id) as { name: string } | undefined;
  for (const c of charts(now).reverse()) {
    const row = data.insert<Row>("chart", { label: c.label, benefit_id: plans[c.benefit].id, benefit_name: BENEFITS[c.benefit].name, rules: BENEFITS[c.benefit].rules, standing: c.standing, items: c.items, from_day: c.from, as_of: c.asOf, note: c.note, message: c.message }); if (!("ready" in c)) continue;
    const got = plan(caseOf(row, p)); if (!got.ok) throw new Error("The sample plan doesn't work out"); const way = got[suggest(got)]!; let done: Done[] = way.done; const items = c.items;
    if ("first" in c) { const d = done.filter((x) => x.finish <= now).sort((x, y) => x.start.localeCompare(y.start)); for (const x of d) { const i = items.find((k) => k.id === x.item)!, l = way.bill.lines.find((k) => k.item === x.item)!; i.did = { start: x.start, finish: x.finish, paid: Math.max(0, l.plan - 1500) }; } }
    const sheet: Sheet = { items, way: { done, bill: bill({ ...caseOf(row, p), items }, done) }, soon: { patient: got.soon.bill.patient, plan: got.soon.bill.plan }, benefit: row.benefit_name, message: c.message, label: c.label, phone, practice: org?.name ?? "Sample practice", dentist, on: c.asOf, asOf: c.asOf }; done = way.done;
    data.update("chart", row.id, { items, way: "own", chosen: done, state: "first" in c ? "accepted" : "approved", approved_by: dentist, approved_at: c.asOf + "T15:00:00.000Z", frozen: sheet, ...("first" in c ? { answer: "yes", answered_at: c.asOf + "T18:00:00.000Z" } : {}) });
  }
}
