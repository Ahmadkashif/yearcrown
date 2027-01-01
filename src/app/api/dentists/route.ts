import { Dentist } from "@/product/shapes"; import type { DentistRow } from "@/product/charts"; import { api } from "@/server/api"; import { db } from "@/server/db"; import { Oops } from "@/server/errors";
/** Only an owner says who is a dentist here, and only for people of this workspace. */
export const POST = api(async ({ ws, body }) => {
  const { userId, name, on } = await body(Dentist); if (!db().prepare("select 1 from member where organizationId = ? and userId = ?").get(ws.id, userId)) throw new Oops(404, "That person isn't in this workspace.");
  const had = ws.data.list<DentistRow>("dentist", { where: { user_id: userId } })[0]; if (!on) { if (had) { ws.data.remove("dentist", had.id); ws.record("dentist.removed", had.name); } return {}; }
  const row = had ? ws.data.update<DentistRow>("dentist", had.id, { name }) : ws.data.insert<DentistRow>("dentist", { user_id: userId, name }); ws.record("dentist.named", name); return { dentist: row };
}, { owner: true });
