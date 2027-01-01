import { approve, type Row } from "@/product/charts"; import { Approve } from "@/product/shapes"; import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => { await body(Approve); const r = approve(ws, ws.data.get<Row>("chart", params.id, "That plan")); return { by: r.approved_by }; });
