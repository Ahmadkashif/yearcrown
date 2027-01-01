"use client";
import { useState } from "react";
import { Field, Form } from "./form";
import { send } from "./send";

const go = (path: string) => { window.location.assign(path); };

export function SignUpForm({ invite, email }: { invite?: string; email?: string }) {
  return (
    <Form button={invite ? "Create account and join" : "Create account"} done={() => go("/app")} action={async (v) => {
      await send("/api/auth/sign-up/email", { name: v.name, email: v.email, password: v.password });
      // If the next step fails the account still exists, and /app leads to the page that repeats it.
      if (invite) await send("/api/auth/organization/accept-invitation", { invitationId: invite });
      else await send("/api/workspaces", { name: v.workspace });
    }}>
      <Field label="Your name" name="name" autoComplete="name" maxLength={100} />
      {!invite && <Field label="Business or team name" name="workspace" autoComplete="organization" maxLength={100} />}
      <Field label="Email" name="email" type="email" autoComplete="email" defaultValue={email} readOnly={!!invite} />
      <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} hint="At least 10 characters." />
    </Form>
  );
}

export function SignInForm({ next }: { next: string }) {
  return (
    <Form button="Sign in" done={() => go(next)} action={async (v) => { await send("/api/auth/sign-in/email", { email: v.email, password: v.password }); }}>
      <Field label="Email" name="email" type="email" autoComplete="email" />
      <Field label="Password" name="password" type="password" autoComplete="current-password" />
    </Form>
  );
}

export function ForgotForm() {
  return (
    <Form button="Send me a link" action={async (v) => {
      await send("/api/auth/request-password-reset", { email: v.email });
      return "If that address has an account, a link is on its way. It works for one hour.";
    }}>
      <Field label="Email" name="email" type="email" autoComplete="email" />
    </Form>
  );
}

export function ResetForm({ token }: { token: string }) {
  return (
    <Form button="Save new password" done={() => go("/sign-in?reset=1")} action={async (v) => { await send("/api/auth/reset-password", { newPassword: v.password, token }); }}>
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} hint="At least 10 characters." />
    </Form>
  );
}

export function WorkspaceForm() {
  return (
    <Form button="Create workspace" done={() => go("/app")} action={async (v) => { await send("/api/workspaces", { name: v.name }); }}>
      <Field label="Business or team name" name="name" autoComplete="organization" maxLength={100} />
    </Form>
  );
}

/** One button that does one thing, with its error beside it. */
export function Do({ children, path, body, method, then = "reload", confirm }: {
  children: string; path: string; body?: unknown; method?: string;
  /** A path to open, "reload", or "url" to open the address the server sent back. */
  then?: string;
  /** Asks this first, in the page. */
  confirm?: string;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run() {
    setBusy(true); setError("");
    try {
      const out = await send<{ url?: string }>(path, body, method);
      if (then === "reload") window.location.reload();
      else go(then === "url" ? out.url! : then);
    } catch (e) { setError((e as Error).message); setBusy(false); setAsking(false); }
  }
  return (
    <span data-part="do">
      {asking
        ? <span role="group" aria-label={confirm}>{confirm} <button type="button" disabled={busy} onClick={run}>Yes, {children.toLowerCase()}</button> <button type="button" autoFocus onClick={() => setAsking(false)}>Keep it</button></span>
        : <button type="button" disabled={busy} onClick={() => (confirm ? setAsking(true) : run())}>{children}</button>}
      <span role="alert">{error}</span>
    </span>
  );
}

export function InviteForm() {
  return (
    <Form button="Invite" action={async (v) => { await send("/api/auth/organization/invite-member", { email: v.email, role: v.role }); window.location.reload(); }}>
      <Field label="Email of the person to invite" name="email" type="email" />
      <p data-part="field"><label htmlFor="invite-role">Role</label> <select id="invite-role" name="role"><option value="member">Member</option><option value="owner">Owner</option></select></p>
    </Form>
  );
}

export function RenameForm({ id, name }: { id: string; name: string }) {
  return (
    <Form button="Save name" action={async (v) => { await send("/api/auth/organization/update", { organizationId: id, data: { name: v.name } }); return "Saved."; }}>
      <Field label="Workspace name" name="name" defaultValue={name} maxLength={100} />
    </Form>
  );
}

export function PasswordForm() {
  return (
    <Form button="Change password" action={async (v, f) => {
      await send("/api/auth/change-password", { currentPassword: v.current, newPassword: v.next, revokeOtherSessions: true });
      f.reset();
      return "Password changed. Other devices were signed out.";
    }}>
      <Field label="Current password" name="current" type="password" autoComplete="current-password" />
      <Field label="New password" name="next" type="password" autoComplete="new-password" minLength={10} maxLength={128} hint="At least 10 characters." />
    </Form>
  );
}

export function DeleteAccountForm() {
  return (
    <Form button="Delete my account" done={() => go("/")} action={async (v) => { await send("/api/auth/delete-user", { password: v.password }); }}>
      <Field label="Type your password to delete your account" name="password" type="password" autoComplete="current-password" />
    </Form>
  );
}

export function UploadForm({ accept }: { accept: string }) {
  return (
    <Form button="Upload" action={async (_, f) => { await send("/api/files", new FormData(f)); window.location.reload(); }}>
      <Field label="File" name="file" type="file" accept={accept} />
    </Form>
  );
}

type Link = { url: string; expiresAt: string; openedAt: string | null } | null;
/** Makes, shows, copies, renews and switches off the link to one record. */
export function ShareLink({ kind, id, link: first }: { kind: string; id: string; link: Link }) {
  const [link, setLink] = useState(first);
  const [say, setSay] = useState("");
  const act = async (what: "make" | "renew" | "stop") => {
    setSay("");
    try { setLink((await send<{ link: Link }>("/api/shares", { kind, id, do: what })).link); } catch (e) { setSay((e as Error).message); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link!.url); setSay("Copied."); } catch { setSay("Select the link and copy it."); }
  };
  return (
    <div data-part="share">
      {link
        ? <>
          <p><code>{link.url}</code> <small>Works until {link.expiresAt.slice(0, 10)}. {link.openedAt ? `Last opened ${link.openedAt.slice(0, 10)}.` : "Not opened yet."}</small></p>
          <button type="button" onClick={copy}>Copy link</button> <button type="button" onClick={() => act("renew")}>Replace with a new link</button> <button type="button" onClick={() => act("stop")}>Switch off</button>
        </>
        : <button type="button" onClick={() => act("make")}>Make a link</button>}
      <p role="status">{say}</p>
    </div>
  );
}
