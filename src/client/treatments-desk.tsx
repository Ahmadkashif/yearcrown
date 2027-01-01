"use client";
import { useState } from "react"; import type { TreatmentRow } from "@/product/charts"; import { CLASS, usd } from "@/product/words"; import { cents, dollars, In, need, Pick, useDo } from "./bits"; import { readFees } from "./paste"; import { send } from "./send"; import { Tooth, workOf } from "./tooth";
const KINDS = Object.entries(CLASS) as [string, string][];
function One({ t, close }: { t: TreatmentRow | null; close: () => void }) {
  const d = useDo(), [two, setTwo] = useState(!!t?.second);
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>; d.run(async () => { const body = { name: v.name, code: v.code, cls: v.cls, fee: need(cents(v.fee), "the fee"), minutes: Number(v.minutes), second: two ? Number(v.second) : 0, gap_low: two ? Number(v.low) : 0, gap_high: two ? Number(v.high) : 0 }; if (t) await send(`/api/treatments/${t.id}`, body, "PATCH"); else await send("/api/treatments", { list: [body] }); close(); }); }}>
      <h2>{t ? `Change ${t.name}` : "Add a treatment"}</h2>
      <div className="grid"><In label="Name, as the patient will read it" name="name" defaultValue={t?.name} required maxLength={80} /><In label="Your code (optional)" name="code" defaultValue={t?.code} maxLength={12} /><Pick label="How plans usually class it" name="cls" defaultValue={t?.cls ?? "C"} options={KINDS} /><In label="Fee in dollars" name="fee" inputMode="decimal" defaultValue={dollars(t?.fee)} required /><In label="Minutes" name="minutes" type="number" min={5} max={480} defaultValue={t?.minutes ?? 60} required /></div>
      <label className="tick"><input type="checkbox" checked={two} onChange={(e) => setTwo(e.target.checked)} />It takes two visits, like a crown</label>
      {two && <div className="grid"><In label="Minutes of the second visit" name="second" type="number" min={5} max={480} defaultValue={t?.second || 30} required /><In label="Fewest days between them" name="low" type="number" min={0} max={365} defaultValue={t?.gap_low || 14} required /><In label="Most days between them" name="high" type="number" min={0} max={365} defaultValue={t?.gap_high || 42} required /></div>}
      {d.say}<p className="buttons"><button disabled={d.busy}>Save</button><button type="button" className="quiet" onClick={close}>Cancel</button></p>
    </form>
  );
}
export function TreatmentsDesk({ list }: { list: TreatmentRow[] }) {
  const d = useDo(), [open, setOpen] = useState<TreatmentRow | "new" | "paste" | null>(null), [text, setText] = useState(""), read = readFees(text);
  return (
    <>
      <div className="head"><h1>Fees</h1><p className="buttons"><button type="button" onClick={() => setOpen("new")}>Add a treatment</button><button type="button" className="secondary" onClick={() => setOpen("paste")}>Paste a list</button></p></div>
      {(open === "new" || (open && typeof open === "object")) && <One key={typeof open === "object" ? open.id : "new"} t={typeof open === "object" ? open : null} close={() => setOpen(null)} />}
      {open === "paste" && <form className="card" onSubmit={(e) => { e.preventDefault(); d.run(async () => { await send("/api/treatments", { list: read.list }); setText(""); setOpen(null); return `Added ${read.list.length} treatments.`; }); }}>
        <h2>Paste your fee list</h2><p className="field"><label htmlFor="fees">One treatment on each line: name, class, fee, and minutes if you have them</label><textarea id="fees" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Crown\tMajor\t1450\t60\nFilling, one surface\tBasic\t210\t45"} /></p>
        {read.problems.length > 0 && <div className="error" role="alert"><ul>{read.problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul></div>}
        {read.list.length > 0 && <div className="wide"><table><caption>This is what we read</caption><thead><tr><th>Treatment</th><th>Class</th><th className="num">Fee</th><th className="num">Minutes</th></tr></thead><tbody>{read.list.slice(0, 40).map((t, i) => <tr key={i}><td>{t.name}{t.second > 0 && ", two visits"}</td><td>{CLASS[t.cls]}</td><td className="num">{usd(t.fee)}</td><td className="num">{t.minutes}</td></tr>)}</tbody></table></div>}
        <p className="buttons"><button disabled={!read.list.length || d.busy}>{`Add ${read.list.length || "the"} treatment${read.list.length === 1 ? "" : "s"}`}</button><button type="button" className="quiet" onClick={() => setOpen(null)}>Cancel</button></p></form>}
      {d.say}
      {list.length === 0 ? !open && <p className="blank">No fees yet. Add your treatments once, then pick them for each patient.</p> : <ul className="fees">{list.map((t) => <li key={t.id}><Tooth work={workOf(t.name)} size={44} /><span><b>{t.name}</b><small>{CLASS[t.cls]}{t.code && `, ${t.code}`}, {t.minutes} min{t.second > 0 && ` and ${t.second} min, ${t.gap_low} to ${t.gap_high} days later`}</small></span><b className="num">{usd(t.fee)}</b><span className="buttons"><button type="button" className="quiet" aria-label={`Change ${t.name}`} onClick={() => { setOpen(t); scrollTo({ top: 0 }); }}>Change</button><button type="button" className="quiet" aria-label={`Remove ${t.name}`} onClick={() => d.run(async () => { await send(`/api/treatments/${t.id}`, {}, "DELETE"); return `${t.name} is removed. Plans that use it keep it.`; })}>Remove</button></span></li>)}</ul>}
    </>
  );
}
