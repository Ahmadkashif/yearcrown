import { db } from "./db.ts";

export type Actor = { workspaceId: string; userId: string | null; userName: string };
export type AuditRow = { id: number; user_name: string; action: string; subject: string | null; before: string | null; after: string | null; at: string };

/** Adds a line to the workspace's history. Give before and after when a value was changed. */
export function record(who: Actor, action: string, subject?: string | null, before?: unknown, after?: unknown) {
  const text = (v: unknown) => (v === undefined ? null : typeof v === "string" ? v : JSON.stringify(v));
  db().prepare("insert into audit (workspace_id, user_id, user_name, action, subject, before, after) values (?, ?, ?, ?, ?, ?, ?)")
    .run(who.workspaceId, who.userId, who.userName, action, subject ?? null, text(before), text(after));
}

export function history(workspaceId: string, { before = Number.MAX_SAFE_INTEGER, count = 100 } = {}): AuditRow[] {
  return db().prepare("select id, user_name, action, subject, before, after, at from audit where workspace_id = ? and id < ? order by id desc limit ?")
    .all(workspaceId, before, Math.min(count, 500)) as AuditRow[];
}
