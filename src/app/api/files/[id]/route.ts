import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { deleteFile, fileInUse, readFile } from "@/server/files";

const showInPage = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

export const GET = api(({ ws, req, params }) => {
  const f = readFile(ws.id, params.id);
  return download(new Uint8Array(f.data), f.name, f.type, { inline: new URL(req.url).searchParams.has("view") && showInPage.includes(f.type) });
});

/** A file that belongs to a record goes with the record, so nobody can take the paper out from under a signed or approved one. */
export const DELETE = api(({ ws, params }) => {
  if (fileInUse(ws.id, params.id)) throw new Oops(409, "This file belongs to a record, so it can't be deleted on its own.");
  ws.record("file.deleted", deleteFile(ws.id, params.id).name);
});
