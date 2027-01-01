import { newCode, type Row } from "@/product/charts"; import { api } from "@/server/api"; import { makeShare } from "@/server/share";
/** A link and a code. The code is shown once, to be told or printed in the office. */
export const POST = api(({ ws, params }) => { const r = ws.data.get<Row>("chart", params.id, "That plan"), code = newCode(ws, r); return { code, link: makeShare(ws, "chart", r.id, { days: 30 }) }; });
