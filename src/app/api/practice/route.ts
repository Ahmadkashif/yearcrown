import { practiceOf } from "@/product/charts"; import { Practice } from "@/product/shapes"; import { api } from "@/server/api";
export const PATCH = api(async ({ ws, body }) => { const old = practiceOf(ws), given = await body(Practice.partial()); ws.record("practice.changed", null, old, given); return { practice: ws.data.update("practice", old.id, given) }; }, { owner: true });
