import { happened, type Row } from "@/product/charts"; import { Did } from "@/product/shapes"; import { api } from "@/server/api";
export const POST = api(async ({ ws, params, body }) => { happened(ws, ws.data.get<Row>("chart", params.id, "That plan"), await body(Did)); });
