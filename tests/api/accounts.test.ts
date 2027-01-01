import { existsSync } from "node:fs";
import { join as path } from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { clearOldSamples } from "@/server/workspace";
import { Browser, join, lastMail, password, pdf, signUp, upload } from "./helpers";
import { benefitOf } from "./make";

const count = (sql: string, ...a: unknown[]) => (db().prepare(`select count(*) n from ${sql}`).get(...a) as { n: number }).n;
const people = async (o: { ok: Browser["ok"]; ws: string }) => (await o.ok("GET", `/api/auth/organization/list-members?organizationId=${o.ws}`)).members as { id: string; role: string; user: { email: string } }[];

test("sign up, sign out, sign in; the password is stored hashed", async () => {
  const p = await signUp();
  await p.ok("POST", "/api/auth/sign-out", {});
  expect((await p.get("/api/benefits")).status).toBe(401);
  expect((await p.post("/api/auth/sign-in/email", { email: p.email, password: "wrong password" })).status).toBe(401);
  await p.ok("POST", "/api/auth/sign-in/email", { email: p.email, password });
  expect((await p.get("/api/benefits")).status).toBe(200);
  expect(JSON.stringify(db().prepare("select * from account").all())).not.toContain(password);
});

test("the cookie can't be read by scripts or sent from other sites", async () => {
  const res = await new Browser().post("/api/auth/sign-up/email", { name: "C", email: "cookie@example.com", password });
  expect(res.headers.getSetCookie().find((c) => c.includes("session_token"))).toMatch(/HttpOnly.*SameSite=Lax/i);
});

test("short passwords are refused", async () => {
  expect((await new Browser().post("/api/auth/sign-up/email", { name: "S", email: "short@example.com", password: "short" })).status).toBe(400);
});

test("password reset works once and signs out every device", async () => {
  const p = await signUp();
  const b = new Browser();
  await b.ok("POST", "/api/auth/request-password-reset", { email: p.email });
  const token = /token=([\w-]+)/.exec(lastMail(p.email)!.body)![1];
  await b.ok("POST", "/api/auth/reset-password", { token, newPassword: "a brand new password" });
  expect((await p.get("/api/benefits")).status).toBe(401);
  expect((await b.post("/api/auth/reset-password", { token, newPassword: "another new password" })).status).toBe(400);
  expect((await b.post("/api/auth/sign-in/email", { email: p.email, password })).status).toBe(401);
  await b.ok("POST", "/api/auth/sign-in/email", { email: p.email, password: "a brand new password" });
});

test("asking to reset an unknown address looks the same", async () => {
  const p = await signUp();
  const ask = async (email: string) => { const r = await new Browser().post("/api/auth/request-password-reset", { email }); return [r.status, await r.text()]; };
  expect(await ask("nobody@example.com")).toEqual(await ask(p.email));
  expect(lastMail("nobody@example.com")).toBeUndefined();
});

test("an invitation brings one person in, with the role given, and only that person", async () => {
  const o = await signUp();
  const inv = await o.ok("POST", "/api/auth/organization/invite-member", { email: "guest@example.com", role: "member" });
  expect(lastMail("guest@example.com")!.body).toContain(`/invite/${inv.id}`);
  const thief = await signUp(null);
  expect((await thief.post("/api/auth/organization/accept-invitation", { invitationId: inv.id })).status).toBe(403);
  const g = await signUp(null, "guest@example.com");
  await g.ok("POST", "/api/auth/organization/accept-invitation", { invitationId: inv.id });
  expect((await people(o)).map((m) => [m.user.email, m.role])).toEqual([[o.email, "owner"], ["guest@example.com", "member"]]);
  expect((await g.post("/api/auth/organization/accept-invitation", { invitationId: inv.id })).ok).toBe(false);
});

test("a member can't do what an owner can", async () => {
  const o = await signUp();
  const m = await join(o);
  const [boss, me] = await people(o);
  for (const [url, body] of [
    ["/api/auth/organization/invite-member", { email: "x@example.com", role: "member" }],
    ["/api/auth/organization/update-member-role", { memberId: me.id, role: "owner" }],
    ["/api/auth/organization/remove-member", { memberIdOrEmail: boss.id }],
    ["/api/auth/organization/update", { data: { name: "Mine now" } }],
    ["/api/auth/organization/delete", {}],
    ["/api/billing/checkout", { plan: "team" }],
    ["/api/billing/portal", {}],
  ] as const) expect([url, (await m.post(url, { organizationId: o.ws, ...body })).status]).toEqual([url, expect.toSatisfy((s: number) => s >= 400 && s < 500)]);
  expect((await m.get("/api/workspace/export")).status).toBe(403);
  expect((await people(o)).map((x) => x.role)).toEqual(["owner", "member"]);
});

test("there are only two roles", async () => {
  const o = await signUp();
  for (const role of ["admin", "owner,member", "king"]) expect((await o.post("/api/auth/organization/invite-member", { email: "r@example.com", role })).ok).toBe(false);
  const m = await join(o);
  const id = (await people(o)).find((x) => x.user.email === m.email)!.id;
  expect((await o.post("/api/auth/organization/update-member-role", { memberId: id, role: "admin" })).ok).toBe(false);
});

test("a workspace never loses its last owner", async () => {
  const o = await signUp();
  const m = await join(o);
  expect((await o.post("/api/auth/organization/leave", { organizationId: o.ws })).ok).toBe(false);
  expect((await o.post("/api/auth/delete-user", { password })).status).toBe(403);
  const id = (await people(o)).find((x) => x.user.email === m.email)!.id;
  await o.ok("POST", "/api/auth/organization/update-member-role", { memberId: id, role: "owner" });
  await o.ok("POST", "/api/auth/delete-user", { password });
  expect((await people(m)).map((x) => x.role)).toEqual(["owner"]);
  expect(JSON.stringify(db().prepare("select * from audit where workspace_id = ? and user_id is null").all(m.ws))).toContain("Deleted account");
});

test("deleting an account needs the password, and removes the workspace, rows and files", async () => {
  const o = await signUp();
  await o.ok("POST", "/api/benefits", benefitOf("Mine"));
  await o.ok("POST", "/api/files", upload("a.pdf", pdf));
  const folder = path(env.dataDir, "files", o.ws);
  expect(existsSync(folder)).toBe(true);
  expect((await o.post("/api/auth/delete-user", { password: "wrong password" })).ok).toBe(false);
  await o.ok("POST", "/api/auth/delete-user", { password });
  expect([count("user where id = ?", o.userId), count("organization where id = ?", o.ws), count("benefit where workspace_id = ?", o.ws), count("file where workspace_id = ?", o.ws), count("audit where workspace_id = ?", o.ws)]).toEqual([0, 0, 0, 0, 0]);
  expect(existsSync(folder)).toBe(false);
});

test("the export holds every row and file", async () => {
  const o = await signUp();
  await o.ok("POST", "/api/benefits", benefitOf('=1+1 "hi", ok'));
  const { file } = await o.ok("POST", "/api/files", upload("plan.pdf", pdf));
  const zip = unzipSync(new Uint8Array(await (await o.get("/api/workspace/export")).arrayBuffer()));
  expect(strFromU8(zip["benefit.csv"])).toContain(`"'=1+1 ""hi"", ok"`);
  expect(JSON.parse(strFromU8(zip["benefit.json"]))[0].name).toBe('=1+1 "hi", ok');
  expect(strFromU8(zip[`files/${file.id}-plan.pdf`])).toBe(pdf);
  expect(strFromU8(zip["members.csv"])).toContain(o.email);
  const mine = await o.ok("GET", "/api/account/export");
  expect(mine.account.email).toBe(o.email);
  expect(JSON.stringify(mine)).not.toMatch(/token|password/i);
});

test("a sample needs no account, is separate, and goes when you sign up or after a day", async () => {
  const s = new Browser();
  await s.ok("POST", "/api/sample");
  expect((await s.ok("GET", "/api/benefits")).benefits).toHaveLength(3);
  expect((await s.post("/api/workspaces", { name: "Free ride" })).status).toBe(403);
  expect((await s.post("/api/auth/organization/invite-member", { organizationId: (db().prepare("select id from workspace where sample = 1").get() as { id: string }).id, email: "x@example.com", role: "member" })).status).toBe(403);
  await s.ok("POST", "/api/auth/sign-up/email", { name: "Real", email: "real@example.com", password });
  await s.ok("POST", "/api/workspaces", { name: "Real" });
  expect((await s.ok("GET", "/api/benefits")).benefits).toHaveLength(0);
  expect(count("workspace where sample = 1")).toBe(0);

  await new Browser().ok("POST", "/api/sample");
  db().prepare("update workspace set created_at = '2020-01-01' where sample = 1").run();
  expect(await clearOldSamples()).toBe(1);
  expect(count("user where isAnonymous = 1")).toBe(0);
});

test("changes are kept in the history with who, before and after", async () => {
  const o = await signUp();
  const { benefit: note } = await o.ok("POST", "/api/benefits", benefitOf("One"));
  await o.ok("PATCH", `/api/benefits/${note.id}`, benefitOf("Two"));
  const row = db().prepare("select * from audit where workspace_id = ? and action = 'benefit.changed'").get(o.ws) as Record<string, string>;
  expect([row.user_id, JSON.parse(row.before).name, JSON.parse(row.after).name]).toEqual([o.userId, "One", "Two"]);
});
