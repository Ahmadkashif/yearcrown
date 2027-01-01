import Stripe from "stripe";
import { product, type Plan } from "../../product.config.ts";
import { counters as own } from "../product/limits.ts";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { Oops } from "./errors.ts";

export type WorkspaceRow = { id: string; sample: number; plan: string; trial_ends_at: string; stripe_customer: string | null; stripe_subscription: string | null; stripe_status: string | null };

export const trialEnd = (from = new Date()) => new Date(from.getTime() + product.trialDays * 86400_000).toISOString();
const row = (id: string) => db().prepare("select * from workspace where id = ?").get(id) as WorkspaceRow;

/** Billing is on only when the owner has set the key, the webhook secret and a price for every plan. */
export const billingOn = () => !!(env.stripeKey && env.stripeWebhookSecret && product.plans.every((p) => p.stripePriceEnv && env.named(p.stripePriceEnv)));

export type Standing = { plan: Plan; state: "sample" | "trial" | "paid" | "ended"; trialEndsAt: string; canWrite: boolean; billing: boolean };

/** While billing is off nobody can pay, so a trial does not run out. */
export function standing(workspaceId: string): Standing {
  const w = row(workspaceId);
  const paid = w.stripe_status && ["active", "trialing", "past_due"].includes(w.stripe_status) ? product.plans.find((p) => p.id === w.plan) : undefined;
  const base = { trialEndsAt: w.trial_ends_at, billing: billingOn() };
  if (w.sample) return { ...base, plan: product.trial, state: "sample", canWrite: true };
  if (paid) return { ...base, plan: paid, state: "paid", canWrite: true };
  const over = base.billing && w.trial_ends_at < new Date().toISOString();
  return { ...base, plan: product.trial, state: over ? "ended" : "trial", canWrite: !over };
}

export function assertCanWrite(workspaceId: string) {
  if (!standing(workspaceId).canWrite) throw new Oops(402, "Your free trial has ended. Choose a plan to make changes. You can still read and export everything.", "trial_ended");
}

const counters: Record<string, (id: string, opts: { invitationCounted?: boolean }) => number> = {
  members: (id, { invitationCounted }) =>
    (db().prepare("select count(*) n from member where organizationId = ?").get(id) as { n: number }).n +
    (invitationCounted ? 0 : (db().prepare("select count(*) n from invitation where organizationId = ? and status = 'pending' and expiresAt > ?").get(id, new Date().toISOString()) as { n: number }).n),
  storageMb: (id) => (db().prepare("select coalesce(sum(bytes), 0) n from file where workspace_id = ?").get(id) as { n: number }).n / 1e6,
  ...own,
};

export function usage(workspaceId: string) {
  const { plan } = standing(workspaceId);
  return Object.entries(plan.limits).filter(([k]) => counters[k]).map(([name, max]) => ({ name, used: counters[name](workspaceId, {}), max }));
}

/** Refuses when `adding` more would go past the plan. */
export function assertRoom(workspaceId: string, name: string, { adding = 1, invitationCounted = false } = {}) {
  const { plan } = standing(workspaceId);
  const max = plan.limits[name];
  if (max === undefined || !counters[name]) throw new Error(`No limit or counter called ${name}`);
  if (counters[name](workspaceId, { invitationCounted }) + adding > max) {
    const what = name === "storageMb" ? `${max} MB of files` : `${max} ${name}`;
    throw new Oops(402, `Your ${plan.name} plan allows ${what}. Remove some or choose a bigger plan.`, "plan_limit");
  }
}

// Stripe. Nothing below runs until billingOn().

const stripe = () => {
  if (!billingOn()) throw new Oops(409, "Payments are not switched on yet. Your free trial goes on until they are.", "billing_off");
  // Without this the library sends Stripe the server's system details and an id it keeps in the home folder.
  return new Stripe(env.stripeKey!, { telemetry: false });
};

export async function checkoutUrl(workspaceId: string, planId: string, email: string) {
  const s = stripe();
  const plan = product.plans.find((p) => p.id === planId);
  if (!plan) throw new Oops(400, "Choose one of the plans on the page.");
  const w = row(workspaceId);
  if (w.sample) throw new Oops(403, "Create an account first. This is a sample workspace.");
  if (standing(workspaceId).state === "paid") return portalUrl(workspaceId);
  const session = await s.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: env.named(plan.stripePriceEnv!)!, quantity: 1 }],
    ...(w.stripe_customer ? { customer: w.stripe_customer } : { customer_email: email }),
    client_reference_id: workspaceId,
    subscription_data: { metadata: { workspace: workspaceId } },
    success_url: `${env.appUrl}/app/settings?paid=1`,
    cancel_url: `${env.appUrl}/app/settings`,
  });
  return session.url!;
}

export async function portalUrl(workspaceId: string) {
  const customer = row(workspaceId).stripe_customer;
  if (!customer) throw new Oops(409, "This workspace has no paid plan yet.");
  return (await stripe().billingPortal.sessions.create({ customer, return_url: `${env.appUrl}/app/settings` })).url;
}

/** Checks the signature, then stores the plan. Safe when Stripe sends an event twice or out of order. */
export async function stripeWebhook(body: string, signature: string, fetchSubscription = (id: string) => stripe().subscriptions.retrieve(id)) {
  const s = stripe();
  let event: Stripe.Event;
  try {
    event = await s.webhooks.constructEventAsync(body, signature, env.stripeWebhookSecret!);
  } catch {
    throw new Oops(400, "Bad signature.");
  }
  if (db().prepare("select 1 from stripe_event where id = ?").get(event.id)) return;
  if (event.type.startsWith("customer.subscription.")) {
    // Ask for the state as it is now. The one inside the event may be old.
    const sub = await fetchSubscription((event.data.object as Stripe.Subscription).id);
    const plan = product.plans.find((p) => env.named(p.stripePriceEnv!) === sub.items.data[0]?.price.id);
    const w = db().prepare("select * from workspace where id = ?").get(sub.metadata.workspace ?? "") as WorkspaceRow | undefined;
    const live = !["canceled", "incomplete_expired"].includes(sub.status);
    // A late event about an older subscription must not end a newer one.
    if (w && (live || w.stripe_subscription === sub.id)) {
      db().prepare("update workspace set plan = ?, stripe_customer = ?, stripe_subscription = ?, stripe_status = ? where id = ?")
        .run(plan?.id ?? w.plan, typeof sub.customer === "string" ? sub.customer : sub.customer.id, sub.id, sub.status, w.id);
    }
  }
  db().prepare("insert or ignore into stripe_event (id) values (?)").run(event.id);
}

/** So nobody keeps paying for a workspace that was deleted. */
export async function stopSubscription(workspaceId: string) {
  const w = row(workspaceId) as WorkspaceRow | undefined;
  if (!w?.stripe_subscription || ["canceled", "incomplete_expired"].includes(w.stripe_status ?? "")) return;
  await stripe().subscriptions.cancel(w.stripe_subscription);
}
