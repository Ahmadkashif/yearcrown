import { afterEach, expect, test, vi } from "vitest";
import { POST as sample } from "@/app/api/sample/route";
import { POST as auth } from "@/app/api/auth/[...all]/route";
import { POST as make } from "@/app/api/workspaces/route";
import { db } from "@/server/db";
import { dayOf, today, zoneName, zoneOf } from "@/server/zone";
import { Browser, join, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
/** What our pages send, with the zone of the browser. */
const from = (b: Browser, path: string, zone: string | null, body: object = {}) => {
  const headers = new Headers({ "content-type": "application/json", origin: process.env.APP_URL!, "x-forwarded-for": b.address, cookie: [...b.cookies].map(([k, v]) => `${k}=${v}`).join("; ") });
  if (zone) headers.set("x-time-zone", zone);
  return new Request(new URL(path, process.env.APP_URL), { method: "POST", headers, body: JSON.stringify(body) });
};

test("a new workspace takes the browser's zone, and New York when there is none or it is no zone", async () => {
  for (const [sent, kept, known] of [["America/Los_Angeles", "America/Los_Angeles", true], [null, "America/New_York", false], ["Mars/Base", "America/New_York", false]] as const) {
    const p = await signUp(null), res = await make(from(p, "/api/workspaces", sent, { name: "Shop" }));
    expect(res.status).toBe(200);
    expect(zoneOf(await res.json())).toEqual({ zone: kept, known });
  }
});

test("the sample takes it too", async () => {
  expect((await sample(from(new Browser(), "/api/sample", "Asia/Tokyo"))).status).toBe(200);
  expect(db().prepare("select zone from workspace where sample = 1").all()).toEqual([{ zone: "Asia/Tokyo" }]);
});

test("joining by invitation leaves it as it is", async () => {
  const p = await signUp(), guest = await signUp(null); await p.ok("PUT", "/api/workspace/zone", { zone: "America/Denver" });
  const inv = await p.ok("POST", "/api/auth/organization/invite-member", { email: guest.email, role: "member" });
  expect((await auth(from(guest, "/api/auth/organization/accept-invitation", "Asia/Tokyo", { invitationId: inv.id }))).status).toBe(200);
  expect(zoneOf({ id: p.ws })).toEqual({ zone: "America/Denver", known: true });
});

test("an owner changes it, a member can't, and an unknown zone is refused", async () => {
  const p = await signUp(), guest = await join(p), put = (b: Browser, zone: unknown) => b.call("PUT", "/api/workspace/zone", { zone });
  expect((await put(p, "America/Denver")).status).toBe(200); expect(zoneOf({ id: p.ws })).toEqual({ zone: "America/Denver", known: true });
  expect((await put(guest, "America/Chicago")).status).toBe(403);
  for (const bad of ["Mars/Base", "", "+05:00", "../etc", 5, null]) expect((await put(p, bad)).status).toBe(400);
  expect(zoneOf({ id: p.ws }).zone).toBe("America/Denver");
  expect(db().prepare("select action, after from audit where workspace_id = ? and action = 'workspace.zone'").all(p.ws)).toEqual([{ action: "workspace.zone", after: "America/Denver" }]);
});

test("the day is the workspace's own, also where it is already tomorrow", async () => {
  const p = await signUp(), day = async (zone: string, now: string) => { await p.ok("PUT", "/api/workspace/zone", { zone }); vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) }); const d = today({ id: p.ws }); vi.useRealTimers(); return d; };
  expect(await day("America/New_York", "2027-01-15T01:00:00Z")).toBe("2027-01-14");
  expect(await day("America/Los_Angeles", "2027-01-15T01:00:00Z")).toBe("2027-01-14");
  expect(await day("America/Los_Angeles", "2027-01-15T08:30:00Z")).toBe("2027-01-15");
  expect(await day("Asia/Tokyo", "2027-01-14T20:00:00Z")).toBe("2027-01-15");
  expect(dayOf({ id: p.ws }, "2026-12-31T16:00:00Z")).toBe("2027-01-01");
  expect(zoneName("america/new_york")).toBe("America/New_York");
});
