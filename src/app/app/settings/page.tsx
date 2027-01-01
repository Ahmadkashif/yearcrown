import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do, InviteForm, RenameForm } from "@/client/account-forms";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
import { standing, usage } from "@/server/plans";
import { DentistForm, PracticeForm } from "@/client/practice-forms";
import { type DentistRow, practiceOf } from "@/product/charts";
import { usd } from "@/product/words";
import { dayOf } from "@/server/zone";
import { Zone } from "./zone";
import { workspacesOf } from "@/server/workspace";

export const metadata: Metadata = { title: "Practice" };

type Person = { id: string; userId: string; name: string; email: string; role: string };
type Invitation = { id: string; email: string; role: string };

export default async function Page() {
  const ws = await pageWorkspace();
  const owner = ws.role === "owner";
  const people = db().prepare("select m.id, m.userId, u.name, u.email, m.role from member m join user u on u.id = m.userId where m.organizationId = ? order by m.createdAt").all(ws.id) as Person[];
  const waiting = db().prepare("select id, email, role from invitation where organizationId = ? and status = 'pending' and expiresAt > ? order by createdAt").all(ws.id, new Date().toISOString()) as Invitation[];
  const s = standing(ws.id);
  const practice = practiceOf(ws), dentists = ws.data.list<DentistRow>("dentist");
  const others = workspacesOf(ws.userId).filter((w) => w.id !== ws.id);
  const visits = <section aria-labelledby="visits"><h2 id="visits">Visits</h2>{owner ? <PracticeForm p={practice} /> : <p>Phone {practice.phone || "not given"}. A visit is {practice.sitting} minutes at most, with {practice.pace} days or more between two. A year of waiting must save {usd(practice.worth)} to be suggested. An owner can change this.</p>}</section>;
  if (ws.sample) return <><h1>Practice</h1>{visits}<Zone ws={ws} /><p className="note">In your own account you also invite people, name the dentists and choose a plan here. <Link href="/sign-up">Create account</Link></p></>;
  return (
    <>
      <h1>Practice</h1>
      {owner && <RenameForm id={ws.id} name={ws.name} />}
      {visits}
      <Zone ws={ws} />
      <section aria-labelledby="dentists"><h2 id="dentists">Dentists</h2><p>Only a dentist can approve a plan. Their name stands on the patient&apos;s page.</p>{owner ? people.map((p) => <DentistForm key={p.id} userId={p.userId} user={p.name} had={dentists.find((d) => d.user_id === p.userId) ?? null} />) : <ul>{dentists.map((d) => <li key={d.id}>{d.name}</li>)}{!dentists.length && <li>None named yet. Ask an owner.</li>}</ul>}</section>
      {others.length > 0 && <section aria-labelledby="sw"><h2 id="sw">Your other practices</h2><ul>{others.map((w) => <li key={w.id}>{w.name} <Do path="/api/auth/organization/set-active" body={{ organizationId: w.id }} then="/app">Open</Do></li>)}</ul></section>}

      <section aria-labelledby="people">
        <h2 id="people">People</h2>
        <ul>{people.map((p) => (
          <li key={p.id}>
            {p.name} ({p.email}), {p.role}{" "}
            {owner && p.userId !== ws.userId && <>
              <Do path="/api/auth/organization/update-member-role" body={{ memberId: p.id, role: p.role === "owner" ? "member" : "owner", organizationId: ws.id }}>{p.role === "owner" ? "Make member" : "Make owner"}</Do>
              <Do path="/api/auth/organization/remove-member" body={{ memberIdOrEmail: p.id, organizationId: ws.id }} confirm={`Remove ${p.name}?`}>Remove</Do>
            </>}
          </li>
        ))}</ul>
        {owner && waiting.length > 0 && <><h3>Invited</h3><ul>{waiting.map((i) => (
          <li key={i.id}>{i.email}, {i.role}. Link to send them: <code>{env.appUrl}/invite/{i.id}</code> <Do path="/api/auth/organization/cancel-invitation" body={{ invitationId: i.id }}>Cancel</Do></li>
        ))}</ul></>}
        {owner && <InviteForm />}
      </section>

      <section aria-labelledby="plan">
        <h2 id="plan">Plan</h2>
        <p>{s.plan.name}{s.state === "trial" && s.billing && ` until ${dayOf(ws, s.trialEndsAt)}`}{s.state === "ended" && ", ended"}</p>
        <ul>{usage(ws.id).map((u) => <li key={u.name}>{u.name === "charts" ? "Patients planned this month" : u.name === "members" ? "People" : "Files, MB"}: {Math.ceil(u.used)} of {u.max}</li>)}</ul>
        {!s.billing && <p>Free while we&apos;re starting out. We&apos;ll ask before we charge.</p>}
        {owner && s.billing && (s.state === "paid"
          ? <Do path="/api/billing/portal" then="url">Change plan or card</Do>
          : <ul>{product.plans.map((p) => <li key={p.id}>{p.name}, {p.monthly} {p.currency} a month <Do path="/api/billing/checkout" body={{ plan: p.id }} then="url">{`Choose ${p.name}`}</Do></li>)}</ul>)}
      </section>

      {owner && <section aria-labelledby="data">
        <h2 id="data">Data</h2>
        <p><a href="/api/workspace/export" download>Download everything as one file</a></p>
        <Do path="/api/auth/organization/delete" body={{ organizationId: ws.id }} confirm={`Delete ${ws.name} and all its patients' plans for everyone? This can't be undone.`} then="/app">Delete this practice</Do>
      </section>}
      {!owner && <Do path="/api/auth/organization/leave" body={{ organizationId: ws.id }} confirm={`Leave ${ws.name}?`} then="/app">Leave this practice</Do>}
    </>
  );
}
