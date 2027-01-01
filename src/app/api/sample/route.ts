import { seedSample } from "@/product/seed";
import { addressOf, answer } from "@/server/api";
import { limit } from "@/server/limit";
import { currentUser, startSample } from "@/server/workspace";

/** "Try it with sample data": no account needed. */
export const POST = (req: Request) => answer(req, async () => {
  if (await currentUser(req.headers)) return { ok: true }; // already in a workspace, sample or real
  limit(`sample:${addressOf(req.headers)}`, 10, 3600);
  return startSample(req.headers, seedSample);
});
