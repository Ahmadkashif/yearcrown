import { z } from "zod";
import { addressOf, answer, json } from "@/server/api";
import { env } from "@/server/env";
import { sendMail } from "@/server/email";
import { Oops } from "@/server/errors";
import { limit } from "@/server/limit";

const Message = z.object({ name: z.string().trim().min(1).max(100), email: z.email().max(200), message: z.string().trim().min(1, "Write a message").max(5000) });

/** Goes to CONTACT_EMAIL. Without mail settings it waits in the outbox like every other message. */
export const POST = (req: Request) => answer(req, async () => {
  limit(`contact:${addressOf(req.headers)}`, 5, 3600);
  const m = await json(req, Message, 20_000), to = env.named("CONTACT_EMAIL");
  if (!to && env.smtpUrl) throw new Oops(503, "This form is not set up yet. Your message was not sent.");
  if ((await sendMail({ to: to ?? "site owner", subject: `Contact form: ${m.name.replace(/\s+/g, " ")}`, text: `From: ${m.name} <${m.email}>\n\n${m.message}` })) === "failed") throw new Oops(502, "Your message could not be sent. Please try again later.");
});
