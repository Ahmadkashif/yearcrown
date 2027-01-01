import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeleteAccountForm, PasswordForm } from "@/client/account-forms";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Your account" };

export default async function Page() {
  const { user } = await pageWorkspace();
  if (user.isAnonymous) redirect("/app");
  return (
    <>
      <h1>Your account</h1>
      <p>{user.name}, {user.email}</p>
      <section aria-labelledby="pw"><h2 id="pw">Password</h2><PasswordForm /></section>
      <section aria-labelledby="ex"><h2 id="ex">Your data</h2><p><a href="/api/account/export" download>Download what we hold about you</a></p></section>
      <section aria-labelledby="del"><h2 id="del">Delete account</h2><p>This also deletes any workspace where you are the only person, with all its data. It can&apos;t be undone.</p><DeleteAccountForm /></section>
    </>
  );
}
