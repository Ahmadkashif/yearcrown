import nodemailer from "nodemailer";
import { db } from "./db.ts";
import { env } from "./env.ts";

export type Mail = { to: string; subject: string; text: string };

/** Sends by SMTP when SMTP_URL is set. Without it, the message is kept in the outbox (`npm run outbox`). */
export async function sendMail({ to, subject, text }: Mail): Promise<"sent" | "saved" | "failed"> {
  const keep = (status: "sent" | "saved" | "failed", body: string, error?: string) => {
    db().prepare("insert into outbox (to_address, subject, body, status, error) values (?, ?, ?, ?, ?)").run(to, subject, body, status, error ?? null);
    return status;
  };
  if (!env.smtpUrl) return keep("saved", text);
  try {
    await nodemailer.createTransport(env.smtpUrl).sendMail({ from: env.mailFrom, to, subject, text });
    return keep("sent", "(sent, text not kept)");
  } catch (e) {
    console.error("Email failed:", (e as Error).message);
    return keep("failed", "(text not kept)", (e as Error).message);
  }
}
