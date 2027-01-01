import { expect, test } from "vitest";
import { db } from "@/server/db";
import { Browser } from "./helpers";

const good = { name: "Sam", email: "sam@example.com", message: "Hello there" };
const last = () => db().prepare("select subject, body from outbox order by rowid desc limit 1").get() as { subject: string; body: string };

test("a message from the website waits in the outbox", async () => {
  await new Browser().ok("POST", "/api/contact", good);
  expect(last().body).toContain("sam@example.com"); expect(last().body).toContain("Hello there");
});

test("half a message is refused, and one sender can't flood the box", async () => {
  const b = new Browser();
  expect((await b.post("/api/contact", { ...good, email: "not an address" })).status).toBe(400);
  expect((await b.post("/api/contact", { ...good, message: " " })).status).toBe(400);
  const seen = []; for (let i = 0; i < 6; i++) seen.push((await b.post("/api/contact", good)).status);
  expect(seen).toContain(200); expect(seen.at(-1)).toBe(429);
});

test("a sender's name can't add lines to the subject", async () => {
  await new Browser().ok("POST", "/api/contact", { ...good, name: "Sam\r\nBcc: all@example.com" });
  expect(last().subject).not.toMatch(/[\r\n]/);
});

test("with mail switched on and no address set, the form says so", async () => {
  process.env.SMTP_URL = "smtp://127.0.0.1:9";
  try { expect((await new Browser().post("/api/contact", good)).status).toBe(503); } finally { delete process.env.SMTP_URL; }
});
