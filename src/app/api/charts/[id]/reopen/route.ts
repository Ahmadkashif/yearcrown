import { again, type Row } from "@/product/charts"; import { api } from "@/server/api";
export const POST = api(({ ws, params }) => { const r = ws.data.get<Row>("chart", params.id, "That plan"); ws.data.update("chart", r.id, again); ws.record("plan.reopened", r.label); });
