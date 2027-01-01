import { stops, day as said, partText } from "./words.ts"; import type { Sheet } from "./charts.ts"; import type { Scoped } from "../server/scoped.ts"; import type { Workspace } from "../server/workspace.ts"; import { dayOf } from "../server/zone.ts";

/** One approval of a plan. The database writes it (see 0100_yearcrown.sql), so no change to a plan can lose it. */
export type Approval = { id: string; chart_id: string; /** The page as the dentist approved it. */ sheet: string; approved_by: string; approved_at: string; answer: string | null; question: string | null; answered_at: string | null; /** The page as it stood when a change ended the approval, with the visits that had taken place. */ last: string | null; ended_at: string | null };
/** The approvals that a change has ended, newest first. */
export const endedOf = (d: Scoped, chart: string) => d.list<Approval>("approval", { where: { chart_id: chart }, order: "approved_at", desc: true }).filter((a) => a.ended_at);

export type Before = { id: string; by: string; on: string; ended: string; patient: number; plan: number; visits: { day: string; what: string }[]; answer: string; question: string; /** Visits were recorded before it ended, so there is a second page. */ moved: boolean };
/** What the plan's page shows of each one. */
export const approvedBefore = (ws: Workspace, chart: string): Before[] => endedOf(ws.data, chart).map((a) => {
  const s = JSON.parse(a.sheet) as Sheet, on = (at: string) => said(dayOf(ws, at)), when = a.answered_at ? on(a.answered_at) : "";
  return { id: a.id, by: a.approved_by, on: on(a.approved_at), ended: on(a.ended_at!), patient: s.way.bill.patient, plan: s.way.bill.plan, visits: stops(s.items, s.way).map((v) => ({ day: said(v.day), what: v.parts.map(partText).join(", ") })), answer: a.answer === "yes" ? `The patient said yes on ${when}.` : a.answer === "question" ? `The patient asked a question on ${when}.` : "The patient had not answered.", question: a.question ?? "", moved: a.last !== a.sheet };
});
