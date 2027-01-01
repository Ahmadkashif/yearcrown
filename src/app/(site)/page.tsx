import Link from "next/link"; import { Do } from "@/client/account-forms"; import { Jaw } from "@/client/jaw"; import { Tooth } from "@/client/tooth"; import { Turn } from "@/client/turn"; import { today } from "@/server/zone"; import study from "@/engine/study.json"; 
const $ = (n: number) => "$" + n.toLocaleString("en-US"), P = study.patientPays;
export default function Home() {
  const year = Number(today({ id: "" }).slice(0, 4));
  return (
    <>
      <section className="hero"><div className="hero-say"><h1>Some crowns should wait for January</h1><p>Dental insurance starts over each benefit year. Yearcrown finds the visit dates that cost your patient least, inside the limits the dentist sets.</p><div className="buttons"><Link className="button big" href="/sign-up">Plan a patient</Link><Do path="/api/sample" then="/app">Look at a sample practice</Do></div></div><Turn year={year} /></section>

      <section className="waits"><h2>The dentist sets the limits first</h2><p className="under">Money never moves a tooth that hurts. For each treatment the dentist says one of three things, and approves the finished plan by name.</p>
        <ol><li><Tooth work="root" size={150} /><h3>Can&apos;t wait</h3><p>It gets the first visit, whatever the insurance pays.</p></li><li><Tooth work="filling" size={150} /><h3>Finish by a date</h3><p>It may move for a better price, but never past that day.</p></li><li><Tooth work="crown" size={150} /><h3>Can wait</h3><p>It goes where the insurance pays most. Healing time and order still hold.</p></li></ol></section>

      <section className="counts"><div><h2>What you no longer keep in your head</h2><p>You can split a plan with a calculator. These are the things that make the calculator wrong.</p></div>
        <dl><div><dt>Which visit counts</dt><dd>Many plans count a crown on the day it is cemented, not the day the tooth is prepared. A crown begun in December can use January&apos;s money.</dd></div><div><dt>The year that isn&apos;t January</dt><dd>Some employers&apos; plans start over in July or September.</dd></div><div><dt>What is used already</dt><dd>What the plan paid this year, the deductible met, and money rolled over.</dd></div><div><dt>Waiting periods and &quot;once in five years&quot;</dt><dd>Nothing lands on a day before the plan pays for it.</dd></div><div><dt>The cheaper treatment</dt><dd>When the plan pays only for a metal crown or a silver filling, the patient sees the real difference.</dd></div></dl></section>

      <section className="page-show"><div><h2>One page your patient can read</h2><p>Each visit with its day, what they pay, and what the insurance pays. Print it, or send a link that opens only with a code you tell them.</p><p>They say yes or ask a question on the same page. You see the answer in your list.</p><p><Link href="/how-it-works">See the whole way, step by step</Link></p></div><img src="/shots/patient.webp" alt="A patient's page: what they pay, what the insurance pays, and each visit has its day and its price" width="720" height="1182" loading="lazy" /></section>

      <section className="tested"><h2>Tested on {study.cases} made-up treatment plans, with public fees and real benefits</h2>
        <div className="bars">{([["Everything as soon as possible", P.soon, ""], ["Split the usual way by hand", P.hand, ""], ["Split by Yearcrown", P.suggested, "ours"]] as const).map(([n, v, k]) => <div key={n} data-k={k || undefined}><span>{n}</span><i style={{ width: `${(v / P.soon) * 100}%` }}><b>{$(v)}</b></i></div>)}</div>
        <p>Average cost to the patient. In {study.cases - study.cheaperThanSoon} of the {study.cases} plans there was nothing to save, and it says so. A careful split by hand gets most of the rest. Yearcrown was cheaper than that in {study.suggested.cheaperThanHand}, by {$(study.suggested.byDollars)} on average. It never suggests a wait of more than 12 months, and it skips a small saving for a long wait. <Link href="/method">How we tested it</Link></p></section>

      <section className="last"><Jaw work={{ 0: "crown", 3: "filling" }} gum="#E9A79E" /><div><h2>Try it on the next big treatment plan</h2><p>You need the benefit check and your fees. The dentist says what can wait.</p><Link className="button big" href="/sign-up">Plan a patient</Link></div></section>
    </>);
}
