import { expect, test } from "vitest"; import { approvedBefore, type Approval } from "@/product/approvals"; import { item } from "@/product/demo"; import { db } from "@/server/db"; import { scoped } from "@/server/scoped"; import { Browser, join, type Person, signUp } from "./helpers"; import { approved, dentist, patient } from "./make";
const words = async (bytes: ArrayBuffer) => { const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs"), d = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise; let t = ""; for (let i = 1; i <= d.numPages; i++) t += (await (await d.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n"; return t.replace(/\s+/g, " "); };
const rows = (id: string) => db().prepare("select * from approval where chart_id = ? order by created_at, ended_at is null").all(id) as Approval[], before = (p: Person, id: string) => approvedBefore({ id: p.ws, data: scoped(p.ws) } as never, id), frozen = async (p: Person, id: string) => (await p.ok("GET", `/api/charts/${id}`)).chart.frozen as string;
const old = [item("r", "Root canal, back tooth", "19"), item("d", "Crown", "30")];

test("anyone can delete a draft, and only an owner a plan that was approved once", async () => {
  const p = await signUp(), desk = await join(p), draft = await patient(p); expect((await desk.call("DELETE", `/api/charts/${draft}`)).status).toBe(200);
  const id = await approved(p), at = `/api/charts/${id}`, no = async () => { const r = await desk.call("DELETE", at); expect(r.status).toBe(403); expect((await r.json()).error).toMatch(/^A dentist approved this plan\. Only an owner can delete it\. Ask person\d+\.$/); };
  await no(); const first = (await p.ok("GET", at)).chart.finished_at; expect(first).toBeTruthy();
  // Opening it again, emptying it or closing it doesn't take the mark away.
  await desk.ok("POST", `${at}/reopen`); await no(); await p.ok("POST", `${at}/approve`, { agree: true }); await p.ok("POST", `${at}/close`); await no(); await desk.ok("PATCH", at, { items: [] }); await no(); expect((await p.ok("GET", at)).chart.finished_at).toBe(first);
  expect((await p.call("DELETE", at)).status).toBe(200);
});

const ways: [string, (b: Browser, at: string) => Promise<Response>][] = [["a change of a treatment", (b, at) => b.call("PATCH", at, { items: [item("x", "Crown", "3")] })], ["another way", (b, at) => b.call("PATCH", at, { way: "soon" })], ["opening it again", (b, at) => b.post(`${at}/reopen`)], ["a move by hand", (b, at) => b.post(`${at}/move`, { item: "d", start: "2027-10-11", finish: "2027-10-25" })], ["planning the rest again", (b, at) => b.post(`${at}/rest`, { from: "2027-11-01" })]];
test.each(ways)("%s keeps what was approved and what the patient said", async (_, change) => {
  const p = await signUp(), id = await approved(p), at = `/api/charts/${id}`, sheet = await frozen(p, id), { code, link } = await p.ok("POST", `${at}/code`), by = (await p.ok("GET", at)).chart.approved_at;
  await new Browser().ok("PUT", `/api/shared/${link.url.split("/s/")[1]}`, { code, answer: "question", question: "Can I come on a Friday?" }); expect(before(p, id)).toEqual([]);
  expect((await change(p, at)).status).toBe(200); expect((await p.ok("GET", at)).chart).toMatchObject({ state: "draft", frozen: null, approved_by: null, answer: null });
  expect(rows(id)).toEqual([expect.objectContaining({ sheet, last: sheet, approved_by: "Dr. Example", approved_at: by, answer: "question", question: "Can I come on a Friday?", ended_at: expect.any(String) })]);
  expect(before(p, id)).toEqual([expect.objectContaining({ by: "Dr. Example", patient: JSON.parse(sheet).way.bill.patient, question: "Can I come on a Friday?", moved: false })]);
});
test("a yes is kept, a note ends nothing, and each approval has its own place", async () => {
  const p = await signUp(), id = await approved(p), at = `/api/charts/${id}`, { code, link } = await p.ok("POST", `${at}/code`); await new Browser().ok("PUT", `/api/shared/${link.url.split("/s/")[1]}`, { code, answer: "yes" }); await p.ok("PATCH", at, { note: "Call first" }); expect(before(p, id)).toEqual([]);
  await p.ok("POST", `${at}/reopen`); await p.ok("POST", `${at}/approve`, { agree: true }); await p.ok("PATCH", at, { way: "soon" }); const all = before(p, id); expect(all).toHaveLength(2); expect(all.map((b) => b.answer.slice(0, 15)).sort()).toEqual(["The patient had", "The patient sai"]);
});
test("recorded visits don't change what was approved, and both pages can be printed", async () => {
  const p = await signUp(), id = await approved(p, old, "2026-12-07"), at = `/api/charts/${id}`, sheet = await frozen(p, id); await p.ok("POST", `${at}/visit`, { item: "r", start: "2026-12-08", finish: "2026-12-08", paid: 40000 }); const last = await frozen(p, id); await p.ok("POST", `${at}/rest`, { from: "2027-01-11" });
  const [a] = rows(id); expect(a.sheet).toBe(sheet); expect(a.last).toBe(last); expect(last).not.toBe(sheet); expect(before(p, id)[0].moved).toBe(true);
  const text = async (q: string) => { const r = await p.get(`${at}/paper?before=${a.id}${q}`); expect(r.status).toBe(200); return words(await r.arrayBuffer()); }, one = await text(""), two = await text("&with=visits"); for (const t of [one, two]) { expect(t).toContain("Earlier plan, not in use any more"); expect(t).toContain("Approved by Dr. Example"); expect(t).toContain("The plan was changed on"); } expect(one).not.toContain("(done)"); expect(two).toContain("(done)");
  const q = await signUp(), other = await approved(q); expect((await q.get(`/api/charts/${other}/paper?before=${a.id}`)).status).toBe(404); expect((await q.get(`${at}/paper?before=${a.id}`)).status).toBe(404); expect((await p.get(`${at}/paper?before=${rows(other)[0].id}`)).status).toBe(404);
});
test("deleting a plan deletes its approvals, and the history keeps no treatment and no sum", async () => {
  const p = await signUp(), id = await approved(p, old, "2026-12-07"), at = `/api/charts/${id}`; await p.ok("POST", `${at}/visit`, { item: "r", start: "2026-12-08", finish: "2026-12-08", paid: 41234 }); await p.ok("POST", `${at}/reopen`); expect(rows(id)).toHaveLength(1); await p.ok("DELETE", at); expect(rows(id)).toEqual([]);
  const left = JSON.stringify(db().prepare("select action, subject, before, after from audit where workspace_id = ? and action not like 'benefit%'").all(p.ws)); expect(left).toContain("Chart 7"); expect(left).toContain("2026-12-08"); expect(left).not.toMatch(/Root canal|Crown|41234|patient"/);
  const q = await signUp(); await dentist(q); const long = `/api/charts/${await patient(q, ["2", "3", "4", "5", "12", "13"].map((t, k) => item("abcdef"[k], "Crown", t)))}`; await q.ok("PATCH", long, { way: "best" }); await q.ok("POST", `${long}/approve`, { agree: true }); expect(JSON.stringify(db().prepare("select after from audit where workspace_id = ? and action = 'plan.approved'").all(q.ws))).not.toContain("Crown");
});
