import { db } from "../server/db.ts"; import { dayOf, today } from "../server/zone.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted by the kit. */
export const counters: Record<string, (workspaceId: string) => number> = {
  /** Patients whose plan was made in this calendar month, by the practice's own clock. */
  charts: (id) => {
    const month = today({ id }).slice(0, 7);
    const made = db().prepare("select created_at from chart where workspace_id = ? and created_at >= ?").all(id, new Date(Date.now() - 32 * 864e5).toISOString()) as { created_at: string }[];
    return made.filter((x) => dayOf({ id }, x.created_at).slice(0, 7) === month).length;
  },
};
