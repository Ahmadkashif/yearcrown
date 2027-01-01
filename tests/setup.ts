import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";

// Each test file gets its own empty database and file folder.
const dir = mkdtempSync(join(tmpdir(), "product-test-"));
process.env.DATA_DIR = dir;
process.env.APP_URL = "http://127.0.0.1:5300";
for (const k of ["SMTP_URL", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "AUTH_SECRET"]) delete process.env[k];
afterAll(async () => {
  (await import("../src/server/db.ts")).closeDb();
  rmSync(dir, { recursive: true, force: true });
});
