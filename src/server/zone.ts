import { db } from "./db.ts";

/** Used while nobody has told us the zone. */
export const DEFAULT_ZONE = "America/New_York";
type In = { id: string };

/** The zone's proper name, or null when there is no such zone. */
export function zoneName(given: unknown): string | null {
  if (typeof given !== "string" || !/^[A-Za-z][\w+/-]{1,63}$/.test(given)) return null;
  try { return new Intl.DateTimeFormat("en-US", { timeZone: given }).resolvedOptions().timeZone; } catch { return null; }
}

/** `known` is false when the default is used. */
export function zoneOf(ws: In): { zone: string; known: boolean } {
  const { zone } = (db().prepare("select zone from workspace where id = ?").get(ws.id) as { zone: string | null } | undefined) ?? { zone: null };
  return { zone: zone ?? DEFAULT_ZONE, known: !!zone };
}
export const setZone = (ws: In, zone: string) => { db().prepare("update workspace set zone = ? where id = ?").run(zone, ws.id); };

/** For a new workspace: the zone that the browser sent, if it is a real one. */
export function firstZone(ws: In, headers: Headers) {
  const zone = zoneName(headers.get("x-time-zone"));
  if (zone) setZone(ws, zone);
}

const made = new Map<string, Intl.DateTimeFormat>();
function daysIn(zone: string) {
  let f = made.get(zone);
  if (!f) made.set(zone, (f = new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" })));
  return f;
}
/** The day of a moment in this workspace, such as "2027-01-04". */
export function dayOf(ws: In, moment: string | number | Date): string {
  const p = Object.fromEntries(daysIn(zoneOf(ws).zone).formatToParts(new Date(moment)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
/** Today in this workspace. Use it for every "today", every limit on a day and every date we fill in. */
export const today = (ws: In) => dayOf(ws, Date.now());

const US: [zone: string, name: string][] = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"]];
/** Every zone to choose from. The one in use is always there. */
export function zones(now: string) {
  const us = new Set(US.map(([z]) => z));
  return { us: US, other: [...new Set([...Intl.supportedValuesOf("timeZone"), "UTC", now])].filter((z) => !us.has(z)).sort() };
}
