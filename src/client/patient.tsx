"use client";
import { useState } from "react"; import type { Sheet } from "@/product/charts"; import { day, ESTIMATE, usd } from "@/product/words"; import { send } from "./send"; import { Years } from "./years";
type Got = { sheet: Omit<Sheet, "label">; answer: string | null; question: string | null };
/** The patient types the code from the practice, sees the visits, and says yes or asks. */
export function Patient({ token, practice }: { token: string; practice: string }) {
  const at = `/api/shared/${token}`, [code, setCode] = useState(""), [got, setGot] = useState<Got | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [asking, setAsking] = useState(false), [q, setQ] = useState("");
  const run = async (f: () => Promise<void>) => { if (busy) return; setBusy(true); setError(""); try { await f(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  if (!got) return <main className="mine"><p className="from">{practice}</p><h1>A page for you</h1><form className="codebox" onSubmit={(e) => { e.preventDefault(); run(async () => setGot(await send<Got>(at, { code }))); }}><p className="field"><label htmlFor="code">Type the code of 6 numbers that the practice gave you</label><input id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required /></p><p role="alert" className="error">{error}</p><button disabled={busy || code.length !== 6}>Open my page</button></form><p className="hint">No code? Call the practice. They can give you a new one.</p></main>;
  const { sheet: s, answer } = got, patient = s.way.bill.patient, less = s.soon.patient - patient, max = s.way.bill.years.some((y) => y.left !== null), say = (body: object, next: Partial<Got>) => run(async () => { await send(at, { code, ...body }, "PUT"); setGot({ ...got, ...next }); setAsking(false); });
  return (
    <main className="mine">
      <p className="from">{s.practice}</p><h1>Your treatment plan</h1><p>Approved by {s.dentist} on {day(s.on, true)}. Your insurance was checked on {day(s.asOf)}.</p>
      {s.message && <p className="note">{s.message}</p>}
      <div className="pay"><div>You pay about<b>{usd(patient)}</b></div><div>Your insurance pays about<b>{usd(s.way.bill.plan)}</b></div></div>
      {less > 0 && max && <p>Your insurance pays only up to a limit each benefit year. These dates use the limit of more than one year, so you pay {usd(less)} less than with everything as soon as possible.</p>}
      <Years items={s.items} way={s.way} max={null} small says="you pay" />
      <p>{ESTIMATE}</p>
      <section className="stack" aria-labelledby="ans"><h2 id="ans">Is this plan all right for you?</h2>
        {answer === "yes" ? <p role="status" className="good">You said yes. {s.practice} will book the visits with you.</p> : answer === "question" ? <p role="status" className="good">Your question is with {s.practice}. They will get back to you.</p> : null}
        {answer !== "yes" && !asking && <p className="buttons"><button type="button" className="big" disabled={busy} onClick={() => say({ answer: "yes" }, { answer: "yes", question: null })}>Yes, this plan is fine</button><button type="button" className="secondary big" onClick={() => setAsking(true)}>{answer === "question" ? "Ask something else" : "I have a question"}</button></p>}
        {answer === "yes" && !asking && <p><button type="button" className="quiet" onClick={() => setAsking(true)}>I have a question after all</button></p>}
        {asking && <form onSubmit={(e) => { e.preventDefault(); say({ answer: "question", question: q }, { answer: "question", question: q }); }}><p className="field"><label htmlFor="q">Your question</label><textarea id="q" rows={4} maxLength={600} required value={q} onChange={(e) => setQ(e.target.value)} /></p><p className="buttons"><button disabled={busy}>Send my question</button><button type="button" className="quiet" onClick={() => setAsking(false)}>Cancel</button></p></form>}
        <p role="alert" className="error">{error}</p></section>
      <p>Pain, swelling or a broken tooth can&apos;t wait for a date on this page.{s.phone ? <> Call {s.practice} at <a href={`tel:${s.phone.replace(/[^\d+]/g, "")}`}>{s.phone}</a>.</> : <> Call {s.practice} right away.</>}</p>
    </main>
  );
}
