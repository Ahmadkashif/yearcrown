import { api, form } from "@/server/api";
import { Oops } from "@/server/errors";
import { listFiles, saveFile } from "@/server/files";

export const GET = api(({ ws }) => ({ files: listFiles(ws.id).map(({ workspace_id: _, ...f }) => f) }));

export const POST = api(async ({ ws, req }) => {
  const given = (await form(req)).get("file");
  if (!(given instanceof File)) throw new Oops(400, "Choose a file first.");
  const { workspace_id: _, ...file } = await saveFile(ws.id, ws.userId, given);
  ws.record("file.added", file.name);
  return { file };
});
