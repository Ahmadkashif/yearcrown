import type { Row } from "@/product/charts"; import { api } from "@/server/api"; import { Oops } from "@/server/errors"; import { stopShare } from "@/server/share";
/** Puts a finished plan away. The patient's link stops with it. */
export const POST = api(({ ws, params }) => { const r = ws.data.get<Row>("chart", params.id, "That plan"); if (r.state !== "approved" && r.state !== "accepted") throw new Oops(409, "Only an approved plan can be closed."); stopShare(ws, "chart", r.id); ws.data.update<Row>("chart", r.id, { state: "closed" }); ws.record("plan.closed", r.label); return {}; });
