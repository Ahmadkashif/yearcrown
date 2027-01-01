import { afterEach, expect, test, vi } from "vitest";
import { item } from "@/product/demo";
import { type Person, signUp } from "./helpers";
import { approved } from "./make";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });

test("after a move west, a payment can be added to a visit that is saved already", async () => {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  const id = await approved(p, [item("r", "Root canal, back tooth", "19"), item("d", "Crown", "30")], "2026-12-07");
  const visit = async (x: object) => answer(await p.post(`/api/charts/${id}/visit`, { item: "r", start: SAVED, finish: SAVED, paid: null, ...x }));
  const did = async () => JSON.parse((await p.ok("GET", `/api/charts/${id}`)).chart.items)[0].did;
  expect(await visit({})).toEqual([200, ""]); await move(p, "America/Chicago");
  expect(await visit({ paid: 1000 })).toEqual([200, ""]);
  expect(await did()).toEqual({ start: SAVED, finish: SAVED, paid: 1000 });

  // A new day is still checked, and the finish still can't be before the start.
  const START = [400, "That day hasn't come yet."], FINISH = [400, "The last visit hasn't come yet. Leave its day empty until it is done."], ORDER = [400, "The finish can't be before the start."];
  expect([await visit({ start: "2027-01-16" }), await visit({ finish: "2027-01-16" }), await visit({ finish: TODAY }), await visit({ item: "d", finish: null })]).toEqual([START, FINISH, ORDER, START]);
  expect(await visit({ start: TODAY, finish: TODAY })).toEqual([200, ""]);
  // Once it is changed to today, the old day is a new day again.
  expect(await visit({})).toEqual(START);
});
