import { z } from "zod";
import { api } from "@/server/api";
import { checkoutUrl } from "@/server/plans";
export const POST = api(async ({ ws, body }) => ({ url: await checkoutUrl(ws.id, (await body(z.object({ plan: z.string().max(50) }))).plan, ws.user.email) }), { owner: true, always: true });
