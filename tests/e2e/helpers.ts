import AxeBuilder from "@axe-core/playwright";
import { type APIRequestContext, expect, type Page } from "@playwright/test";
import Database from "better-sqlite3";
import { product } from "@config";

export const password = "correct horse battery";
let n = 0;
export const newEmail = (name: string) => `${name}-${Date.now()}-${n++}@example.com`;

/** The newest message in the test server's outbox for this address. */
export function lastMail(to: string): string {
  const db = new Database(".e2e-data/app.db", { readonly: true });
  try { return (db.prepare("select body from outbox where to_address = ? order by id desc").get(to) as { body: string }).body; } finally { db.close(); }
}
export const linkIn = (mail: string) => /https?:\/\/\S+/.exec(mail)![0];

/** WCAG 2.1 AA by axe, and nothing wider than the screen. */
export async function checkPage(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target).join(", ")}`), page.url()).toEqual([]);
  // Compare with the size we asked for: a phone zooms out to fit a page that is too wide, so its own innerWidth hides the fault.
  expect(await page.evaluate(() => document.documentElement.scrollWidth), `${page.url()} is wider than the screen`).toBeLessThanOrEqual(page.viewportSize()!.width);
}

/** A private link gives away neither who made the page nor what it is about: not in its source, and not when the link is dead or wrong. Titles stay in the
 *  browser's history and chats show the description, so both are checked. Next.js puts the root layout's words and the not-found page into every page. */
export async function quietLink(request: APIRequestContext, url: string) {
  const head = (html: string) => [...html.matchAll(/<title>([^<]*)|<meta (?:name|property)="(?:description|og:[a-z_]+|twitter:[a-z]+)" content="([^"]*)/g)].map((m) => m[1] ?? m[2]);
  const ours = [product.name, ...head(await (await request.get("/")).text())].filter((x) => x.length > 3 && !/^(website|summary\w*|\d+)$/.test(x));
  for (const at of [url, new URL("/s/AbCdEfGhIjKlMnOpQrStUv", url).href]) {
    const html = await (await request.get(at)).text();
    expect(head(html)[0], `${at} has a title`).toBeTruthy();
    for (const x of ours) expect(html.toLowerCase(), `${at} says "${x}"`).not.toContain(x.toLowerCase());
  }
}

export async function signUp(page: Page, name = "Owner", workspace = "Corner Shop") {
  const email = newEmail(name.toLowerCase());
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Business or team name").fill(workspace);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/app");
  return email;
}
export async function signIn(page: Page, email: string, pass = password) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(pass);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/app");
}

/** On a phone the header's links are behind a button. Call this before clicking one. */
export async function openMenu(page: Page) {
  const b = page.getByRole("button", { name: "Menu", exact: true });
  if (await b.isVisible()) await b.click();
}
