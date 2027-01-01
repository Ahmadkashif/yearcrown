import { db } from "./db.ts";
import { Oops } from "./errors.ts";

/** Counts a use of `key` and refuses past `max` uses in `seconds`. */
export function limit(key: string, max: number, seconds: number) {
  const now = Date.now();
  const row = db().prepare(`insert into hit (key, count, resets_at) values (?, 1, ?)
    on conflict (key) do update set
      count = case when resets_at <= ? then 1 else count + 1 end,
      resets_at = case when resets_at <= ? then excluded.resets_at else resets_at end
    returning count`).get(key, now + seconds * 1000, now, now) as { count: number };
  if (Math.random() < 0.01) db().prepare("delete from hit where resets_at <= ?").run(now);
  if (row.count > max) throw new Oops(429, "Too many tries. Wait a little and try again.", "too_many");
}
