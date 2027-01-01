import { createHash, createHmac, randomUUID } from "node:crypto";
import { shareable } from "../product/shares.ts";
import { record as addHistory } from "./audit.ts";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { notFound, Oops } from "./errors.ts";
import { limit } from "./limit.ts";
import { scoped } from "./scoped.ts";
import type { Workspace } from "./workspace.ts";
import { dayOf } from "./zone.ts";

type ShareRow = { id: string; workspace_id: string; kind: string; record_id: string; version: number; token_hash: string; expires_at: string; off_at: string | null; opened_at: string | null };
/** `until` and `opened` are days in the workspace's time zone, to show. */
export type Share = { url: string; expiresAt: string; openedAt: string | null; until: string; opened: string | null };

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
/** 128 bits in 22 characters. Made from the server's secret, so a member can see the same link again though it is not stored. */
const tokenOf = (id: string, version: number) => createHmac("sha256", env.authSecret).update(`share:${id}:${version}`).digest().subarray(0, 16).toString("base64url");
const inDays = (days: number) => new Date(Date.now() + days * 86400_000).toISOString();

function rowFor(ws: Workspace, kind: string, recordId: string) {
  if (!shareable.includes(kind)) throw new Oops(400, "That can't be shared by a link.");
  ws.data.get(kind, recordId); // 404 unless it is this workspace's
  return db().prepare("select * from share where workspace_id = ? and kind = ? and record_id = ?").get(ws.id, kind, recordId) as ShareRow | undefined;
}
const working = (r: ShareRow | undefined): r is ShareRow => !!r && !r.off_at && r.expires_at > new Date().toISOString();

/** The link as it is now, or null when there is none that works. */
export function getShare(ws: Workspace, kind: string, recordId: string): Share | null {
  const r = rowFor(ws, kind, recordId);
  if (!working(r)) return null;
  const token = tokenOf(r.id, r.version);
  // Only differs when AUTH_SECRET was changed. The link shown from now on must be the one that works.
  if (hash(token) !== r.token_hash) db().prepare("update share set token_hash = ? where id = ?").run(hash(token), r.id);
  return { url: `${env.appUrl}/s/${token}`, expiresAt: r.expires_at, openedAt: r.opened_at, until: dayOf(ws, r.expires_at), opened: r.opened_at && dayOf(ws, r.opened_at) };
}

/** The same link every time while it works. A new one if there was none, if it ended, or if `renew` is set. */
export function makeShare(ws: Workspace, kind: string, recordId: string, { days = 90, renew = false } = {}): Share {
  const old = rowFor(ws, kind, recordId);
  if (!working(old) || renew) {
    const id = old?.id ?? randomUUID();
    const version = (old?.version ?? 0) + 1;
    db().prepare(`insert into share (id, workspace_id, kind, record_id, version, token_hash, expires_at, created_by) values (?, ?, ?, ?, ?, ?, ?, ?)
      on conflict (id) do update set version = excluded.version, token_hash = excluded.token_hash, expires_at = excluded.expires_at, off_at = null, opened_at = null`)
      .run(id, ws.id, kind, recordId, version, hash(tokenOf(id, version)), inDays(days), ws.userId);
    ws.record(old ? "link.renewed" : "link.made", kind);
  }
  return getShare(ws, kind, recordId)!;
}

/** Moves the end date of a working link without changing its address. */
export function extendShare(ws: Workspace, kind: string, recordId: string, days: number): Share {
  const r = rowFor(ws, kind, recordId);
  if (!working(r)) throw new Oops(409, "That link has ended. Make a new one.");
  db().prepare("update share set expires_at = ? where id = ?").run(inDays(days), r.id);
  return getShare(ws, kind, recordId)!;
}

export function stopShare(ws: Workspace, kind: string, recordId: string) {
  const r = rowFor(ws, kind, recordId);
  if (!working(r)) return;
  db().prepare("update share set off_at = ? where id = ?").run(new Date().toISOString(), r.id);
  ws.record("link.stopped", kind);
}

export type Visit<T> = {
  workspaceId: string;
  workspaceName: string;
  /** The one row this link is for. Show only the fields the visitor needs. */
  row: T;
  /** Changes that row and no other. Pass only fields you chose, never a whole request. */
  update: (change: Partial<T>) => T;
  /** Adds to the history under the visitor's label, for example the supplier's name. */
  record: (who: string, action: string, subject?: string | null, before?: unknown, after?: unknown) => void;
};

/** Opens a link for someone without an account. Unknown, ended and switched-off links all look the same. */
export function openShare<T extends object>(token: string, kind: string, address: string, { writing = false } = {}): Visit<T> {
  limit(`share-address:${address}`, 120, 60);
  const gone = () => new Oops(404, "This link does not work any more. Ask the person who sent it for a new one.", "link_gone");
  if (!/^[\w-]{22}$/.test(token)) throw gone();
  const r = db().prepare("select * from share where token_hash = ? and kind = ?").get(hash(token), kind) as ShareRow | undefined;
  if (!working(r)) throw gone();
  if (writing) limit(`share-write:${r.id}`, 30, 3600);
  else limit(`share-read:${r.id}`, 600, 3600);
  const data = scoped(r.workspace_id);
  const row = data.find<T>(kind, r.record_id);
  if (!row) throw gone();
  if (!writing) db().prepare("update share set opened_at = ? where id = ?").run(new Date().toISOString(), r.id);
  const { name } = db().prepare("select name from organization where id = ?").get(r.workspace_id) as { name: string } ?? {};
  if (!name) throw notFound();
  return {
    workspaceId: r.workspace_id,
    workspaceName: name,
    row,
    update: (change) => data.update<T>(kind, r.record_id, change as Record<string, unknown>),
    record: (who, ...rest) => addHistory({ workspaceId: r.workspace_id, userId: null, userName: `${who} (by link)` }, ...rest),
  };
}
