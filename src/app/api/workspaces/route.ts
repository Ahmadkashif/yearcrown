import { z } from "zod";
import { answer, json } from "@/server/api";
import { createWorkspace } from "@/server/workspace";

export const POST = (req: Request) => answer(req, async () => {
  const { name } = await json(req, z.object({ name: z.string().trim().min(1, "Give the workspace a name").max(100) }));
  const made = await createWorkspace(req.headers, name);
  return { id: made!.id, name: made!.name };
});
