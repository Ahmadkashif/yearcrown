import { APIError } from "better-auth/api";
import { ZodError, type ZodType } from "zod";
import { product } from "../../product.config.ts";
import { env } from "./env.ts";
import { Oops } from "./errors.ts";
import { limit } from "./limit.ts";
import { assertCanWrite } from "./plans.ts";
import { openShare, type Visit } from "./share.ts";
import { currentWorkspace, type Workspace } from "./workspace.ts";

type Params = Record<string, string>;
type Context = { params: Promise<Params> };
type Answer = Response | object | void;

/** A change must come from our own pages. Browsers always send Origin with these requests. */
export function assertSameOrigin(req: Request) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  if (req.headers.get("origin") !== env.appUrl) throw new Oops(403, "This request did not come from our site. Reload the page and try again.", "bad_origin");
}

/** Runs a handler and turns any error into JSON that is safe to show. */
export async function answer(req: Request, run: () => Promise<Answer> | Answer): Promise<Response> {
  try {
    assertSameOrigin(req);
    const out = await run();
    return out instanceof Response ? out : Response.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const say = (status: number, error: string, code: string, fields?: Params) => Response.json({ error, code, fields }, { status, headers: { "cache-control": "no-store" } });
    if (e instanceof Oops) return say(e.status, e.message, e.code);
    if (e instanceof ZodError) {
      const fields = Object.fromEntries(e.issues.map((i) => [i.path.join("."), i.message]));
      return say(400, Object.entries(fields).map(([k, v]) => (k ? `${k}: ${v}` : v)).join(". "), "invalid", fields);
    }
    if (e instanceof APIError) return say(e.statusCode, e.body?.message ?? "That did not work.", String(e.body?.code ?? "auth"));
    console.error(req.method, new URL(req.url).pathname, e);
    return say(500, "Something went wrong on our side. Your data is safe. Please try again.", "server");
  }
}

type Options = {
  /** Only owners may call it. */
  owner?: boolean;
  /** Allowed even when the trial has ended, such as export or choosing a plan. */
  always?: boolean;
};

/**
 * Wraps every route that touches workspace data:
 *   export const POST = api(async ({ ws, body }) => ws.data.insert("note", await body(NewNote)));
 * Checks sign-in, membership, role, origin, trial and rate, then runs yours.
 */
export function api(run: (x: { ws: Workspace; req: Request; params: Params; body: <T>(schema: ZodType<T>) => Promise<T> }) => Promise<Answer> | Answer, { owner, always }: Options = {}) {
  return (req: Request, ctx: Context = { params: Promise.resolve({}) }) =>
    answer(req, async () => {
      const ws = await currentWorkspace(req.headers);
      if (!ws) throw new Oops(401, "Sign in first.", "signed_out");
      if (owner && ws.role !== "owner") throw new Oops(403, "Only an owner of this workspace can do that.", "owner_only");
      if (req.method !== "GET") {
        limit(`write:${ws.userId}`, 600, 60);
        if (!always) assertCanWrite(ws.id);
      }
      return run({ ws, req, params: await ctx.params, body: (schema) => json(req, schema) });
    });
}

/**
 * Wraps a route that a visitor with a share link calls. The folder must be named [token].
 *   export const POST = visitor<Supplier>("supplier", async ({ visit, body }) => { visit.update(await body(Reply)); });
 */
export function visitor<T extends object>(kind: string, run: (x: { visit: Visit<T>; req: Request; body: <B>(schema: ZodType<B>) => Promise<B> }) => Promise<Answer> | Answer) {
  return (req: Request, ctx: Context) => answer(req, async () =>
    run({ visit: openShare<T>((await ctx.params).token, kind, addressOf(req.headers), { writing: req.method !== "GET" }), req, body: (schema) => json(req, schema, 50_000) }));
}

/** Reads a request in pieces and stops at the limit, whatever the Content-Length says. */
async function readUpTo(req: Request, max: number): Promise<Uint8Array<ArrayBuffer>> {
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw new Oops(413, `That is too big. The limit is ${Math.floor(max / 1e6)} MB.`);
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

export async function json<T>(req: Request, schema: ZodType<T>, max = 2e6): Promise<T> {
  let given: unknown;
  const text = new TextDecoder().decode(await readUpTo(req, max));
  try { given = JSON.parse(text); } catch { throw new Oops(400, "The request was not valid JSON."); }
  return schema.parse(given);
}

/** The files and fields of an upload form. */
export async function form(req: Request, maxMb = product.uploads.maxMb): Promise<FormData> {
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("multipart/form-data")) throw new Oops(400, "Send the file as a form.");
  const bytes = await readUpTo(req, maxMb * 1e6 + 100_000);
  try { return await new Response(bytes, { headers: { "content-type": type } }).formData(); } catch { throw new Oops(400, "The upload was cut short. Try again."); }
}

/** A person's address for rate limits on public routes. */
export const addressOf = (headers: Headers) => headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown";

export function download(body: BodyInit, name: string, type: string, { inline = false } = {}) {
  return new Response(body, {
    headers: {
      "content-type": type,
      "content-disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}
