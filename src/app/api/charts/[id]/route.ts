import { again, type BenefitRow, isWays, practiceOf, type Row, work } from "@/product/charts"; import { APPROVED } from "@/product/words"; import { assertCanDelete } from "@/product/finished"; import { ChartChange } from "@/product/shapes"; import { api } from "@/server/api"; import { Oops } from "@/server/errors"; import { stopShare } from "@/server/share";
export const GET = api(({ ws, params }) => { const { code_hash: _, ...chart } = ws.data.get<Row>("chart", params.id, "That plan"); return { chart, work: work(chart as Row, practiceOf(ws)) }; });
export const PATCH = api(async ({ ws, params, body }) => {
  const old = ws.data.get<Row>("chart", params.id, "That plan"), { benefitId, ...x } = await body(ChartChange); if ((x.as_of ?? old.as_of) > (x.from_day ?? old.from_day)) throw new Oops(400, "The first visit can't be before the day the benefits were checked.");
  // A note for the office changes nothing that a dentist approved.
  const only = Object.keys(x).every((k) => k === "note") && !benefitId, change: Record<string, unknown> = { ...x, ...(only ? {} : again) };
  if (benefitId) { const b = ws.data.get<BenefitRow>("benefit", benefitId, "That benefit plan"); Object.assign(change, { benefit_id: b.id, benefit_name: b.name, rules: b.rules }); }
  if (x.items) { const before = new Map((JSON.parse(old.items) as { id: string; did?: unknown }[]).map((i) => [i.id, i.did ?? null])); change.items = x.items.map((i) => ({ ...i, did: before.get(i.id) ?? null })); if (!x.way) Object.assign(change, { way: "auto", chosen: null }); } if (x.way) change.chosen = null;
  const row = ws.data.update<Row>("chart", old.id, change); ws.record(old.state !== "draft" && !only ? "plan.changed.after.approval" : "plan.changed", row.label); const w = work(row, practiceOf(ws)); return { ok: true, fits: isWays(w) };
});
/** Once a dentist has approved a plan, only an owner can delete it. Its earlier approvals go with it. */
export const DELETE = api(({ ws, params }) => { assertCanDelete(ws, ws.data.get<Row>("chart", params.id, "That plan"), APPROVED); stopShare(ws, "chart", params.id); ws.record("plan.removed", ws.data.remove<Row>("chart", params.id, "That plan").label); });
