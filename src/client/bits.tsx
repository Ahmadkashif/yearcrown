"use client";
import { type ReactNode, useId, useState } from "react"; import { useRouter } from "next/navigation"; import { send } from "./send";
/** Runs a call, shows its error, and reloads what the page shows. */
export function useDo() {
  const router = useRouter(), [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  const run = async (f: () => Promise<string | void>) => { if (busy) return; setBusy(true); setError(""); setNote(""); try { setNote((await f()) ?? ""); router.refresh(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return { busy, error, note, setError, run, call: (path: string, body?: unknown, method?: string, say?: string) => run(async () => { await send(path, body, method); return say; }), say: <><p role="alert" className="error">{error}</p><p role="status" className="good">{note}</p></> };
}
/** Dollars in the box, cents in the data. */
export const cents = (v: string) => { const n = Number(v.replace(/[$,\s]/g, "")); return v.trim() === "" || !Number.isFinite(n) ? NaN : Math.round(n * 100); };
export const dollars = (c: number | null | undefined) => (c === null || c === undefined ? "" : String(c / 100));
export function In({ label, hint, children, ...x }: { label: string; hint?: string; children?: ReactNode } & React.ComponentProps<"input">) { const id = useId(); return <p className="field"><label htmlFor={id}>{label}</label><input id={id} aria-describedby={hint ? id + "h" : undefined} {...x} />{hint && <small id={id + "h"}>{hint}</small>}{children}</p>; }
export function Pick({ label, hint, options, ...x }: { label: string; hint?: string; options: readonly (readonly [string, string])[] } & React.ComponentProps<"select">) { const id = useId(); return <p className="field"><label htmlFor={id}>{label}</label><select id={id} aria-describedby={hint ? id + "h" : undefined} {...x}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>{hint && <small id={id + "h"}>{hint}</small>}</p>; }
export const need = (n: number, what: string) => { if (Number.isNaN(n)) throw new Error(`Give ${what} as a number, such as 1500`); return n; };
