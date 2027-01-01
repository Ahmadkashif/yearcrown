import { strFromU8, unzipSync } from "fflate";
import { beforeAll, describe, expect, test } from "vitest";
import { db } from "@/server/db";
import { workspaceTables } from "@/server/export";
import { cases, open } from "./isolation-cases";
import { benefitOf } from "./make";
import { Browser, join, type Person, routes, signUp } from "./helpers";

const paths = Object.keys(routes).map((f) => f.replace("../../src/app", "").replace("/route.ts", ""));
const methods = async (path: string) => Object.keys(await routes[`../../src/app${path}/route.ts`]()).filter((m) => /^[A-Z]+$/.test(m));
let a: Person, b: Person;
beforeAll(async () => { a = await signUp("Alpha"); b = await signUp("Beta"); });

test("every address with an id has an isolation case", () => {
  expect(paths.filter((p) => p.includes("[") && !open.includes(p)).sort()).toEqual(Object.keys(cases).sort());
});

describe.each(Object.keys(cases))("%s", (path) => {
  test("another workspace gets 404 for every method and changes nothing", async () => {
    const url = await cases[path].make(a);
    const dump = () => JSON.stringify(workspaceTables().map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(a.ws)));
    const before = dump();
    for (const m of await methods(path)) expect([m, (await b.call(m, url, m === "GET" || m === "DELETE" ? undefined : (cases[path].change ?? {}))).status]).toEqual([m, 404]);
    expect(dump()).toBe(before);
  });
});

test("lists hold only the workspace's own rows", async () => {
  await a.ok("POST", "/api/benefits", benefitOf("SECRET-A"));
  for (const p of paths.filter((p) => !p.includes("[") && !open.includes(p) && !p.startsWith("/api/account")))
    if ((await methods(p)).includes("GET")) {
      const body = Buffer.from(await (await b.get(p)).arrayBuffer());
      const text = p.endsWith("/export") ? Object.values(unzipSync(body)).map((f) => strFromU8(f)).join("\n") : body.toString();
      expect(text, p).not.toMatch(/SECRET-A|secret\.pdf/);
      expect(text, p).not.toContain(a.email);
      expect(text, p).not.toContain(a.ws);
    }
});

test("a stranger gets 401 everywhere else", async () => {
  const s = new Browser();
  for (const p of paths.filter((p) => !open.includes(p)))
    for (const m of await methods(p)) expect([p, m, (await s.call(m, p.replace("[id]", "some-id-here"), m === "GET" ? undefined : { name: "x" })).status]).toEqual([p, m, 401]);
});

test("naming another workspace in the accounts library does not help", async () => {
  for (const [m, path, body] of [
    ["GET", `/api/auth/organization/get-full-organization?organizationId=${a.ws}`],
    ["GET", `/api/auth/organization/list-members?organizationId=${a.ws}`],
    ["GET", `/api/auth/organization/list-invitations?organizationId=${a.ws}`],
    ["POST", "/api/auth/organization/set-active", { organizationId: a.ws }],
    ["POST", "/api/auth/organization/update", { organizationId: a.ws, data: { name: "stolen" } }],
    ["POST", "/api/auth/organization/delete", { organizationId: a.ws }],
    ["POST", "/api/auth/organization/invite-member", { organizationId: a.ws, email: "x@example.com", role: "owner" }],
  ] as const) expect([path, (await b.call(m, path, body)).status]).toEqual([path, expect.toSatisfy((s: number) => s >= 400 && s < 500)]);
  expect(db().prepare("select name from organization where id = ?").get(a.ws)).toEqual({ name: "Alpha" });
});

test("someone who is removed loses access at once, with the same cookie", async () => {
  const guest = await join(a);
  expect((await guest.ok("GET", "/api/benefits")).benefits.length).toBeGreaterThan(0);
  await a.ok("POST", "/api/auth/organization/remove-member", { memberIdOrEmail: guest.email, organizationId: a.ws });
  expect((await guest.get("/api/benefits")).status).toBe(401);
});

test("every product table belongs to a workspace and goes when it goes", () => {
  const kit = ["account", "invitation", "member", "migrations", "organization", "outbox", "hit", "rateLimit", "session", "stripe_event", "user", "verification", "workspace"];
  const tables = (db().prepare("select name from sqlite_master where type = 'table' and name not like 'sqlite_%'").all() as { name: string }[]).map((t) => t.name);
  for (const t of tables.filter((t) => !kit.includes(t))) {
    const keys = db().prepare("select * from pragma_foreign_key_list(?)").all(t);
    expect(keys, `${t} needs: workspace_id text not null references organization(id) on delete cascade`).toContainEqual(expect.objectContaining({ from: "workspace_id", table: "organization", on_delete: "CASCADE" }));
  }
});
