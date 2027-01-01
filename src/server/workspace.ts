import { randomUUID } from "node:crypto";
import { auth, destroyWorkspace } from "./auth.ts";
import { type Actor, record } from "./audit.ts";
import { db } from "./db.ts";
import { Oops } from "./errors.ts";
import { type Scoped, scoped } from "./scoped.ts";
import { firstZone } from "./zone.ts";

export type User = { id: string; name: string; email: string; emailVerified: boolean; isAnonymous: boolean };
export type Role = "owner" | "member";
export type Workspace = Actor & {
  userId: string;
  id: string;
  name: string;
  role: Role;
  sample: boolean;
  user: User;
  /** This workspace's rows only. */
  data: Scoped;
  /** Adds a line to this workspace's history. */
  record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void;
};

export async function currentUser(headers: Headers): Promise<{ user: User; active: string | null } | null> {
  const s = await auth().api.getSession({ headers });
  if (!s) return null;
  return { user: { ...s.user, isAnonymous: !!s.user.isAnonymous }, active: s.session.activeOrganizationId ?? null };
}

export type Membership = { id: string; name: string; role: Role; sample: number };
export const workspacesOf = (userId: string) =>
  db().prepare(`select o.id, o.name, m.role, w.sample from member m join organization o on o.id = m.organizationId join workspace w on w.id = o.id
    where m.userId = ? order by w.created_at`).all(userId) as Membership[];

/** The workspace this person is working in. Membership is read again every time, so removing someone works at once. */
export async function currentWorkspace(headers: Headers): Promise<Workspace | null> {
  const who = await currentUser(headers);
  if (!who) return null;
  const all = workspacesOf(who.user.id);
  const w = all.find((x) => x.id === who.active) ?? all[0];
  if (!w) return null;
  const actor: Actor & { userId: string } = { workspaceId: w.id, userId: who.user.id, userName: who.user.name };
  return { ...actor, id: w.id, name: w.name, role: w.role, sample: !!w.sample, user: who.user, data: scoped(w.id), record: (...a) => record(actor, ...a) };
}

export async function createWorkspace(headers: Headers, name: string) {
  const who = await currentUser(headers);
  if (!who) throw new Oops(401, "Sign in first.", "signed_out");
  if (who.user.isAnonymous) throw new Oops(403, "Create an account to have your own workspace.");
  const made = await auth().api.createOrganization({ headers, body: { name, slug: randomUUID() } });
  if (made) firstZone(made, headers);
  return made;
}

/**
 * Starts a temporary visitor with their own sample workspace. `seed` fills it.
 * Returns the response that carries the sign-in cookie. Old samples are cleared here.
 */
export async function startSample(headers: Headers, seed: (w: { id: string; data: Scoped }) => void | Promise<void>): Promise<Response> {
  await clearOldSamples();
  const res = await auth().api.signInAnonymous({ headers, asResponse: true });
  if (!res.ok) return res;
  const { user } = (await res.clone().json()) as { user: { id: string } };
  const made = await auth().api.createOrganization({ body: { name: "Sample workspace", slug: randomUUID(), userId: user.id } });
  if (!made) throw new Error("Sample workspace was not made");
  firstZone(made, headers);
  await seed({ id: made.id, data: scoped(made.id) });
  return res;
}

export async function clearOldSamples(hours = 24) {
  const before = new Date(Date.now() - hours * 3600_000).toISOString();
  const old = db().prepare("select w.id, m.userId from workspace w join member m on m.organizationId = w.id where w.sample = 1 and w.created_at < ?").all(before) as { id: string; userId: string }[];
  for (const { id, userId } of old) {
    await destroyWorkspace(id);
    db().prepare("delete from user where id = ? and isAnonymous = 1").run(userId);
  }
  return old.length;
}
