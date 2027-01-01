import assert from "node:assert/strict"; import test from "node:test";
import { bill, countedDay } from "../../src/engine/bill.ts"; import { check } from "../../src/engine/check.ts"; import { plan, suggest, tooLong, turns } from "../../src/engine/plan.ts"; import { book, ordered, units } from "../../src/engine/book.ts"; import { num } from "../../src/engine/days.ts";
import type { Benefit, Case, Item } from "../../src/engine/types.ts";
const B: Benefit = { starts: "01-01", max: 150000, outside: [], deductible: 5000, deductibleOn: ["B", "C"], pays: { A: 100, B: 80, C: 50 }, counts: "finish" };
const S = { used: 0, deductibleMet: 0, carry: 0, waits: { A: null, B: null, C: null }, ends: null };
const it = (id: string, cls: Item["cls"], fee: number, more: Partial<Item> = {}): Item => ({ id, code: "", name: id, tooth: "", cls, fee, allow: fee, paidFrom: null, minutes: 60, second: 0, gap: [0, 0], need: "can", by: null, after: [], together: "", ...more });
const C = (items: Item[], more: Partial<Case> = {}): Case => ({ benefit: B, standing: S, items, from: "2026-10-05", pace: 7, sitting: 120, ...more });
const on = (item: string, start: string, finish = start) => ({ item, start, finish });

test("deductible first, then the percent, then the maximum", () => {
  const r = bill(C([it("fill", "B", 20000), it("crown", "C", 120000), it("crown2", "C", 240000)]), [on("fill", "2026-10-05"), on("crown", "2026-10-12"), on("crown2", "2026-10-19")]);
  assert.deepEqual(r.lines.map((l) => l.plan), [12000, 60000, 78000]); assert.equal(r.lines[2].why, "max"); assert.equal(r.patient, 380000 - 150000);
});
test("a crown begun in December and cemented in January counts in January, unless the plan counts the start", () => {
  const c = C([it("crown", "C", 120000, { second: 30, gap: [14, 28] })]), d = [on("crown", "2026-12-21", "2027-01-05")];
  assert.equal(bill(c, d).lines[0].year, "2027-01-01"); assert.equal(bill({ ...c, benefit: { ...B, counts: "start" } }, d).lines[0].year, "2026-01-01");
});
test("nothing is paid in a waiting period, before a frequency limit ends, after cover ends, or for work that isn't covered", () => {
  const c = C([it("a", "C", 1000), it("b", "B", 1000, { paidFrom: "2027-01-01" }), it("c", "N", 1000), it("d", "A", 1000)], { standing: { ...S, waits: { A: null, B: null, C: "2026-12-01" }, ends: "2026-11-01" } });
  assert.deepEqual(bill(c, [on("a", "2026-10-05"), on("b", "2026-10-05"), on("c", "2026-10-05"), on("d", "2026-11-02")]).lines.map((l) => l.why), ["waiting", "too-soon", "not-covered", "ended"]);
});
test("a year that starts in July, and money carried into the next year", () => {
  const c = C([it("x", "C", 500000), it("y", "C", 500000)], { benefit: { ...B, starts: "07-01" }, from: "2026-06-01", standing: { ...S, used: 100000, carry: 25000 } }), r = bill(c, [on("x", "2026-06-30"), on("y", "2026-07-01")]);
  assert.deepEqual(r.lines.map((l) => l.plan), [50000, 175000]);
});
test("two dear crowns are split over the new year, and urgent work is not", () => {
  const c = C([it("root", "B", 100000, { need: "now" }), it("c1", "C", 200000), it("c2", "C", 200000)]), r = plan(c); assert.ok(r.ok);
  assert.ok(r.best.bill.patient < r.soon.bill.patient); assert.equal(r.best.done[0].start, "2026-10-05"); assert.deepEqual(check(c, r.best.done), []);
});
test("a circle in the order, and a date that can't be met, are said", () => {
  const r = plan(C([it("a", "B", 100, { after: [{ id: "b", days: 0 }] }), it("b", "B", 100, { after: [{ id: "a", days: 0 }] })])); assert.ok(!r.ok && r.why === "circle");
  const q = plan(C([it("a", "B", 100, { need: "by", by: "2026-10-04" })])); assert.ok(!q.ok && q.why === "dates");
});
test("1,500 made-up cases: no limit is broken, and the cost is the lowest of every way to spread the work", () => {
  let seed = 7; const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648) >>> 8) % n;
  for (let k = 0; k < 1500; k++) {
    const n = 2 + rnd(4), items = Array.from({ length: n }, (_, i) => { const cls = (["A", "B", "C", "C", "N"] as const)[rnd(5)], two = cls === "C" && rnd(2) === 0, x = it("t" + i, cls, 5000 + rnd(40) * 5000, { need: (["now", "by", "can", "can", "can"] as const)[rnd(5)], second: two ? 30 : 0, gap: two ? [14, 28] : [0, 0] }); if (x.need === "by") x.by = ["2027-01-20", "2027-06-01"][rnd(2)]; if (i && rnd(3) === 0) x.after = [{ id: "t" + rnd(i), days: [0, 14, 90][rnd(3)] }]; if (rnd(6) === 0) x.paidFrom = "2027-03-01"; x.allow = rnd(3) ? x.fee : Math.round(x.fee * 0.8); return x; });
    const c = C(items, { benefit: { ...B, max: [100000, 150000, null][rnd(3)], counts: rnd(3) ? "finish" : "start", outside: rnd(2) ? [] : ["A"], starts: rnd(4) ? "01-01" : "07-01" }, standing: { ...S, used: rnd(3) * 40000, waits: { A: null, B: null, C: rnd(4) ? null : "2027-02-01" } }, from: ["2026-10-05", "2026-12-14"][rnd(2)] }), r = plan(c);
    if (!r.ok) continue; for (const w of [r.soon, r.hand, r.best]) assert.deepEqual(check(c, w.done), [], "case " + k); assert.ok(r.best.bill.patient <= Math.min(r.soon.bill.patient, r.hand.bill.patient));
    // Every way: hold each treatment back to each turning day, whatever the order they are booked in.
    const days = turns(c), hot = new Set<string>(); (function add(ids: string[]) { ids.forEach((id) => { if (!hot.has(id)) { hot.add(id); add(items.find((i) => i.id === id)!.after.map((a) => a.id)); } }); })(items.filter((i) => i.need === "now").map((i) => i.id));
    const soonDay = new Map(r.soon.done.map((d) => [d.item, d.finish])); let low = Infinity;
    (function go(i: number, rel: Map<string, number>) { if (i === n) { const o = ordered(units(items), (u) => (hot.has(u.key) ? -1e9 : 0) + Math.max(num(c.from), rel.get(u.key) ?? 0) * 100 + items.indexOf(u.items[0]))!, d = book(c, o, rel); if (d && d.every((x) => !hot.has(x.item) || x.finish <= soonDay.get(x.item)!)) low = Math.min(low, bill(c, d).patient); return; } if (hot.has(items[i].id)) return go(i + 1, rel); for (const t of days) go(i + 1, new Map(rel).set(items[i].id, num(t))); })(0, new Map());
    assert.ok(r.best.bill.patient <= low, `case ${k}: ${r.best.bill.patient} against ${low}`); assert.ok(r.best.bill.lines.every((l) => l.day === countedDay(r.best.done.find((d) => d.item === l.item)!, c.benefit)));
  }
});
test("after a visit, the real payment counts and the rest is planned again", () => {
  const c = C([it("root", "B", 100000, { did: { start: "2026-10-05", finish: "2026-10-05", paid: 120000 } }), it("c1", "C", 200000, { second: 30, gap: [14, 28], did: { start: "2026-10-12", finish: null, paid: null } }), it("c2", "C", 200000)], { from: "2026-11-02", asOf: "2026-10-01" }), r = plan(c); assert.ok(r.ok);
  const root = r.best.bill.lines.find((l) => l.item === "root")!; assert.equal(root.plan, 120000); assert.deepEqual(r.best.done[0], on("root", "2026-10-05")); assert.equal(r.best.done[1].start, "2026-10-12"); assert.ok(r.best.done[1].finish >= "2026-11-02");
  assert.ok(r.best.bill.years.every((y) => (y.left ?? 0) >= 0 && y.plan <= 150000)); assert.deepEqual(check(c, r.best.done), []); assert.ok(r.best.bill.patient < r.soon.bill.patient);
});
test("work that can't wait, and what must come before it, has the same dates in every way, whatever it costs", () => {
  let seed = 7, seen = 0; const r = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  for (let k = 0; k < 400; k++) {
    const n = 3 + r(4), items = Array.from({ length: n }, (_, i) => it("i" + i, r(3) ? "C" : "B", (3 + r(15)) * 10000, { need: r(3) ? "can" : "now", second: r(2) ? 30 : 0, after: i && !r(3) ? [{ id: "i" + r(i), days: r(2) * 30 }] : [] })); for (const i of items) if (i.second) i.gap = [14, 42];
    const got = plan(C(items, { from: `2026-${String(9 + r(4)).padStart(2, "0")}-05` })); assert.ok(got.ok); const hot = new Set<string>(), add = (id: string) => { hot.add(id); items.find((i) => i.id === id)!.after.forEach((a) => add(a.id)); }; items.filter((i) => i.need === "now").forEach((i) => add(i.id));
    for (const id of hot) { const at = (w: typeof got.soon) => { const { start, finish } = w.done.find((d) => d.item === id)!; return start + finish; }; assert.equal(at(got.best), at(got.soon)); assert.equal(at(got.hand), at(got.soon)); seen++; }
  } assert.ok(seen > 300);
});
test("a long wait for a small saving isn't suggested, and no wait over 12 months is, whatever it saves", () => {
  const w = (patient: number, finish: string) => ({ done: [on("a", finish)], bill: { lines: [], years: [], plan: 0, patient } }), soon = w(482500, "2027-02-11"), hand = w(332500, "2028-01-03"), near = null;
  assert.equal(suggest({ soon, hand, best: w(325000, "2028-02-09"), near }), "best"); assert.equal(suggest({ soon, hand, best: w(1000, "2028-02-14"), near }), "hand"); assert.equal(suggest({ soon, hand: soon, best: w(1000, "2028-02-14"), near }), "soon"); assert.equal(suggest({ soon, hand: soon, best: w(1000, "2029-01-02"), near: hand }), "near");
  assert.equal(suggest({ soon, hand: soon, best: w(480000, "2028-01-03"), near }), "soon"); assert.equal(suggest({ soon, hand: soon, best: w(480000, "2028-01-03"), near }, 1000), "best"); assert.equal(suggest({ soon, hand: soon, best: soon, near }), "soon");
});
test("the deductible is taken from the treatment the plan pays less for, when the dentist's limits allow it", () => {
  const b = { ...B, max: null, deductible: 10000 }, fill = it("fill", "B", 68000), crown = it("crown", "C", 32000, { second: 30, gap: [14, 30] }), r = plan(C([fill, crown], { benefit: b, from: "2027-02-01" })); assert.ok(r.ok);
  assert.equal(r.best.bill.lines.find((l) => l.item === "crown")!.deductible, 10000); assert.equal(r.soon.bill.patient - r.best.bill.patient, 3000); assert.ok(r.sure);
  const q = plan(C([fill, { ...crown, after: [{ id: "fill", days: 0 }] }], { benefit: b, from: "2027-02-01" })); assert.ok(q.ok); assert.equal(q.best.bill.lines.find((l) => l.item === "fill")!.deductible, 10000); assert.ok(q.sure);
});
test("dates drawn at random never beat the lowest cost by more than it says, and no suggestion waits over 12 months", () => {
  let z = 41, met = 0, long = 0; const r = () => { z = (z + 0x6d2b79f5) | 0; let q = Math.imul(z ^ (z >>> 15), 1 | z); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }, pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)], iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
  for (let k = 0; k < 500; k++) {
    const from = pick(["2026-11-02", "2027-02-09", "2026-12-07", "2027-06-15"]), items = Array.from({ length: 2 + Math.floor(r() * 2) }, (_, j) => { const cls = pick<Item["cls"]>(["A", "B", "C", "C", "B"]), two = cls === "C" && r() < 0.6; return it("t" + j, cls, pick([9000, 21000, 32000, 68000, 110000, 145000]), { second: two ? 30 : 0, gap: two ? [14, 30] : [0, 0], after: j && r() < 0.3 ? [{ id: "t" + (j - 1), days: pick([0, 7, 30]) }] : [] }); });
    const c = C(items, { from, benefit: { ...B, max: pick([100000, 150000, null]), deductible: pick([0, 5000, 10000]), outside: pick<Item["cls"][]>([[], ["A"], ["B"]]), counts: pick(["start", "finish"]) }, standing: { ...S, used: pick([0, 40000, 90000]), waits: { A: null, B: null, C: r() < 0.2 ? "2027-04-01" : null } } }), p = plan(c); assert.ok(p.ok);
    const mine = p[suggest(p)]!; assert.deepEqual(tooLong(p.soon, mine), []); assert.deepEqual(check(c, mine.done), []); assert.deepEqual(check(c, p.best.done), []); if (tooLong(p.soon, p.best).length) long++;
    for (let a = 0; a < 200; a++) { const d = items.map((i) => { const s = num(from) + Math.floor(r() * r() * 560); return on(i.id, iso(s), iso(s + (i.second ? 14 + Math.floor(r() * 17) : 0))); }); if (check(c, d).length) continue; met++; const low = bill(c, d).patient; assert.ok(low >= p.best.bill.patient - p.gap, `case ${k}: ${low} beats ${p.best.bill.patient}, gap ${p.gap}`); }
  } assert.ok(met > 20000, String(met)); assert.ok(long > 0, "some lowest costs wait long");
});
