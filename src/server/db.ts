import Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { env } from "./env.ts";

const kept = globalThis as typeof globalThis & { __db?: Database.Database };

/** The one database connection. Opens on first use and brings the tables up to date. */
export function db(): Database.Database {
  if (!kept.__db) {
    const d = new Database(join(env.dataDir, "app.db"), { timeout: 5000 });
    d.pragma("journal_mode = WAL");
    d.pragma("synchronous = NORMAL");
    d.pragma("foreign_keys = ON");
    migrate(d);
    kept.__db = d;
  }
  return kept.__db;
}

export function closeDb() {
  kept.__db?.close();
  kept.__db = undefined;
}

/** Runs migrations/*.sql in name order, each once. A file that already ran must not change. */
export function migrate(d: Database.Database, dir = join(/* turbopackIgnore: true */ process.cwd(), "migrations")): string[] {
  const ran: string[] = [];
  d.transaction(() => {
    d.exec("create table if not exists migrations (name text primary key, hash text not null, ran_at text not null default (datetime('now')))");
    const done = new Map(d.prepare("select name, hash from migrations").all().map((r) => [(r as { name: string }).name, (r as { hash: string }).hash]));
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      const sql = readFileSync(join(dir, name), "utf8");
      const hash = createHash("sha256").update(sql).digest("hex");
      if (done.has(name)) {
        if (done.get(name) !== hash) throw new Error(`Migration ${name} changed after it ran. Put the change in a new file.`);
        continue;
      }
      d.exec(sql);
      d.prepare("insert into migrations (name, hash) values (?, ?)").run(name, hash);
      ran.push(name);
    }
  }).immediate();
  return ran;
}
