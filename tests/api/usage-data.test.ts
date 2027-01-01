import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { syncBuiltinESMExports } from "node:module";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { product } from "@config";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { portalUrl } from "@/server/plans";
import { signUp } from "./helpers";

const real = https.request;
afterEach(() => { https.request = real; syncBuiltinESMExports(); vi.unstubAllEnvs(); });

test("every command that runs Next.js switches its usage reports off", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8")) as { scripts: Record<string, string> };
  const next = Object.values(scripts).flatMap((s) => s.split("&&")).filter((s) => /\bnext (dev|build|start|typegen)\b/.test(s));
  expect(next.length).toBeGreaterThanOrEqual(4);
  for (const command of next) expect(command).toContain("NEXT_TELEMETRY_DISABLED=1 next");
  for (const stage of readFileSync("Dockerfile", "utf8").split(/^FROM /m).slice(1)) expect(stage).toMatch(/^ENV .*NEXT_TELEMETRY_DISABLED=1/m);
});

test("calls to Stripe carry no usage data and leave no id on the server", async () => {
  const seen: http.IncomingHttpHeaders[] = [];
  const server = http.createServer((req, res) => { seen.push(req.headers); res.setHeader("content-type", "application/json"); res.end('{"url":"https://billing.example.com"}'); });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  // Stands in for Stripe: the library's real request goes to the server above.
  https.request = ((options: http.RequestOptions, done?: (res: http.IncomingMessage) => void) => {
    const req = http.request({ method: options.method, path: options.path, headers: options.headers, host: "127.0.0.1", port: (server.address() as AddressInfo).port }, done);
    req.once("socket", (s) => s.once("connect", () => s.emit("secureConnect")));
    return req;
  }) as typeof https.request;
  syncBuiltinESMExports();

  const home = mkdtempSync(join(env.dataDir, "home-"));
  vi.stubEnv("XDG_CONFIG_HOME", home);
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_made_up");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_made_up");
  for (const p of product.plans) vi.stubEnv(p.stripePriceEnv!, `price_${p.id}`);
  const p = await signUp();
  db().prepare("update workspace set stripe_customer = 'cus_1' where id = ?").run(p.ws);

  expect(await portalUrl(p.ws)).toBe("https://billing.example.com");
  server.close();
  expect(seen).toHaveLength(1);
  const agent = JSON.parse(seen[0]["x-stripe-client-user-agent"] as string);
  expect(agent).not.toHaveProperty("platform");
  expect(agent).not.toHaveProperty("telemetry_id");
  expect(seen[0]).not.toHaveProperty("x-stripe-client-telemetry");
  expect(existsSync(join(home, "stripe"))).toBe(false);
});
