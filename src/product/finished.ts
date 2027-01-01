import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Workspace } from "../server/workspace.ts";

/** The database marks a record the first time it is finished. The mark stays when someone opens the record again. */
export type Finished = { finished_at: string | null };
export const canDelete = (ws: Pick<Workspace, "role">, row: Finished) => ws.role === "owner" || !row.finished_at;

/** Says who can do it. Everyone in a workspace sees these names on the Workspace page. */
export function askOwner(ws: Pick<Workspace, "id">, todo = "delete it") {
  const names = (db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner' order by m.createdAt").all(ws.id) as { name: string }[]).map((o) => o.name);
  return `Only an owner can ${todo}. Ask ${names.length > 3 ? `${names.slice(0, 3).join(", ")} or another owner` : names.join(" or ")}.`;
}
/** Only an owner can delete a record that was finished once, or any of its papers. */
export function assertCanDelete(ws: Pick<Workspace, "id" | "role">, row: Finished, why: string, todo?: string) {
  if (!canDelete(ws, row)) throw new Oops(403, `${why} ${askOwner(ws, todo)}`, "owner_only");
}
