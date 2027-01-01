"use client";
import { useState } from "react"; import type { BenefitRow } from "@/product/charts"; import type { StandingIn } from "@/product/shapes"; import { BenefitForm } from "./benefits-desk"; import { cents, dollars, In, need, Pick, useDo } from "./bits";
export type Start = { label: string; benefitId: string; standing: StandingIn; from_day: string; as_of: string };
/** Where the patient stands with the insurance today. Used for a new patient and for a change. */
export function StandingForm({ start, benefits, button, save, close }: { start: Start; benefits: BenefitRow[]; button: string; save: (s: Start) => Promise<void>; close?: () => void }) {
  const d = useDo(), [plan, setPlan] = useState(start.benefitId), [adding, setAdding] = useState(benefits.length === 0), s = start.standing;
  return (
    <>
      {adding && <BenefitForm b={null} close={() => setAdding(false)} made={(id) => setPlan(id)} />}
      <form className="card" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>, zero = (k: string, what: string) => (v[k]?.trim() ? need(cents(v[k]), what) : 0); d.run(async () => { if (!plan) throw new Error("Choose a benefit plan, or add one"); await save({ label: v.label, benefitId: plan, as_of: v.as_of, from_day: v.from_day, standing: { used: zero("used", "what was used"), deductibleMet: zero("met", "the deductible"), carry: zero("carry", "what is carried over"), waits: { A: v.waitA || null, B: v.waitB || null, C: v.waitC || null }, ends: v.ends || null } }); }); }}>
        <div className="grid"><In label="Chart number or initials" name="label" defaultValue={start.label} required maxLength={40} hint="Please don't enter a full name" /><Pick label="Benefit plan" value={plan} onChange={(e) => (e.target.value === "+" ? setAdding(true) : setPlan(e.target.value))} options={[["", "Choose"], ...benefits.map((b) => [b.id, b.name] as const), ["+", "Add a new plan"]]} /></div>
        <fieldset><legend>What the insurance says today</legend><div className="grid"><In label="Benefits checked on" name="as_of" type="date" defaultValue={start.as_of} required /><In label="Paid by the plan so far this benefit year" name="used" inputMode="decimal" defaultValue={dollars(s.used)} hint="In dollars. 0 if nothing yet" /><In label="Deductible already met" name="met" inputMode="decimal" defaultValue={dollars(s.deductibleMet)} hint="In dollars" /></div></fieldset>
        <In label="First day the patient can come" name="from_day" type="date" defaultValue={start.from_day} required />
        <details open={!!(s.carry || s.ends || s.waits.A || s.waits.B || s.waits.C) || undefined}><summary>Waiting periods, rollover and end of coverage</summary><div className="grid"><In label="Preventive is paid from" name="waitA" type="date" defaultValue={s.waits.A ?? ""} /><In label="Basic is paid from" name="waitB" type="date" defaultValue={s.waits.B ?? ""} /><In label="Major is paid from" name="waitC" type="date" defaultValue={s.waits.C ?? ""} hint="Leave empty when there is no waiting period" /><In label="Rolled over into next year" name="carry" inputMode="decimal" defaultValue={s.carry ? dollars(s.carry) : ""} hint="Extra maximum in dollars" /><In label="Coverage ends on" name="ends" type="date" defaultValue={s.ends ?? ""} hint="If you know of it, such as a job that ends" /></div></details>
        {d.say}<p className="buttons"><button disabled={d.busy}>{button}</button>{close && <button type="button" className="quiet" onClick={close}>Cancel</button>}</p>
      </form>
    </>
  );
}
