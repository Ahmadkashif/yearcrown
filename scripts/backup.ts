// Copies the database, the files and the secret into one new folder. Safe while the app runs.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { closeDb, db } from "../src/server/db.ts";
import { env } from "../src/server/env.ts";
const to = resolve(process.argv[2] ?? join("backups", new Date().toISOString().replaceAll(":", "-").slice(0, 19)));
if (existsSync(to)) throw new Error(`${to} is already there`);
mkdirSync(to, { recursive: true, mode: 0o700 });
await db().backup(join(to, "app.db"));
for (const name of ["files", "auth-secret"]) if (existsSync(join(env.dataDir, name))) cpSync(join(env.dataDir, name), join(to, name), { recursive: true });
closeDb();
console.log(`Backup written to ${to}. To restore, stop the app and put these in ${env.dataDir}.`);
