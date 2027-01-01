import { again, chosen, isWays, practiceOf, type Row, work } from "@/product/charts"; import { Move } from "@/product/shapes"; import { api } from "@/server/api"; import { Oops } from "@/server/errors";
/** Moves one treatment by hand, and says what that costs and which limits it breaks. */
export const POST = api(async ({ ws, params, body }) => {
  const r = ws.data.get<Row>("chart", params.id, "That plan"), x = await body(Move), p = practiceOf(ws), w = work(r, p); if (!isWays(w)) throw new Oops(409, "The limits can't all be met. Change them first."); if (x.finish < x.start) throw new Oops(400, "The finish can't be before the start.");
  const now = chosen(r, w), i = (JSON.parse(r.items) as { id: string; second: number; did?: unknown }[]).find((k) => k.id === x.item); if (!i) throw new Oops(404, "That treatment wasn't found."); if (i.did) throw new Oops(409, "That visit already took place."); if (x.start < r.from_day) throw new Oops(400, "That is before the first day of this plan.");
  const done = now.done.map((d) => (d.item === x.item ? { item: d.item, start: x.start, finish: i.second ? x.finish : x.start } : d)), row = ws.data.update<Row>("chart", r.id, { ...again, way: "own", chosen: done }); ws.record("visit.moved", r.label, now.done.find((d) => d.item === x.item), x); const next = work(row, p); return { faults: isWays(next) ? next.faults.length : 0 };
});
