import type { Metadata } from "next"; import Link from "next/link";
import { type BenefitRow, chosen, type DentistRow, isWays, practiceOf, type Row, type TreatmentRow, work } from "@/product/charts"; import { day, partText, stops, usd } from "@/product/words"; import type { ItemIn } from "@/product/shapes"; import { today } from "@/server/zone"; import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Patients" };
const GROUPS = [["question", "The patient has a question"], ["draft", "Not approved yet"], ["approved", "Waiting for the patient's answer"], ["accepted", "Under way"], ["closed", "Closed"]] as const;
export default async function Page() {
  const ws = await pageWorkspace(), rows = ws.data.list<Row>("chart", { order: "updated_at", desc: true }), p = practiceOf(ws), now = today(ws);
  const list = rows.map((r) => {
    const items = JSON.parse(r.items) as ItemIn[], w = r.state === "closed" ? null : work(r, p), way = isWays(w) ? chosen(r, w) : null, next = way ? stops(items, way).find((s) => s.parts.some((x) => !(x.part === "last" ? x.item.did?.finish : x.item.did?.start))) : undefined;
    return { r, items, stuck: !!w && !isWays(w), patient: way?.bill.patient, less: isWays(w) && way ? w.soon.bill.patient - way.bill.patient : 0, next, late: !!next && r.state !== "draft" && next.day < now, group: r.answer === "question" && r.state === "approved" ? "question" : r.state };
  });
  const steps = [[ws.data.list<TreatmentRow>("treatment").length > 0, "/app/fees", "Add your fees", "Paste the list from a spreadsheet, or type the ones you use most."], [ws.data.list<BenefitRow>("benefit").length > 0, "/app/plans", "Add a benefit plan", "Copy the percents and the yearly maximum from one benefit summary."], [ws.data.list<DentistRow>("dentist").length > 0, "/app/settings", "Say who the dentists are", "Only a dentist can approve a plan."], [rows.length > 0, "/app/charts/new", "Plan the first patient", "Have the benefit check of one patient at hand."]] as const, left = steps.some((s) => !s[0]);
  return (
    <>
      <div className="head"><h1>Patients</h1><p className="buttons"><Link href="/app/charts/new" className="button">Plan a patient</Link></p></div>
      {left && <section className="card first" aria-labelledby="first"><h2 id="first">Getting ready</h2><ol>{steps.map(([ok, to, name, say]) => <li key={to} data-ok={ok || undefined}>{ok ? <><b>{name}</b><small>Done</small></> : <><Link href={to}>{name}</Link><small>{say}</small></>}</li>)}</ol></section>}
      {GROUPS.map(([k, title]) => { const these = list.filter((x) => x.group === k); return these.length > 0 && <section key={k} aria-labelledby={"g-" + k}><h2 id={"g-" + k}>{title}</h2><ul className="charts" data-k={k}>{these.map(({ r, items, stuck, patient, less, next, late }) => <li key={r.id}><Link href={`/app/charts/${r.id}`}>{r.label}</Link><span className="what">{r.question && k === "question" ? r.question : stuck ? <em className="error">The dates can&apos;t all be met</em> : next ? <><b data-late={late || undefined}>{late ? "Was planned for" : "Next"} {day(next.day)}</b> {next.parts.map(partText).join(", ")}</> : items.length ? "All visits done" : "No treatments yet"}</span><span className="sum">{patient !== undefined && <><b>{usd(patient)}</b><small>patient pays{less > 0 && `, ${usd(less)} less than all at once`}</small></>}</span></li>)}</ul></section>; })}
    </>
  );
}
