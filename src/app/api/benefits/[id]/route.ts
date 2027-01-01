import type { BenefitRow } from "@/product/charts"; import { Benefit } from "@/product/shapes"; import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => { const old = ws.data.get<BenefitRow>("benefit", params.id, "That benefit plan"), row = ws.data.update<BenefitRow>("benefit", old.id, await body(Benefit)); ws.record("benefit.changed", row.name, old, row); return { benefit: row }; });
export const DELETE = api(({ ws, params }) => { ws.record("benefit.removed", ws.data.remove<BenefitRow>("benefit", params.id, "That benefit plan").name); });
