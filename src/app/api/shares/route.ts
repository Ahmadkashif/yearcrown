import { z } from "zod";
import { api } from "@/server/api";
import { extendShare, makeShare, stopShare } from "@/server/share";

const Ask = z.object({ kind: z.string().max(50), id: z.string().max(64), do: z.enum(["make", "renew", "extend", "stop"]), days: z.number().int().min(1).max(730).optional() });

export const POST = api(async ({ ws, body }) => {
  const { kind, id, do: what, days } = await body(Ask);
  if (what === "stop") { stopShare(ws, kind, id); return { link: null }; }
  return { link: what === "extend" ? extendShare(ws, kind, id, days ?? 90) : makeShare(ws, kind, id, { days, renew: what === "renew" }) };
});
