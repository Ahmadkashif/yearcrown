import { z } from "zod"; import { rest, type Row } from "@/product/charts"; import { api } from "@/server/api";
const From = z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Give the first day") });
export const POST = api(async ({ ws, params, body }) => { rest(ws, ws.data.get<Row>("chart", params.id, "That plan"), (await body(From)).from); });
