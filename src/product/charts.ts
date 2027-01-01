// A patient's treatment plan: reading, working out, approving, sending.
import { createHash, randomInt } from "node:crypto";
import { bill } from "../engine/bill.ts"; import { check, type Fault } from "../engine/check.ts"; import { type Pick as Choice, plan, suggest, tooLong, type Trouble } from "../engine/plan.ts"; import type { Case, Done, Way } from "../engine/types.ts";
import { Oops } from "../server/errors.ts"; import type { Workspace } from "../server/workspace.ts"; import { today } from "../server/zone.ts"; import type { ItemIn, Rules, StandingIn } from "./shapes.ts";

export type Row = { id: string; label: string; benefit_id: string | null; benefit_name: string; rules: string; standing: string; items: string; from_day: string; as_of: string; note: string; message: string; /** "auto" is the way that the program suggests. */ way: "auto" | "soon" | "hand" | "best" | "near" | "own"; chosen: string | null; state: "draft" | "approved" | "accepted" | "closed"; approved_by: string | null; approved_at: string | null; frozen: string | null; code_hash: string | null; code_tries: number; answer: string | null; question: string | null; answered_at: string | null; /** When a dentist first approved it. The database sets it, and it stays. */ finished_at: string | null; created_at: string; updated_at: string };
export type PracticeRow = { id: string; phone: string; sitting: number; pace: number; /** What a year of waiting must save before it is suggested, in cents. */ worth: number };
export type BenefitRow = { id: string; name: string; rules: string; source: string; checked_on: string | null };
export type DentistRow = { id: string; user_id: string; name: string };
export type TreatmentRow = { id: string; name: string; code: string; cls: "A" | "B" | "C" | "N"; fee: number; minutes: number; second: number; gap_low: number; gap_high: number };
export type Ways = { /** The one we suggest. */ pick: Choice; soon: Way; hand: Way; best: Way; /** The cheapest dates found with no wait over 12 months, when the lowest cost waits longer. */ near: Way | null; own: Way | null; sure: boolean; /** The most a cheaper plan could still save. */ gap: number; faults: Fault[] };
export type Sheet = { items: ItemIn[]; way: Way; soon: { patient: number; plan: number }; benefit: string; message: string; label: string; phone: string; practice: string; dentist: string; on: string; asOf: string };

export const practiceOf = (ws: Pick<Workspace, "data">): PracticeRow => ws.data.list<PracticeRow>("practice")[0] ?? ws.data.insert<PracticeRow>("practice", {});
export const caseOf = (r: Row, p: PracticeRow): Case => ({ benefit: JSON.parse(r.rules) as Rules, standing: JSON.parse(r.standing) as StandingIn, items: JSON.parse(r.items) as ItemIn[], from: r.from_day, asOf: r.as_of, pace: p.pace, sitting: p.sitting });

/** The same question has the same answer, so the last few are kept. A large plan can take a second or two to work out. */
const known = new Map<string, ReturnType<typeof plan>>();
function planned(c: Case): ReturnType<typeof plan> { const k = JSON.stringify(c); let v = known.get(k); if (!v) { v = plan(c); if (known.size >= 200) known.delete(known.keys().next().value!); known.set(k, v); } return structuredClone(v); }
/** Works everything out again from what is stored. Nothing here is saved, so the screen can't show an old sum. */
export function work(r: Row, p: PracticeRow): Ways | Trouble | null {
  const c = caseOf(r, p); if (!c.items.length) return null; const got = planned(c); if (!got.ok) return got;
  let own: Way | null = null; if (r.way === "own" && r.chosen) { const done = (JSON.parse(r.chosen) as Done[]).filter((d) => c.items.some((i) => i.id === d.item)); if (done.length === c.items.length) { const now = done.map((d) => { const did = c.items.find((i) => i.id === d.item)!.did; return did ? { item: d.item, start: did.start, finish: did.finish ?? (d.finish < did.start ? did.start : d.finish) } : d; }); own = { done: now, bill: bill(c, now) }; } }
  return { soon: got.soon, hand: got.hand, best: got.best, near: got.near, own, pick: suggest(got, p.worth), sure: got.sure, gap: got.gap, faults: own ? check(c, own.done) : [] };
}
export const chosen = (r: Row, w: Ways): Way => (r.way === "own" ? w.own : r.way === "auto" ? w[w.pick] : w[r.way]) ?? w[w.pick]!;
export const isWays = (w: Ways | Trouble | null): w is Ways => !!w && !("why" in w);

/** Anything that changes the plan ends its approval, the patient's answer and the link's page. The database keeps what was approved: see approvals.ts. */
export const again = { state: "draft", approved_by: null, approved_at: null, frozen: null, answer: null, question: null, answered_at: null } as const;

export function approve(ws: Workspace, r: Row): Row {
  const d = ws.data.list<DentistRow>("dentist", { where: { user_id: ws.userId } })[0];
  if (!d) throw new Oops(403, "Only a dentist of this practice can approve a plan. An owner names the dentists under Settings.", "not_dentist");
  if (r.state !== "draft") throw new Oops(409, "This plan is already approved.");
  const p = practiceOf(ws), w = work(r, p); if (!isWays(w)) throw new Oops(409, w ? "The limits can't all be met. Change them first." : "Add the treatments first.");
  if (r.way === "own" && w.faults.length) throw new Oops(409, "Your own dates break a limit that is set on a treatment. Fix them, or choose another way.");
  const way = chosen(r, w), sheet: Sheet = { items: JSON.parse(r.items), way, soon: { patient: w.soon.bill.patient, plan: w.soon.bill.plan }, benefit: r.benefit_name, message: r.message, label: r.label, phone: p.phone, practice: ws.name, dentist: d.name, on: today(ws), asOf: r.as_of };
  const long = tooLong(w.soon, way).length;
  // The history outlives a deleted plan, so it holds no treatments and no sums. Those are in the approval itself.
  ws.record("plan.approved", r.label, null, { by: d.name, way: r.way, ...(long ? { waitsOverAYear: long } : {}) });
  return ws.data.update<Row>("chart", r.id, { state: "approved", way: "own", chosen: way.done, approved_by: d.name, approved_at: new Date().toISOString(), frozen: sheet });
}
/** For the history: the days, and if a payment was entered. Not which treatment, and not how much. */
const days = (d: ItemIn["did"]) => (d ? { start: d.start, finish: d.finish, paid: d.paid !== null } : null);
/** Records what really happened. The dates of the other visits stay, and the sums are worked out again. */
export function happened(ws: Workspace, r: Row, x: { item: string; start: string | null; finish: string | null; paid: number | null }): Row {
  if (r.state === "draft" || r.state === "closed") throw new Oops(409, "Record visits after a dentist has approved the plan."); const items = JSON.parse(r.items) as ItemIn[], i = items.find((k) => k.id === x.item); if (!i) throw new Oops(404, "That treatment wasn't found.");
  // A day that is saved already is not checked again: after a move to a zone further west it can still be to come.
  const now = today(ws), old = i.did ?? null;
  if (x.start && x.start !== old?.start && x.start > now) throw new Oops(400, "That day hasn't come yet."); if (x.finish && x.finish !== old?.finish && x.finish > now) throw new Oops(400, "The last visit hasn't come yet. Leave its day empty until it is done."); if (x.finish && x.start && x.finish < x.start) throw new Oops(400, "The finish can't be before the start.");
  if (x.paid !== null && !x.finish) throw new Oops(400, "The plan pays after the treatment is finished. Give the day first."); if (x.paid !== null && x.paid > i.fee) throw new Oops(400, "The plan can't pay more than the fee.");
  i.did = x.start ? { start: x.start, finish: i.second ? x.finish : (x.finish ?? x.start), paid: x.paid } : null;
  const done = (JSON.parse(r.chosen!) as Done[]).map((d) => (d.item === i.id && i.did ? { item: d.item, start: i.did.start, finish: i.did.finish ?? (d.finish < i.did.start ? i.did.start : d.finish) } : d)), next = { ...r, items: JSON.stringify(items), chosen: JSON.stringify(done) }, c = caseOf(next, practiceOf(ws)), sheet = JSON.parse(r.frozen!) as Sheet;
  ws.record("visit.recorded", r.label, days(old), days(i.did)); return ws.data.update<Row>("chart", r.id, { items, chosen: done, frozen: { ...sheet, items, way: { done, bill: bill(c, done) } } });
}
/** Plans what is left from a new first day. A dentist has to approve it again. */
export function rest(ws: Workspace, r: Row, from: string): Row { if (from < r.as_of) throw new Oops(400, "That is before the day the benefits were checked."); ws.record("plan.again", r.label); return ws.data.update<Row>("chart", r.id, { ...again, way: "auto", chosen: null, from_day: from }); }
const secret = (id: string, code: string) => createHash("sha256").update(`${id}:${code}`).digest("hex");
/** A code to tell the patient in the office. Only its hash is kept. */
export function newCode(ws: Workspace, r: Row): string {
  if (r.state === "closed") throw new Oops(409, "This plan is closed."); if (!r.frozen) throw new Oops(409, "A dentist has to approve the plan before a patient can see it."); const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  ws.data.update("chart", r.id, { code_hash: secret(r.id, code), code_tries: 0 }); ws.record("code.made", r.label); return code;
}
export const TRIES = 8;
/** The second check on a link: the address alone shows nothing about a patient. */
export function pass(r: Row, code: string, update: (c: Partial<Row>) => unknown): Sheet {
  if (!r.code_hash || !r.frozen) throw new Oops(404, "This plan was changed. Ask the practice for a new one.", "link_gone");
  if (r.code_tries >= TRIES) throw new Oops(423, "Too many wrong codes. Call the practice for a new one.", "locked");
  if (secret(r.id, code) !== r.code_hash) { update({ code_tries: r.code_tries + 1 }); throw new Oops(403, "That code isn't right. Check the paper from the practice.", "wrong_code"); }
  if (r.code_tries) update({ code_tries: 0 }); return JSON.parse(r.frozen) as Sheet;
}
