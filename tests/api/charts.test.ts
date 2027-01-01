import { expect, test } from "vitest"; import { item } from "@/product/demo"; import { db } from "@/server/db"; import { Browser, join, signUp } from "./helpers"; import { approved, dentist, patient } from "./make";
const words = async (bytes: ArrayBuffer) => { const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs"), d = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise; let t = ""; for (let i = 1; i <= d.numPages; i++) t += (await (await d.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" ") + "\n"; return t.replace(/\s+/g, " "); };

test("only a named dentist approves, and only with the box ticked", async () => {
  const p = await signUp(), id = await patient(p), go = (b = p, body: unknown = { agree: true }) => b.post(`/api/charts/${id}/approve`, body); expect((await go()).status).toBe(403); await dentist(p); expect((await go(p, {})).status).toBe(400);
  const desk = await join(p); expect((await desk.post("/api/dentists", { userId: desk.userId, name: "Me", on: true })).status).toBe(403); expect((await go(desk)).status).toBe(403); expect((await go()).status).toBe(200); expect((await go()).status).toBe(409);
});
test("a change ends the approval and the patient's page, but a note for the office doesn't", async () => {
  const p = await signUp(), id = await approved(p), { code, link } = await p.ok("POST", `/api/charts/${id}/code`), see = () => new Browser().post(`/api/shared/${link.url.split("/s/")[1]}`, { code }); expect((await see()).status).toBe(200);
  await p.ok("PATCH", `/api/charts/${id}`, { note: "SECRET-NOTE" }); const page = await (await see()).text(); expect(page).not.toContain("SECRET-NOTE"); expect((await p.ok("GET", `/api/charts/${id}`)).chart.state).toBe("approved");
  await p.ok("PATCH", `/api/charts/${id}`, { from_day: "2027-10-11" }); expect((await p.ok("GET", `/api/charts/${id}`)).chart).toMatchObject({ state: "draft", approved_by: null, frozen: null }); expect((await see()).status).toBe(404); expect((await p.get(`/api/charts/${id}/paper`)).status).toBe(409);
});
test("a move by hand shows its cost and its faults, and a broken limit can't be approved", async () => {
  const p = await signUp(), id = await patient(p); await dentist(p); const before = (await p.ok("GET", `/api/charts/${id}`)).work; expect(before.best.bill.patient).toBeLessThan(before.soon.bill.patient);
  expect((await p.ok("POST", `/api/charts/${id}/move`, { item: "c", start: "2027-10-04", finish: "2027-10-19" })).faults).toBeGreaterThan(-1); expect((await p.ok("POST", `/api/charts/${id}/move`, { item: "r", start: "2027-12-20", finish: "2027-12-20" })).faults).toBeGreaterThan(0); expect((await p.post(`/api/charts/${id}/approve`, { agree: true })).status).toBe(409);
  await p.ok("PATCH", `/api/charts/${id}`, { way: "best" }); expect((await p.post(`/api/charts/${id}/approve`, { agree: true })).status).toBe(200);
});
test("the paper has the visits, the sums and the warning, and no notes", async () => {
  const p = await signUp("Larkspur Dental"), id = await approved(p), res = await p.get(`/api/charts/${id}/paper`); expect(res.headers.get("content-type")).toBe("application/pdf"); const t = await words(await res.arrayBuffer()), { work } = await p.ok("GET", `/api/charts/${id}`);
  for (const s of ["Larkspur Dental", "Approved by Dr. Example", "Root canal, back tooth (tooth 19)", "Crown (tooth 30), second visit", "Benefit year from Jan 1, 2027", "Benefit year from Jan 1, 2028", "estimates, not a promise", `You pay about $${(work.own.bill.patient / 100).toLocaleString("en-US")}`]) expect(t).toContain(s);
});
test("a real payment changes the sums, and the rest can be planned again", async () => {
  const p = await signUp(), id = await approved(p, [item("r", "Root canal, back tooth", "19"), item("d", "Crown", "30")], "2026-12-07"), at = `/api/charts/${id}`, visit = (x: object) => p.post(`${at}/visit`, { item: "r", start: "2026-12-07", finish: "2026-12-07", paid: null, ...x });
  expect((await visit({ start: "2090-01-02", finish: "2090-01-02" })).status).toBe(400); expect((await visit({ paid: 99_999_900 })).status).toBe(400); expect((await visit({ finish: null, paid: 100 })).status).toBe(400); expect((await visit({ paid: 40000 })).status).toBe(200);
  const a = await p.ok("GET", at); expect(a.chart.state).toBe("approved"); expect(a.work.own.bill.lines.find((l: { item: string }) => l.item === "r")).toMatchObject({ plan: 40000, patient: 92000 }); expect(JSON.parse(a.chart.frozen).way.bill.patient).toBe(a.work.own.bill.patient);
  await p.ok("POST", `${at}/rest`, { from: "2027-01-11" }); const b = await p.ok("GET", at); expect(b.chart.state).toBe("draft"); expect(b.work.best.done.find((d: { item: string }) => d.item === "r").start).toBe("2026-12-07"); expect(b.work.best.done.find((d: { item: string }) => d.item === "d").start >= "2027-01-11").toBe(true);
});
test("limits that can't be met, and a circle, are said in words the screen can use", async () => {
  const p = await signUp(), id = await patient(p, [item("a", "Crown", "3", { need: "by", by: "2027-10-06" })]); expect((await p.ok("GET", `/api/charts/${id}`)).work).toMatchObject({ ok: false, why: "dates" });
  await p.ok("PATCH", `/api/charts/${id}`, { items: [item("a", "Crown", "3", { after: [{ id: "b", days: 0 }] }), item("b", "Crown", "4", { after: [{ id: "a", days: 0 }] })] }); expect((await p.ok("GET", `/api/charts/${id}`)).work).toMatchObject({ ok: false, why: "circle" });
  expect((await p.call("PATCH", `/api/charts/${id}`, { items: [item("a", "Crown", "3", { after: [{ id: "zz", days: 0 }] })] })).status).toBe(400);
});
test("every benefit choice works from entry to approval: each month, each way to count, with and without a maximum", async () => {
  const p = await signUp(); await dentist(p); for (let m = 1; m <= 12; m++) { const id = await patient(p, undefined, "2027-10-04", { starts: `${String(m).padStart(2, "0")}-01`, counts: m % 2 ? "start" : "finish", max: m % 3 ? 100000 : null, outside: m % 4 ? [] : ["A"] }); await p.ok("POST", `/api/charts/${id}/approve`, { agree: true }); expect((await p.ok("GET", `/api/charts/${id}`)).work.faults).toEqual([]); }
});
test("the sample practice has patients at every step, and the marks add up", async () => {
  const s = new Browser(); await s.ok("POST", "/api/sample"); const { charts } = await s.ok("GET", "/api/charts"); expect(charts.map((c: { state: string }) => c.state).sort()).toEqual(["accepted", "approved", "draft", "draft"]);
  for (const c of charts) { const { work } = await s.ok("GET", `/api/charts/${c.id}`); expect(work.faults).toEqual([]); expect(work.best.bill.patient).toBeLessThanOrEqual(work.soon.bill.patient); } await s.ok("POST", `/api/charts/${charts.find((c: { state: string }) => c.state === "draft").id}/approve`, { agree: true });
});
test("closing a plan stops the patient's link, and it can be opened again", async () => {
  const p = await signUp(), draft = await patient(p); expect((await p.post(`/api/charts/${draft}/close`)).status).toBe(409); const id = await approved(p), { code, link } = await p.ok("POST", `/api/charts/${id}/code`), see = () => new Browser().post(`/api/shared/${link.url.split("/s/")[1]}`, { code }); expect((await see()).status).toBe(200);
  await p.ok("POST", `/api/charts/${id}/close`); expect((await see()).status).toBe(404); expect((await p.post(`/api/charts/${id}/code`)).status).toBe(409); await p.ok("POST", `/api/charts/${id}/reopen`); expect((await p.ok("GET", `/api/charts/${id}`)).chart.state).toBe("draft");
});
test("the suggested way is used until someone chooses, and again after the treatments change", async () => {
  const p = await signUp(), id = await patient(p), at = `/api/charts/${id}`, a = await p.ok("GET", at); expect(a.chart.way).toBe("auto"); expect(["soon", "hand", "best", "near"]).toContain(a.work.pick); await p.ok("PATCH", at, { way: "soon" }); expect((await p.ok("GET", at)).chart.way).toBe("soon");
  await p.ok("PATCH", at, { items: [item("a", "Crown", "3"), item("b", "Crown", "4"), item("c", "Crown", "5")] }); expect((await p.ok("GET", at)).chart.way).toBe("auto");
});
test("no suggestion waits over 12 months, a dentist can still choose it, and the approval keeps a note of it", async () => {
  const p = await signUp(), id = await patient(p), at = `/api/charts/${id}`; await dentist(p); await p.ok("PATCH", at, { items: ["2", "3", "4", "5", "12", "13"].map((t, k) => item("abcdef"[k], "Crown", t)) }); const { work } = await p.ok("GET", at);
  const end = (w: { done: { finish: string }[] }) => w.done.map((d) => d.finish).sort().at(-1)!, year = (d: string) => Number(d.slice(0, 4)) + 1 + d.slice(4); expect(end(work.best) > year(end(work.soon))).toBe(true); expect(work.pick).not.toBe("best"); expect(end(work[work.pick]) <= year(end(work.soon))).toBe(true);
  await p.ok("PATCH", at, { way: "best" }); await p.ok("POST", `${at}/approve`, { agree: true }); const row = db().prepare("select * from audit where action = 'plan.approved' order by id desc limit 1").get(); expect(JSON.stringify(row)).toContain("waitsOverAYear");
});
test("the practice sets what a year of waiting must save", async () => {
  const p = await signUp(), at = `/api/charts/${await patient(p)}`; await p.ok("PATCH", at, { items: [item("a", "Crown", "3"), item("b", "Crown", "4"), item("c", "Crown", "5")] }); const a = await p.ok("GET", at); expect(a.work.pick).not.toBe("soon");
  expect((await p.ok("PATCH", "/api/practice", { worth: 500000 })).practice.worth).toBe(500000); expect((await p.ok("GET", at)).work.pick).toBe("soon"); expect((await p.call("PATCH", "/api/practice", { worth: -1 })).status).toBe(400);
});
test("the office copy says that a claim carries the real day, and the patient's page doesn't", async () => {
  const p = await signUp(), id = await patient(p), at = `/api/charts/${id}`; await dentist(p); await p.ok("POST", `${at}/approve`, { agree: true });
  const office = await words(await (await p.get(`${at}/paper?for=office`)).arrayBuffer()), home = await words(await (await p.get(`${at}/paper`)).arrayBuffer()); expect(office).toContain("A claim must carry the day the work was really done."); expect(office).toContain("never what is written on a claim"); expect(office).toContain("deductible $"); expect(home).not.toContain("A claim must carry");
});
