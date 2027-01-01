import Database from "better-sqlite3";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { db, migrate } from "@/server/db";
import { env } from "@/server/env";
import { limit } from "@/server/limit";
import { scoped } from "@/server/scoped";

const workspace = (id: string) => { db().prepare("insert into organization (id, name, slug, createdAt) values (?, ?, ?, '2026-01-01')").run(id, id, id); return scoped(id); };

test("migrations run once, in order, and all or nothing", () => {
  const dir = mkdtempSync(join(env.dataDir, "m-"));
  const d = new Database(":memory:");
  writeFileSync(join(dir, "0002.sql"), "insert into t values (1);");
  writeFileSync(join(dir, "0001.sql"), "create table t (x);");
  expect(migrate(d, dir)).toEqual(["0001.sql", "0002.sql"]);
  expect(migrate(d, dir)).toEqual([]);
  writeFileSync(join(dir, "0003.sql"), "create table u (x); nonsense;");
  expect(() => migrate(d, dir)).toThrow();
  expect(d.prepare("select 1 from sqlite_master where name = 'u'").get()).toBeUndefined();
  writeFileSync(join(dir, "0001.sql"), "create table t (x, y);");
  expect(() => migrate(d, dir)).toThrow("0001.sql changed");
});

test("scoped rows stay in their workspace, whatever is passed in", () => {
  const a = workspace("wa"), b = workspace("wb");
  const note = a.insert<{ id: string; workspace_id: string }>("treatment", { name: "A", cls: "A", fee: 1, minutes: 5, workspace_id: "wb" });
  expect(note.workspace_id).toBe("wa");
  expect(b.find("treatment", note.id)).toBeUndefined();
  expect(() => b.update("treatment", note.id, { name: "B" })).toThrow("not found");
  expect(() => b.remove("treatment", note.id)).toThrow("not found");
  expect(a.update<{ workspace_id: string }>("treatment", note.id, { workspace_id: "wb", name: "A2" }).workspace_id).toBe("wa");
  expect([a.count("treatment"), b.count("treatment")]).toEqual([1, 0]);
  expect(a.list("treatment", { where: { name: "A2" } })).toHaveLength(1);
});

test("scoped refuses unknown columns and tables without a workspace", () => {
  const a = workspace("wc");
  expect(() => a.list("treatment", { order: "name; drop table treatment" })).toThrow("no column");
  expect(() => a.insert("treatment", { name: "x", 'evil" text': 1 })).toThrow("no column");
  expect(() => a.list("user")).toThrow("workspace_id");
});

test("a limit counts within its window", () => {
  limit("t", 2, 60); limit("t", 2, 60);
  expect(() => limit("t", 2, 60)).toThrow("Too many");
  db().prepare("update hit set resets_at = 0 where key = 't'").run();
  expect(() => limit("t", 2, 60)).not.toThrow();
});
