import { randomUUID } from "node:crypto";
import { db } from "./db.ts";
import { notFound } from "./errors.ts";

type Row = Record<string, unknown>;
type Value = string | number | bigint | null | Buffer;
const known = new Map<string, Set<string>>();

/** Column names come from the database itself, so a name from a request can never reach the SQL. */
function columns(table: string): Set<string> {
  let c = known.get(table);
  if (!c) {
    c = new Set((db().prepare("select name from pragma_table_info(?)").all(table) as { name: string }[]).map((r) => r.name));
    if (!c.has("workspace_id") || !c.has("id")) throw new Error(`${table} needs the columns id and workspace_id`);
    known.set(table, c);
  }
  return c;
}
const check = (table: string, names: string[]) => {
  const c = columns(table);
  for (const n of names) if (!c.has(n)) throw new Error(`${table} has no column ${n}`);
  return names;
};
const value = (v: unknown): Value => (v === undefined ? null : typeof v === "boolean" ? Number(v) : v !== null && typeof v === "object" && !Buffer.isBuffer(v) ? JSON.stringify(v) : (v as Value));

/**
 * Reads and writes one workspace's rows and no others.
 * For joins and sums write SQL with db(), and always filter by workspace_id.
 */
export function scoped(workspaceId: string) {
  return {
    list<T = Row>(table: string, { where = {}, order = "created_at", desc = false, limit = 1000, offset = 0 }: { where?: Row; order?: string; desc?: boolean; limit?: number; offset?: number } = {}): T[] {
      const keys = check(table, Object.keys(where));
      check(table, [order]);
      const extra = keys.map((k) => ` and "${k}" is ?`).join("");
      return db().prepare(`select * from "${table}" where workspace_id = ?${extra} order by "${order}" ${desc ? "desc" : "asc"}, id limit ? offset ?`)
        .all(workspaceId, ...keys.map((k) => value(where[k])), limit, offset) as T[];
    },
    count(table: string): number {
      columns(table);
      return (db().prepare(`select count(*) n from "${table}" where workspace_id = ?`).get(workspaceId) as { n: number }).n;
    },
    find<T = Row>(table: string, id: string): T | undefined {
      columns(table);
      return db().prepare(`select * from "${table}" where id = ? and workspace_id = ?`).get(id, workspaceId) as T | undefined;
    },
    get<T = Row>(table: string, id: string, what?: string): T {
      const row = this.find<T>(table, id);
      if (!row) throw notFound(what);
      return row;
    },
    insert<T = Row>(table: string, given: Row): T {
      const row: Row = { id: randomUUID(), ...given, workspace_id: workspaceId };
      const keys = check(table, Object.keys(row));
      return db().prepare(`insert into "${table}" (${keys.map((k) => `"${k}"`)}) values (${keys.map(() => "?")}) returning *`).get(...keys.map((k) => value(row[k]))) as T;
    },
    update<T = Row>(table: string, id: string, given: Row, what?: string): T {
      const row: Row = { ...given };
      if (columns(table).has("updated_at") && !("updated_at" in row)) row.updated_at = new Date().toISOString();
      const keys = check(table, Object.keys(row).filter((k) => k !== "id" && k !== "workspace_id"));
      if (!keys.length) return this.get<T>(table, id, what);
      const got = db().prepare(`update "${table}" set ${keys.map((k) => `"${k}" = ?`)} where id = ? and workspace_id = ? returning *`).get(...keys.map((k) => value(row[k])), id, workspaceId);
      if (!got) throw notFound(what);
      return got as T;
    },
    remove<T = Row>(table: string, id: string, what?: string): T {
      columns(table);
      const got = db().prepare(`delete from "${table}" where id = ? and workspace_id = ? returning *`).get(id, workspaceId);
      if (!got) throw notFound(what);
      return got as T;
    },
  };
}
export type Scoped = ReturnType<typeof scoped>;
