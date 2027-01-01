import type { TreatmentRow } from "@/product/charts"; import { Treatment } from "@/product/shapes"; import { api } from "@/server/api";
export const PATCH = api(async ({ ws, params, body }) => { const old = ws.data.get<TreatmentRow>("treatment", params.id, "That treatment"), row = ws.data.update<TreatmentRow>("treatment", old.id, await body(Treatment)); ws.record("treatment.changed", row.name, old, row); return { treatment: row }; });
export const DELETE = api(({ ws, params }) => { ws.record("treatment.removed", ws.data.remove<TreatmentRow>("treatment", params.id, "That treatment").name); });
