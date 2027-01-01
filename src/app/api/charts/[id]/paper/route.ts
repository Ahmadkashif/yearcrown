import type { Row, Sheet } from "@/product/charts"; import { endedOf } from "@/product/approvals"; import { paper } from "@/product/paper"; import { api } from "@/server/api"; import type { Workspace } from "@/server/workspace"; import { dayOf } from "@/server/zone"; import { Oops } from "@/server/errors"; import { download } from "@/server/api";
/** A page that a dentist approved before the plan was changed. It says so at the top, so nobody takes it for the plan of today. */
async function earlier(ws: Workspace, chart: string, id: string, visits: boolean) {
  const r = ws.data.get<Row>("chart", chart, "That plan"), a = endedOf(ws.data, r.id).find((x) => x.id === id); if (!a) throw new Oops(404, "That earlier plan wasn't found.");
  const day = dayOf(ws, a.ended_at!); return download(await paper(JSON.parse(visits ? a.last! : a.sheet) as Sheet, true, day), `earlier-plan-${r.label.replace(/[^\w-]+/g, "-")}-${dayOf(ws, a.approved_at)}.pdf`, "application/pdf");
}
export const GET = api(async ({ ws, params, req }) => { const q = new URL(req.url).searchParams, before = q.get("before"); if (before) return earlier(ws, params.id, before, q.get("with") === "visits");
  const office = q.get("for") === "office", r = ws.data.get<Row>("chart", params.id, "That plan"); if (!r.frozen) throw new Oops(409, "A dentist has to approve the plan before it is printed."); return download(await paper(JSON.parse(r.frozen) as Sheet, office), `${office ? "office-copy" : "treatment-plan"}-${r.label.replace(/[^\w-]+/g, "-")}.pdf`, "application/pdf"); });
