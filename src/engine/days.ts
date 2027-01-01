const DAY = 86400000;
// The planner asks for the same few thousand days again and again, so the answers are kept. The store is emptied when it grows.
const keep = <K, V>(f: (k: K) => V) => { const had = new Map<K, V>(); return (k: K): V => { let v = had.get(k); if (v === undefined) { v = f(k); if (had.size > 20000) had.clear(); had.set(k, v); } return v; }; };
export const num = keep((d: string) => Date.parse(d) / DAY);
export const iso = keep((n: number) => new Date(n * DAY).toISOString().slice(0, 10));
export const plus = (d: string, n: number) => iso(num(d) + n);
/** The first day of the benefit year that a day falls in. */
export function yearOf(day: string, starts: string): string {
  const y = Number(day.slice(0, 4)); return day.slice(5) >= starts ? `${y}-${starts}` : `${y - 1}-${starts}`;
}
export const nextYear = (from: string) => `${Number(from.slice(0, 4)) + 1}${from.slice(4)}`;
/** Monday to Friday, and not on the holidays when nearly every office is closed. */
export const works = keep((n: number) => { const d = new Date(n * DAY), w = d.getUTCDay(), md = d.toISOString().slice(5, 10); return w > 0 && w < 6 && md !== "12-25" && md !== "01-01" && md !== "07-04"; });
