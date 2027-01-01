import { expect, test } from "vitest";
import { db } from "@/server/db";
import { openShare } from "@/server/share";
import { approved } from "./make";
import { Browser, type Person, signUp } from "./helpers";

const tokenIn = (url: string) => url.split("/s/")[1];
let right = "";
async function shared() {
  const p = await signUp();
  const note = { id: await approved(p) }, { code } = await p.ok("POST", `/api/charts/${note.id}/code`);
  right = code;
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "chart", id: note.id, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  return { p, note, ask, token };
}
const answer = (token: string, b = new Browser()) => b.post(`/api/shared/${token}`, { code: right });
const title = (token: string) => openShare<{ label: string }>(token, "chart", "10.9.9.9").row.label;

test("a patient without an account opens one plan with the code, and accepts it", async () => {
  const { p, token, note } = await shared();
  expect(token).toMatch(/^[\w-]{22}$/);
  const res = await answer(token), text = await res.text(); expect(res.status).toBe(200); expect(text).toContain("Root canal"); expect(text).not.toMatch(/Chart 7|code_hash|standing/);
  expect((await new Browser().call("PUT", `/api/shared/${token}`, { code: right, answer: "yes" })).status).toBe(200);
  expect((await p.ok("GET", `/api/charts/${note.id}`)).chart).toMatchObject({ state: "accepted", answer: "yes" });
  expect(db().prepare("select user_name, subject from audit where workspace_id = ? and action = 'plan.accepted'").get(p.ws)).toEqual({ user_name: "Patient (by link)", subject: "Chart 7" });
});

test("the address alone shows nothing, and wrong codes lock it", async () => {
  const { token } = await shared(), b = new Browser(), bad = right === "000000" ? "000001" : "000000";
  const tries = []; for (let i = 0; i < 9; i++) tries.push((await b.post(`/api/shared/${token}`, { code: bad })).status);
  expect(tries).toEqual([...Array(8).fill(403), 423]); expect((await answer(token)).status).toBe(423);
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => title(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, note, token } = await shared();
  await p.ok("DELETE", `/api/charts/${note.id}`);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { note, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "chart", id: note.id, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(title(token)).toBe("Chart 7");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(title(now)).toBe("Chart 7");
    expect(() => title(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("answers are limited by link, guesses by address, and other sites can't answer", async () => {
  const { token } = await shared();
  const evil = new Browser();
  evil.origin = "https://evil.example.com";
  expect((await answer(token, evil)).status).toBe(403);
  const byLink: number[] = [];
  for (let i = 0; i < 31; i++) byLink.push((await answer(token)).status);
  expect([byLink[0], byLink.at(-1)]).toEqual([200, 429]);
  const one = new Browser();
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), one)).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
