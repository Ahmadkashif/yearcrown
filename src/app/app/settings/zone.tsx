import { ZoneForm } from "@/client/zone-form";
import type { Workspace } from "@/server/workspace";
import { zoneOf, zones } from "@/server/zone";

/** The time zone, for the Workspace page. An owner can change it. */
export function Zone({ ws }: { ws: Workspace }) {
  const { zone, known } = zoneOf(ws), list = zones(zone), name = list.us.find(([z]) => z === zone)?.[1];
  return (
    <section aria-labelledby="tz">
      <h2 id="tz">Time zone</h2>
      <p>{known ? "We use it to know what day it is for you." : "We don't know your time zone, so we use Eastern time, as in New York."}</p>
      {ws.role === "owner" ? <ZoneForm zone={zone} {...list} /> : <p>{name ?? zone.replaceAll("_", " ")}. An owner can change it.</p>}
    </section>
  );
}
