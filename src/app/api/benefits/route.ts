import type { BenefitRow } from "@/product/charts"; import { Benefit } from "@/product/shapes"; import { api } from "@/server/api"; import { Oops } from "@/server/errors";
export const GET = api(({ ws }) => ({ benefits: ws.data.list<BenefitRow>("benefit", { order: "name" }) }));
export const POST = api(async ({ ws, body }) => { const given = await body(Benefit); if (ws.data.count("benefit") >= 900) throw new Oops(409, "A practice can keep 900 benefit plans."); const row = ws.data.insert<BenefitRow>("benefit", given); ws.record("benefit.added", row.name); return { benefit: row }; });
