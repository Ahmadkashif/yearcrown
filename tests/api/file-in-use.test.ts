import { expect, test } from "vitest";
import { db } from "@/server/db";
import { fileInUse } from "@/server/files";
import { join, pdf, signUp, upload } from "./helpers";

const add = async (p: Awaited<ReturnType<typeof signUp>>) => (await p.ok("POST", "/api/files", upload("signed.pdf", pdf))).file.id as string;
/** Holds the file in a made-up record, so this test works in every product. */
function hold(ws: string, value: string) {
  db().exec("create table if not exists test_record (id integer primary key, workspace_id text not null, body text)");
  db().prepare("insert into test_record (workspace_id, body) values (?, ?)").run(ws, value);
}

test.each([["a column", (id: string) => id], ["saved JSON", (id: string) => JSON.stringify({ papers: [{ file: id }] })]])("a file held in %s can't be deleted on its own", async (_, how) => {
  const o = await signUp(), m = await join(o), id = await add(o);
  hold(o.ws, how(id));
  for (const p of [m, o]) expect((await p.call("DELETE", `/api/files/${id}`)).status).toBe(409);
  expect((await o.get(`/api/files/${id}`)).status).toBe(200);
});

test("a file that nothing holds can be deleted, whatever another business has written", async () => {
  const o = await signUp(), other = await signUp(), id = await add(o);
  hold(other.ws, id);
  expect(fileInUse(o.ws, id)).toBe(false);
  expect((await other.call("DELETE", `/api/files/${id}`)).status).not.toBe(200);
  await o.ok("DELETE", `/api/files/${id}`);
  expect((await o.get(`/api/files/${id}`)).status).toBe(404);
});
