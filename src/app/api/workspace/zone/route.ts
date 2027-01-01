import { z } from "zod";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { setZone, zoneName, zoneOf } from "@/server/zone";

/** The workspace's time zone. Every "today" goes by it. */
export const PUT = api(async ({ ws, body }) => {
  const zone = zoneName((await body(z.object({ zone: z.string() }))).zone), was = zoneOf(ws);
  if (!zone) throw new Oops(400, "We don't know that time zone. Choose one from the list.");
  setZone(ws, zone);
  ws.record("workspace.zone", zone, was.known ? was.zone : null, zone);
  return { zone };
}, { owner: true });
