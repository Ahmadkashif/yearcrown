import { db } from "@/server/db";

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
export const routes = import.meta.glob("../../src/app/api/**/route.ts") as Record<string, () => Promise<Record<string, Handler>>>;
const table = Object.entries(routes).map(([file, load]) => {
  const path = file.replace("../../src/app", "").replace("/route.ts", "");
  const names = [...path.matchAll(/\[(?:\.\.\.)?(\w+)\]/g)].map((m) => m[1]);
  const pattern = new RegExp(`^${path.replace(/\[\.\.\.\w+\]/, "(.+)").replace(/\[\w+\]/g, "([^/]+)")}$`);
  return { path, names, pattern, load };
});

let next = 0;
/** A browser with its own cookies and address. It calls the route handlers directly, so no server is needed. */
export class Browser {
  cookies = new Map<string, string>();
  address = `10.0.${next >> 8}.${next++ & 255}`;
  origin: string | null = process.env.APP_URL!;

  async call(method: string, url: string, body?: unknown): Promise<Response> {
    const full = new URL(url, process.env.APP_URL);
    const route = table.filter((r) => r.pattern.test(full.pathname)).sort((a, b) => a.names.length - b.names.length)[0];
    if (!route) throw new Error(`No route for ${url}`);
    const headers = new Headers({ "x-forwarded-for": this.address, cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ") });
    if (this.origin && method !== "GET") headers.set("origin", this.origin);
    const form = body instanceof FormData;
    if (body !== undefined && !form) headers.set("content-type", "application/json");
    const req = new Request(full, { method, headers, body: form ? body : body === undefined ? undefined : JSON.stringify(body) });
    const handler = (await route.load())[method];
    if (!handler) return new Response(null, { status: 405 });
    const values = route.pattern.exec(full.pathname)!.slice(1);
    const res = await handler(req, { params: Promise.resolve(Object.fromEntries(route.names.map((n, i) => [n, decodeURIComponent(values[i])]))) });
    for (const c of res.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(c)!;
      if (/max-age=0/i.test(c)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    return res;
  }
  get(url: string) { return this.call("GET", url); }
  post(url: string, body: unknown = {}) { return this.call("POST", url, body); }
  /** Calls, expects success, and returns the JSON. */
  async ok<T = any>(method: string, url: string, body?: unknown): Promise<T> {
    const res = await this.call(method, url, body);
    if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${await res.text()}`);
    return res.json() as Promise<T>;
  }
}

export const password = "correct horse battery";
let people = 0;
export async function signUp(workspace: string | null = "Workshop", email = `person${++people}@example.com`) {
  const b = new Browser();
  const { user } = await b.ok("POST", "/api/auth/sign-up/email", { name: email.split("@")[0], email, password });
  const ws = workspace ? await b.ok<{ id: string }>("POST", "/api/workspaces", { name: workspace }) : null;
  return Object.assign(b, { email, userId: user.id as string, ws: ws?.id as string });
}
export type Person = Awaited<ReturnType<typeof signUp>>;

/** Brings a new person into the owner's workspace. */
export async function join(owner: Person, role = "member"): Promise<Person> {
  const guest = await signUp(null);
  const inv = await owner.ok("POST", "/api/auth/organization/invite-member", { email: guest.email, role });
  await guest.ok("POST", "/api/auth/organization/accept-invitation", { invitationId: inv.id });
  return Object.assign(guest, { ws: owner.ws });
}
export const lastMail = (to: string) => db().prepare("select * from outbox where to_address = ? order by id desc").get(to) as { subject: string; body: string } | undefined;
export const upload = (name: string, data: BlobPart, type = "") => { const f = new FormData(); f.set("file", new File([data], name, { type })); return f; };
export const pdf = "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF";
