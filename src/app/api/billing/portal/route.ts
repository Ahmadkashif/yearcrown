import { api } from "@/server/api";
import { portalUrl } from "@/server/plans";
export const POST = api(async ({ ws }) => ({ url: await portalUrl(ws.id) }), { owner: true, always: true });
