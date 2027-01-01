import { readdirSync, readFileSync } from "node:fs"; import { join as path } from "node:path"; import { afterEach, expect, test, vi } from "vitest"; import { iso, num } from "@/engine/days"; import { counters } from "@/product/limits"; import { item } from "@/product/demo"; import { db } from "@/server/db"; import { dayOf } from "@/server/zone"; import { signUp } from "./helpers"; import { approved } from "./make";
afterEach(() => { vi.useRealTimers(); });
const clock = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) }), crown = [item("r", "Root canal, back tooth", "19"), item("d", "Crown", "30")];

// The evening of December 31, when a benefit year ends. In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-01T01:00:00Z", "2026-12-31"], ["America/Los_Angeles", "2027-01-01T01:00:00Z", "2026-12-31"], ["Asia/Tokyo", "2026-12-31T20:00:00Z", "2027-01-01"]])("%s: approvals and visits go by the day there", async (zone, now, day) => {
  clock(now); const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const at = `/api/charts/${await approved(p, crown, "2026-12-07")}`, visit = (start: string, finish: string, i = "r") => p.post(`${at}/visit`, { item: i, start, finish, paid: null }), next = iso(num(day) + 1);
  expect(JSON.parse((await p.ok("GET", at)).chart.frozen).on).toBe(day);
  const no = await visit(next, next); expect(no.status).toBe(400); expect((await no.json()).error).toContain("hasn't come yet"); expect((await visit("2026-12-10", next, "d")).status).toBe(400);
  expect((await visit(day, day)).status).toBe(200); expect((await visit("2026-12-10", day, "d")).status).toBe(200);
  // The crown counts in the year of the day it was finished there.
  const { work } = await p.ok("GET", at), line = work.own.bill.lines.find((l: { item: string }) => l.item === "d"); expect(line.day).toBe(day); expect(work.own.bill.years.find((y: { from: string }) => y.from === `${day.slice(0, 4)}-01-01`)).toBeTruthy();
});
test("a new zone doesn't move a day that is already saved", async () => {
  clock("2027-01-01T01:00:00Z"); const p = await signUp(), id = await approved(p, crown, "2026-12-07"); await p.ok("POST", `/api/charts/${id}/visit`, { item: "r", start: "2026-12-31", finish: "2026-12-31", paid: null });
  const saved = () => db().prepare("select * from chart where workspace_id = ?").all(p.ws), before = saved(); for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
});
test("the month that a patient counts in is the practice's month", async () => {
  clock("2027-01-01T01:00:00Z"); const p = await signUp(), id = await approved(p), made = (at: string) => db().prepare("update chart set created_at = ? where id = ?").run(at, id);
  made("2027-01-01T00:30:00.000Z"); expect(counters.charts(p.ws)).toBe(1); made("2026-12-01T04:30:00.000Z"); expect(counters.charts(p.ws)).toBe(0); made("2026-12-01T05:30:00.000Z"); expect(counters.charts(p.ws)).toBe(1);
});
test("summer time moves midnight, and no page takes today in UTC", async () => {
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone: "America/Los_Angeles" }); expect([dayOf({ id: p.ws }, "2027-07-01T06:59:00Z"), dayOf({ id: p.ws }, "2027-07-01T07:00:00Z")]).toEqual(["2027-06-30", "2027-07-01"]);
  for (const dir of ["src/app", "src/product", "src/client"]) for (const f of readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((x) => /\.tsx?$/.test(x))) expect(readFileSync(path(dir, f), "utf8"), f).not.toMatch(/new Date\((Date\.now\(\)[^)]*)?\)\.(toISOString\(\)\.slice\(0, 10\)|getUTC)/);
});
