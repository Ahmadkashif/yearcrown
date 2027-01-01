import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { addressOf } from "./api.ts";
import { Oops } from "./errors.ts";
import { openShare, type Visit } from "./share.ts";
import { currentUser, currentWorkspace, type Workspace } from "./workspace.ts";

/** For pages: the workspace, or a redirect to where one is made. */
export async function pageWorkspace(): Promise<Workspace> {
  const h = await headers();
  const ws = await currentWorkspace(h);
  if (ws) return ws;
  redirect((await currentUser(h)) ? "/welcome" : "/sign-in");
}
export const pageUser = async () => currentUser(await headers());

/** For the page behind a share link: the one record, or "not found". */
export async function pageShare<T extends object>(kind: string, token: string): Promise<Visit<T>> {
  const h = await headers();
  try { return openShare<T>(token, kind, addressOf(h)); } catch (e) {
    if (e instanceof Oops && e.status === 404) notFound();
    throw e;
  }
}
