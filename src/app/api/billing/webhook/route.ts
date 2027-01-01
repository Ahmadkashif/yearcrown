import { Oops } from "@/server/errors";
import { stripeWebhook } from "@/server/plans";

/** Called by Stripe, not by a browser, so it is checked by signature and not by origin. */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 1e6) throw new Oops(413, "Too big.");
    await stripeWebhook(await req.text(), req.headers.get("stripe-signature") ?? "");
    return Response.json({ received: true });
  } catch (e) {
    if (!(e instanceof Oops)) console.error("Stripe webhook", e);
    return Response.json({ error: e instanceof Oops ? e.message : "Failed" }, { status: e instanceof Oops ? e.status : 500 });
  }
}
