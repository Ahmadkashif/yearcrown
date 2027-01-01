import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { product } from "../../product.config.ts";

const read = (name: string) => process.env[name]?.trim() || undefined;

/** Read on use, so tests and scripts can set variables first. */
export const env = {
  get dataDir() {
    const dir = resolve(/* turbopackIgnore: true */ read("DATA_DIR") ?? "data");
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    return dir;
  },
  get appUrl() {
    return new URL(read("APP_URL") ?? `http://127.0.0.1:${read("PORT") ?? product.port}`).origin;
  },
  /** From the environment, or made once and kept beside the database. */
  get authSecret() {
    const given = read("AUTH_SECRET");
    if (given) {
      if (given.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters. Try: openssl rand -base64 32");
      return given;
    }
    const file = join(env.dataDir, "auth-secret");
    if (!existsSync(file)) {
      try {
        writeFileSync(file, randomBytes(32).toString("base64"), { mode: 0o600, flag: "wx" });
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      }
    }
    return readFileSync(file, "utf8").trim();
  },
  get smtpUrl() { return read("SMTP_URL"); },
  get mailFrom() { return read("MAIL_FROM") ?? `${product.name} <no-reply@example.com>`; },
  get stripeKey() { return read("STRIPE_SECRET_KEY"); },
  get stripeWebhookSecret() { return read("STRIPE_WEBHOOK_SECRET"); },
  get trustedProxies() { return read("TRUSTED_PROXIES")?.split(",").map((s) => s.trim()); },
  named: read,
};
