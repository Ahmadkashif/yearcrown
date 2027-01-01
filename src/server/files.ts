import { fileTypeFromBuffer } from "file-type";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { product } from "../../product.config.ts";
import { db } from "./db.ts";
import { env } from "./env.ts";
import { notFound, Oops } from "./errors.ts";
import { assertRoom } from "./plans.ts";

export type FileRow = { id: string; workspace_id: string; name: string; type: string; bytes: number; sha256: string; created_by: string | null; created_at: string };

const uuid = /^[\w-]{10,64}$/;
const folder = (workspaceId: string) => {
  if (!uuid.test(workspaceId)) throw new Error("Bad workspace id");
  return join(/* turbopackIgnore: true */ env.dataDir, "files", workspaceId);
};

/** What the bytes are. Plain text has no mark of its own, so it must be clean UTF-8, and the name says if it is CSV. */
async function typeOf(bytes: Uint8Array, name: string): Promise<string | undefined> {
  const found = await fileTypeFromBuffer(bytes);
  if (found) return found.mime;
  if (bytes.includes(0)) return undefined;
  try { new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return undefined; }
  if (/^\s*<(\?xml|!doctype|html|svg|script)/i.test(new TextDecoder().decode(bytes.slice(0, 200)))) return undefined;
  return /\.csv$/i.test(name) ? "text/csv" : "text/plain";
}

/** Checks size, type and plan, then stores the file for this workspace only. */
export async function saveFile(workspaceId: string, userId: string | null, given: File | { name: string; bytes: Uint8Array }, accept: string[] = product.uploads.types): Promise<FileRow> {
  const max = product.uploads.maxMb * 1e6;
  const size = given instanceof File ? given.size : given.bytes.length;
  if (size === 0) throw new Oops(400, "That file is empty.");
  if (size > max) throw new Oops(413, `That file is over ${product.uploads.maxMb} MB.`);
  const bytes = given instanceof File ? new Uint8Array(await given.arrayBuffer()) : given.bytes;
  const name = given.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 200) || "file";
  const type = await typeOf(bytes, name);
  if (!type || !accept.includes(type)) throw new Oops(415, "We can't read that kind of file here. Check the list of types and try again.");
  assertRoom(workspaceId, "storageMb", { adding: size / 1e6 });
  const id = randomUUID();
  mkdirSync(folder(workspaceId), { recursive: true, mode: 0o700 });
  writeFileSync(join(folder(workspaceId), id), bytes, { mode: 0o600 });
  return db().prepare("insert into file (id, workspace_id, name, type, bytes, sha256, created_by) values (?, ?, ?, ?, ?, ?, ?) returning *")
    .get(id, workspaceId, name, type, size, createHash("sha256").update(bytes).digest("hex"), userId) as FileRow;
}

export function getFile(workspaceId: string, id: string): FileRow & { path: string } {
  const row = db().prepare("select * from file where id = ? and workspace_id = ?").get(id, workspaceId) as FileRow | undefined;
  if (!row) throw notFound("That file");
  return { ...row, path: join(folder(workspaceId), row.id) };
}

export const listFiles = (workspaceId: string) =>
  db().prepare("select * from file where workspace_id = ? order by created_at desc").all(workspaceId) as FileRow[];

/** Node reads small files into one shared block of memory. A library that opens `.buffer` would see the whole block, so give each file its own. */
const own = (b: Buffer) => (b.buffer.byteLength === b.length ? b : Buffer.from(new Uint8Array(b).buffer));

export function readFile(workspaceId: string, id: string) {
  const row = getFile(workspaceId, id);
  if (!existsSync(row.path)) throw notFound("That file");
  return { ...row, data: own(readFileSync(row.path)) };
}

export function deleteFile(workspaceId: string, id: string) {
  const row = getFile(workspaceId, id);
  db().prepare("delete from file where id = ? and workspace_id = ?").run(id, workspaceId);
  rmSync(row.path, { force: true });
  return row;
}

/** Whether a record holds this file, in a column of its own or inside saved JSON. */
export function fileInUse(workspaceId: string, id: string): boolean {
  const columns = db().prepare(`select m.name as t, c.name as c from sqlite_master m join pragma_table_info(m.name) c
    where m.type = 'table' and m.name not in ('file', 'audit', 'share') and exists (select 1 from pragma_table_info(m.name) w where w.name = 'workspace_id') and c.name <> 'workspace_id'`).all() as { t: string; c: string }[];
  return columns.some(({ t, c }) => db().prepare(`select 1 from "${t}" where workspace_id = ? and instr("${c}", ?) > 0 limit 1`).get(workspaceId, id) !== undefined);
}

export const removeWorkspaceFiles = (workspaceId: string) => rmSync(folder(workspaceId), { recursive: true, force: true });
