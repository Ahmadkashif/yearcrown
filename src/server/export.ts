import { strToU8, zipSync } from "fflate";
import { db } from "./db.ts";
import { listFiles, readFile } from "./files.ts";
import { workspacesOf } from "./workspace.ts";

const quoted = (v: unknown) => {
  if (v === null || v === undefined) return "";
  let s = Buffer.isBuffer(v) ? v.toString("base64") : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; // a spreadsheet must not run it as a formula
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
export const csv = (names: string[], rows: Record<string, unknown>[]) => [names.join(","), ...rows.map((r) => names.map((n) => quoted(r[n])).join(","))].join("\r\n") + "\r\n";

/** Every table that has a workspace_id. New product tables are picked up without any work. */
export const workspaceTables = () =>
  (db().prepare("select m.name from sqlite_master m join pragma_table_info(m.name) c where m.type = 'table' and c.name = 'workspace_id' order by m.name").all() as { name: string }[]).map((r) => r.name);

/** A zip with one CSV and one JSON for each table, plus the uploaded files. */
export function exportWorkspace(workspaceId: string): Uint8Array<ArrayBuffer> {
  const out: Record<string, Uint8Array> = {};
  const put = (name: string, rows: Record<string, unknown>[], columns = Object.keys(rows[0] ?? {})) => {
    out[`${name}.csv`] = strToU8(csv(columns, rows));
    out[`${name}.json`] = strToU8(JSON.stringify(rows, null, 2));
  };
  for (const table of workspaceTables()) {
    const columns = (db().prepare("select name from pragma_table_info(?)").all(table) as { name: string }[]).map((c) => c.name).filter((c) => c !== "workspace_id");
    put(table, db().prepare(`select ${columns.map((c) => `"${c}"`)} from "${table}" where workspace_id = ?`).all(workspaceId) as Record<string, unknown>[], columns);
  }
  put("members", db().prepare("select u.name, u.email, m.role, m.createdAt as joined from member m join user u on u.id = m.userId where m.organizationId = ?").all(workspaceId) as Record<string, unknown>[], ["name", "email", "role", "joined"]);
  for (const f of listFiles(workspaceId)) {
    try { out[`files/${f.id}-${f.name}`] = new Uint8Array(readFile(workspaceId, f.id).data); } catch { /* the row is still in file.csv */ }
  }
  return zipSync(out, { level: 6 });
}

export function exportAccount(userId: string) {
  const all = (sql: string) => db().prepare(sql).all(userId);
  return {
    account: all("select id, name, email, emailVerified, createdAt, updatedAt from user where id = ?")[0],
    workspaces: workspacesOf(userId).map(({ id, name, role }) => ({ id, name, role })),
    sessions: all("select createdAt, updatedAt, expiresAt, ipAddress, userAgent from session where userId = ?"),
    history: all("select workspace_id, action, subject, at from audit where user_id = ?"),
  };
}
