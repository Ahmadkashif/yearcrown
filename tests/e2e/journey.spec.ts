import { expect, type Page, test } from "@playwright/test";
import { checkPage, lastMail, linkIn, newEmail, openMenu, password, quietLink, signIn, signUp } from "./helpers"; import { item, STANDING } from "@/product/demo";
// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` }); });
// Not the zone of the server, so a page that takes the wrong day shows it.
test.use({ timezoneId: "America/Denver" });
const go = async (page: Page, name: string) => { await openMenu(page); await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click(); await expect(page.getByRole("heading", { level: 1, name })).toBeVisible(); };

test("from sign-up to an approved plan, the patient's answer and a real payment", async ({ page, browser }) => {
  test.setTimeout(180_000); page.setDefaultTimeout(15_000); const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await signUp(page, "Dana", "Larkspur Dental"); expect((await page.locator("header").first().boundingBox())!.height).toBeLessThan(80); await expect(page.getByRole("heading", { name: "Getting ready" })).toBeVisible(); await checkPage(page);

  // Fees from a spreadsheet, with one line that can't be read.
  await page.getByRole("link", { name: "Add your fees" }).click(); await page.getByRole("button", { name: "Paste a list" }).click(); await page.getByLabel(/^One treatment on each line/).fill("Treatment\tClass\tFee\tMinutes\nCrown\tMajor\t$1,450.00\t60\nRoot canal, back tooth\tMajor\t1320\t90\nWhitening\tCosmetic\t\n"); await expect(page.getByText("Line 4: no fee for Whitening")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: "Add 2 treatments" }).click(); await expect(page.getByLabel(/^One treatment on each line/)).toHaveCount(0); await expect(page.getByText("$1,450")).toBeVisible();
  await page.getByRole("button", { name: "Add a treatment" }).click(); await page.getByLabel("Name, as the patient will read it").fill("Core buildup"); await page.getByLabel("Fee in dollars").fill("320"); await page.getByLabel("Minutes").fill("30"); await checkPage(page); await page.getByRole("button", { name: "Save", exact: true }).click(); await expect(page.getByText("Core buildup")).toBeVisible();

  await go(page, "Benefit plans"); await page.getByRole("button", { name: "Add a benefit plan" }).click(); await page.getByLabel("Name of the plan").fill("City staff plan"); await checkPage(page); await page.getByRole("button", { name: "Save plan" }).click(); await expect(page.getByRole("heading", { name: "City staff plan" })).toBeVisible(); await checkPage(page);
  await go(page, "Practice"); await expect(page.getByRole("combobox", { name: "Time zone" })).toHaveValue("America/Denver"); await page.getByLabel("Phone that patients call").fill("(555) 555-0123"); await page.getByRole("button", { name: "Save", exact: true }).click(); await expect(page.getByText("Saved.")).toBeVisible();

  // A patient with one tooth that can't wait and two that can.
  await go(page, "Patients"); await page.getByRole("link", { name: "Plan a patient" }).click(); await page.getByLabel("Chart number or initials").fill("Chart 31"); const today = await page.getByLabel("Benefits checked on").inputValue(); await page.getByLabel("First day the patient can come").fill(today); await checkPage(page); await page.getByRole("button", { name: "Go on to the treatments" }).click(); await page.waitForURL("**/app/charts/**");
  const add = async (fee: string, tooth: string, limit: RegExp, after = "") => { const open = page.getByRole("button", { name: "Add a treatment" }); if (!(await page.getByRole("heading", { name: "Add a treatment" }).isVisible())) await open.click(); const label = await page.getByLabel("Take it from your fees").locator("option", { hasText: fee }).first().innerText(); await page.getByLabel("Take it from your fees").selectOption({ label }); await page.getByLabel("Tooth or area").fill(tooth); expect(await page.locator("input[name=when]:checked").count()).toBe(0); await page.getByLabel(limit).check(); if (after) await page.getByLabel("What must be finished first?").selectOption({ label: after }); await page.getByRole("button", { name: "Save treatment" }).click(); await expect(page.getByRole("button", { name: `Change ${fee} (tooth ${tooth})` })).toBeVisible(); };
  await checkPage(page); await add("Root canal, back tooth", "19", /Can't wait/); await add("Crown", "19", /Can wait/, "Root canal, back tooth (tooth 19)"); await add("Crown", "3", /Can wait/); await add("Crown", "14", /Can wait/);
  await expect(page.getByText(/^This plan costs the patient/)).toContainText("less"); await checkPage(page);

  // Moving a visit by hand shows the cost and the broken limit, and another way can be chosen again.
  await page.locator(".stops").getByRole("button", { name: /Root canal/ }).click(); const late = new Date(Date.parse(today) + 200 * 864e5).toISOString().slice(0, 10); await page.getByLabel("Day", { exact: true }).fill(late); await page.getByRole("button", { name: "Move it" }).click(); await expect(page.getByText("Your dates break a limit:")).toBeVisible(); await checkPage(page);
  await page.getByRole("button", { name: /^Lowest cost/ }).click(); await expect(page.getByText("Your dates break a limit:")).toHaveCount(0);
  await page.getByLabel("Message to the patient").fill("Bring your night guard."); await page.getByRole("button", { name: "Save message" }).click(); await expect(page.getByText("Message saved.")).toBeVisible();

  // Nobody can approve until an owner names a dentist.
  const chart = page.url(); await expect(page.getByRole("button", { name: "Approve this plan" })).toHaveCount(0); await page.getByRole("link", { name: "Practice", exact: true }).last().click(); await page.getByLabel("Dana, as patients know them").fill("Dr. Dana Example"); await page.getByRole("button", { name: "Is a dentist" }).click(); await expect(page.getByRole("button", { name: "Not a dentist here" })).toBeVisible(); await checkPage(page);
  await page.goto(chart); await expect(page.getByRole("button", { name: "Approve this plan" })).toBeDisabled(); await page.getByLabel(/^I have looked at the order/).check(); await page.getByRole("button", { name: "Approve this plan" }).click(); await expect(page.getByText("Approved by Dr. Dana Example")).toBeVisible();
  const office = page.waitForEvent("download"); await page.getByRole("link", { name: "Office copy" }).click(); expect((await office).suggestedFilename()).toMatch(/^office-copy.*\.pdf$/);
  const paper = page.waitForEvent("download"); await page.getByRole("link", { name: "Download the page as a PDF" }).click(); expect((await paper).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByRole("button", { name: "Make a link and a code" }).click(); const code = (await page.locator(".code strong").innerText()).replace(/\D/g, ""), link = await page.getByLabel(/^Link, works until/).inputValue(); expect(code).toHaveLength(6); await checkPage(page);

  // The patient: nothing without the code, then a question, then yes.
  const other = await browser.newContext({ viewport: page.viewportSize() }), theirs = await other.newPage(); expect((await theirs.goto(link))!.headers()["x-robots-tag"]).toContain("noindex"); expect(await theirs.content()).not.toMatch(/Root canal|treatment/i); await expect(theirs).toHaveTitle("A page for you"); await checkPage(theirs); await quietLink(other.request, link);
  await theirs.getByLabel(/^Type the code/).fill(code === "000000" ? "111111" : "000000"); await theirs.getByRole("button", { name: "Open my page" }).click(); await expect(theirs.getByText("That code isn't right.")).toBeVisible();
  await theirs.getByLabel(/^Type the code/).fill(code); await theirs.getByRole("button", { name: "Open my page" }).click(); await expect(theirs.getByText("Bring your night guard.")).toBeVisible(); await expect(theirs.getByText("Chart 31")).toHaveCount(0); await checkPage(theirs); expect(await other.cookies()).toEqual([]);
  await theirs.getByRole("button", { name: "I have a question" }).click(); await theirs.getByLabel("Your question").fill("Can I come on a Friday?"); await theirs.getByRole("button", { name: "Send my question" }).click(); await expect(theirs.getByText(/^Your question is with Larkspur Dental/)).toBeVisible();
  await go(page, "Patients"); await expect(page.getByRole("heading", { name: "The patient has a question" })).toBeVisible(); await expect(page.getByText("Can I come on a Friday?")).toBeVisible(); await checkPage(page);
  await theirs.getByRole("button", { name: "Yes, this plan is fine" }).click(); await expect(theirs.getByText(/^You said yes/)).toBeVisible(); await page.reload(); await expect(page.getByRole("heading", { name: "Under way" })).toBeVisible();

  // The root canal is done, and the insurance paid less than expected.
  await page.getByRole("link", { name: "Chart 31" }).click(); const own = page.locator(".way").first(), before = await own.innerText(); await page.locator(".stops").getByRole("button", { name: /Root canal/ }).click(); await page.getByLabel("Done on").fill(today); await page.getByLabel("Paid by the insurance, in dollars").fill("500"); await checkPage(page); await page.getByRole("button", { name: "Save what happened" }).click(); await expect(page.getByText("Recorded. The sums are worked out again.")).toBeVisible(); await expect(own).not.toHaveText(before);
  await page.getByRole("button", { name: "Plan the rest again from today" }).click(); await expect(page.getByRole("button", { name: "Approve this plan" })).toBeVisible(); await expect(page.locator(".state")).toHaveCount(0);
  const kept = page.getByRole("region", { name: "Approved before" }); await expect(kept).toContainText("Approved by Dr. Dana Example"); await expect(kept).toContainText("The patient said yes on"); await kept.getByText("Visits in this plan").click(); await expect(kept.getByText(/Root canal, back tooth \(tooth 19\)/).first()).toBeVisible(); await checkPage(page);
  const earlier = page.waitForEvent("download"); await kept.getByRole("link", { name: /^PDF as approved/ }).click(); expect((await earlier).suggestedFilename()).toMatch(/^earlier-plan-.*\.pdf$/); await theirs.reload(); await theirs.getByLabel(/^Type the code/).fill(code); await theirs.getByRole("button", { name: "Open my page" }).click(); await expect(theirs.getByText(/^This plan was changed/)).toBeVisible();
  await other.close(); expect(errors.filter((e) => !/40[34]|423/.test(e))).toEqual([]);
});

test("invite, reset, history, export and delete", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const email = await signUp(page, "Dana", "Larkspur Dental"), guest = newEmail("guest");
  await page.goto("/app/settings"); await page.getByLabel("Email of the person to invite").fill(guest); await page.getByRole("button", { name: "Invite", exact: true }).click(); await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage(); await theirs.goto(linkIn(lastMail(guest))); await expect(theirs.getByRole("heading", { name: "Join Larkspur Dental" })).toBeVisible(); await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest"); await theirs.getByLabel("Password").fill(password); await theirs.getByRole("button", { name: "Create account and join" }).click(); await theirs.waitForURL("**/app"); await theirs.goto("/app/settings"); await expect(theirs.getByRole("button", { name: "Delete this practice" })).toHaveCount(0); await checkPage(theirs);
  // A plan that a dentist approved: a member reads why they can't delete it, and the owner can.
  const call = async (path: string, data: object, method = "POST") => { const r = await page.request.fetch(path, { method, data, headers: { origin: new URL(page.url()).origin } }); expect(r.ok(), path).toBe(true); return r.json(); }, { benefit } = await call("/api/benefits", { name: "Plan", rules: { starts: "01-01", max: 150000, outside: [], deductible: 5000, deductibleOn: ["B", "C"], pays: { A: 100, B: 80, C: 50 }, counts: "finish" } }), { chart } = await call("/api/charts", { label: "Chart 8", benefitId: benefit.id, standing: STANDING, from_day: "2027-10-04", as_of: "2026-12-01" }), plan = `/api/charts/${chart.id}`;
  await call(plan, { items: [item("a", "Crown", "3")] }, "PATCH"); const me = (await (await page.request.get("/api/auth/get-session")).json()).user.id; await call("/api/dentists", { userId: me, name: "Dr. Dana Example", on: true }); await call(`${plan}/approve`, { agree: true }); await call(`${plan}/reopen`, {});
  await theirs.goto(`/app/charts/${chart.id}`); await expect(theirs.getByText("A dentist approved this plan. Only an owner can delete it. Ask Dana.")).toBeVisible(); await expect(theirs.getByRole("button", { name: "Remove this patient" })).toHaveCount(0); await checkPage(theirs);
  await page.goto(`/app/charts/${chart.id}`); await page.getByRole("button", { name: "Remove this patient" }).click(); await expect(page.getByText("The plans approved before go too.")).toBeVisible(); await checkPage(page); await page.getByRole("button", { name: "Remove it" }).click(); await page.waitForURL("**/app"); await expect(page.getByText("Chart 8")).toHaveCount(0); await page.goto("/app/settings"); await other.close();
  await openMenu(page); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL("**/"); await page.goto("/forgot"); await page.getByLabel("Email").fill(email); await page.getByRole("button", { name: "Send me a link" }).click(); await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email))); await page.getByLabel("New password").fill("a brand new password"); await page.getByRole("button", { name: "Save new password" }).click(); await page.waitForURL("**/sign-in?reset=1"); await signIn(page, email, "a brand new password");
  await page.goto("/app/history"); await expect(page.getByText(guest).first()).toBeVisible(); await page.goto("/app/settings"); const zip = page.waitForEvent("download"); await page.getByRole("link", { name: "Download everything" }).click(); expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete this practice" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await page.waitForURL("**/welcome"); await checkPage(page);
});

test("the sample practice fills every screen", async ({ page }) => {
  await page.goto("/"); await page.getByRole("button", { name: "Look at a sample practice" }).first().click(); await page.waitForURL("**/app"); await expect(page.getByText("This is a made-up practice.")).toBeVisible(); await checkPage(page);
  const { charts } = await (await page.request.get("/api/charts")).json(); expect(charts).toHaveLength(4); for (const c of charts) { await page.goto(`/app/charts/${c.id}`); await expect(page.locator(".years")).toBeVisible(); await checkPage(page); }
  for (const path of ["fees", "plans", "history", "settings", "charts/new"]) { await page.goto(`/app/${path}`); await expect(page.locator("main h1")).toBeVisible(); await checkPage(page); }
});

test("moving a crown on the home page changes what the patient pays", async ({ page }) => {
  await page.goto("/"); const sum = page.locator(".turn-sum strong"); await expect(sum).toHaveText("$4,170"); for (const c of ["Upper crown", "Lower crown"]) await page.getByRole("button", { name: new RegExp(`Move ${c}`) }).click(); await expect(sum).toHaveText("$2,885"); await checkPage(page);
  await page.getByRole("button", { name: /Move Upper crown/ }).click(); await expect(sum).not.toHaveText("$2,885");
});

test("on a phone the links are behind one Menu button", async ({ page }, info) => {
  await page.goto("/"); const button = page.getByRole("button", { name: "Menu", exact: true }), link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Pricing" }); if (info.project.name !== "phone") { await expect(button).toBeHidden(); await expect(link).toBeVisible(); return; }
  await expect(link).toBeHidden(); expect((await page.locator("header").first().boundingBox())!.height).toBeLessThan(80); await expect(page.getByRole("link", { name: "Plan a patient" }).first()).toBeInViewport();
  await button.click(); await checkPage(page); await page.keyboard.press("Escape"); await expect(link).toBeHidden(); await expect(button).toBeFocused(); await button.click(); await link.click(); await page.waitForURL("**/pricing");
});

test("every public page is accessible and fits, and the contact form saves", async ({ page }) => {
  for (const path of ["/", "/how-it-works", "/method", "/pricing", "/help", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page", "/contact"]) { await page.goto(path); await checkPage(page); }
  await page.getByLabel("Your name").fill("Sam"); await page.getByLabel("Email").fill("sam@example.com"); await page.getByLabel("Message").fill("Hello there"); await page.getByRole("button", { name: "Send message" }).click(); await expect(page.getByText("Your message is saved")).toBeVisible();
  await page.goto("/sign-in"); await page.getByLabel("Email").fill("nobody@example.com"); await page.getByLabel("Password").fill("not the password"); await page.getByRole("button", { name: "Sign in" }).click(); await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});
