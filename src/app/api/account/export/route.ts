import { product } from "@config";
import { answer, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { exportAccount } from "@/server/export";
import { currentUser } from "@/server/workspace";

export const GET = (req: Request) => answer(req, async () => {
  const who = await currentUser(req.headers);
  if (!who) throw new Oops(401, "Sign in first.", "signed_out");
  return download(JSON.stringify(exportAccount(who.user.id), null, 2), `${product.slug}-account.json`, "application/json");
});
