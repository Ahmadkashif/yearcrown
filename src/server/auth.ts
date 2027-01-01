import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { anonymous, organization } from "better-auth/plugins";
import { product } from "../../product.config.ts";
import { record } from "./audit.ts";
import { db } from "./db.ts";
import { sendMail } from "./email.ts";
import { env } from "./env.ts";
import { removeWorkspaceFiles } from "./files.ts";
import { limit } from "./limit.ts";
import { assertRoom, stopSubscription, trialEnd } from "./plans.ts";

const refuse = (message: string) => new APIError("FORBIDDEN", { message });
const isSample = (id: string) => !!db().prepare("select 1 from workspace where id = ? and sample = 1").get(id);
const onlyRoles = (role: string) => {
  if (role !== "owner" && role !== "member") throw new APIError("BAD_REQUEST", { message: "A role is owner or member." });
};
/** Our own errors, in the form the auth library passes on to the browser. */
const pass = <T>(fn: () => T): T => {
  try { return fn(); } catch (e) {
    const status = (e as { status?: number }).status;
    throw status === 429 ? new APIError("TOO_MANY_REQUESTS", { message: (e as Error).message }) : status ? refuse((e as Error).message) : e;
  }
};

function build() {
  return betterAuth({
    appName: product.name,
    baseURL: env.appUrl,
    secret: env.authSecret,
    database: db(),
    telemetry: { enabled: false },
    trustedOrigins: [env.appUrl],
    // Our own routes do these, with checks the library does not know about.
    disabledPaths: ["/organization/create", "/organization/list-user-invitations", "/sign-in/anonymous", "/delete-anonymous-user"],
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, token }) => {
        await sendMail({
          to: user.email,
          subject: `Reset your ${product.name} password`,
          text: `Open this link within one hour to choose a new password:\n\n${env.appUrl}/reset?token=${token}\n\nIf you did not ask for this, ignore this message. Your password stays the same.`,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: !!env.smtpUrl,
      sendVerificationEmail: async ({ user, url }) => {
        await sendMail({ to: user.email, subject: `Confirm your email for ${product.name}`, text: `Open this link to confirm your email address:\n\n${url}` });
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        beforeDelete: async (user) => { await leaveEverything(user.id); },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 120,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 600, max: 10 },
        "/request-password-reset": { window: 600, max: 5 },
        "/reset-password": { window: 600, max: 10 },
        "/get-session": false,
      },
    },
    advanced: {
      cookiePrefix: product.slug,
      useSecureCookies: env.appUrl.startsWith("https:"),
      ipAddress: { trustedProxies: env.trustedProxies },
    },
    hooks: {
      // The limits above count by address. This one counts by account, so changing address does not help.
      before: createAuthMiddleware(async (ctx) => {
        const email = String(ctx.body?.email ?? "").toLowerCase();
        if (ctx.path === "/sign-in/email") pass(() => limit(`sign-in:${email}`, 20, 900));
        if (ctx.path === "/request-password-reset") pass(() => limit(`reset:${email}`, 5, 3600));
      }),
    },
    plugins: [
      organization({
        creatorRole: "owner",
        organizationLimit: 10,
        invitationExpiresIn: 7 * 24 * 60 * 60,
        cancelPendingInvitationsOnReInvite: true,
        requireEmailVerificationOnInvitation: false, // the secret link in the invitation is the proof
        membershipLimit: 10_000, // the plan's own limit is checked below
        sendInvitationEmail: async ({ id, email, organization, inviter }) => {
          await sendMail({
            to: email,
            subject: `${inviter.user.name} invited you to ${organization.name} on ${product.name}`,
            text: `${inviter.user.name} invited you to work in ${organization.name}.\n\nOpen this link within 7 days to join:\n\n${env.appUrl}/invite/${id}`,
          });
        },
        organizationHooks: {
          afterCreateOrganization: async ({ organization: o, user }) => {
            db().prepare("insert into workspace (id, trial_ends_at, sample) values (?, ?, ?)").run(o.id, trialEnd(), user.isAnonymous ? 1 : 0);
            record({ workspaceId: o.id, userId: user.id, userName: user.name }, "workspace.created", o.name);
          },
          afterUpdateOrganization: async ({ organization: o, user }) => {
            if (o) record({ workspaceId: o.id, userId: user.id, userName: user.name }, "workspace.renamed", o.name);
          },
          beforeDeleteOrganization: async ({ organization: o }) => { await stopSubscription(o.id); },
          afterDeleteOrganization: async ({ organization: o }) => { removeWorkspaceFiles(o.id); },
          beforeCreateInvitation: async ({ invitation, inviter, organization: o }) => {
            onlyRoles(invitation.role);
            if (isSample(o.id)) throw refuse("Create an account to invite people. This is a sample workspace.");
            if (env.smtpUrl && !inviter.emailVerified) throw refuse("Confirm your own email first. Then you can invite people.");
            pass(() => { limit(`invite:${o.id}`, 50, 86400); assertRoom(o.id, "members"); });
          },
          afterCreateInvitation: async ({ invitation, inviter, organization: o }) =>
            record({ workspaceId: o.id, userId: inviter.id, userName: inviter.name }, "member.invited", invitation.email),
          afterCancelInvitation: async ({ invitation, cancelledBy: u, organization: o }) =>
            record({ workspaceId: o.id, userId: u.id, userName: u.name }, "invitation.cancelled", invitation.email),
          beforeAcceptInvitation: async ({ organization: o, user }) => {
            if (user.isAnonymous) throw refuse("Create an account first, then open the invitation again.");
            pass(() => assertRoom(o.id, "members", { invitationCounted: true }));
          },
          afterAcceptInvitation: async ({ user, organization: o }) =>
            record({ workspaceId: o.id, userId: user.id, userName: user.name }, "member.joined", user.email),
          afterRemoveMember: async ({ user, organization: o }) =>
            record({ workspaceId: o.id, userId: null, userName: "Workspace" }, "member.left", user.email),
          beforeUpdateMemberRole: async ({ newRole }) => onlyRoles(newRole),
          afterUpdateMemberRole: async ({ member, previousRole, user, organization: o }) =>
            record({ workspaceId: o.id, userId: null, userName: "Workspace" }, "member.role", user.email, previousRole, member.role),
        },
      }),
      anonymous({
        generateName: () => "Sample visitor",
        onLinkAccount: async ({ anonymousUser }) => { await leaveEverything(anonymousUser.user.id); },
      }),
    ],
  });
}

/** Before an account goes: delete the workspaces where this person is alone, and stop if others would be left without an owner. */
async function leaveEverything(userId: string) {
  const mine = db().prepare(`select o.id, o.name,
      (select count(*) from member where organizationId = o.id) as people,
      (select count(*) from member where organizationId = o.id and role = 'owner' and userId <> ?) as otherOwners
    from organization o join member m on m.organizationId = o.id where m.userId = ?`).all(userId, userId) as { id: string; name: string; people: number; otherOwners: number }[];
  const stuck = mine.find((w) => w.people > 1 && w.otherOwners === 0);
  if (stuck) throw refuse(`You are the only owner of ${stuck.name}. Make someone else an owner first, or delete that workspace.`);
  for (const w of mine.filter((w) => w.people === 1)) await destroyWorkspace(w.id);
  db().prepare("update audit set user_id = null, user_name = 'Deleted account' where user_id = ?").run(userId);
  db().prepare("delete from outbox where to_address = (select email from user where id = ?)").run(userId);
}

export async function destroyWorkspace(id: string) {
  await stopSubscription(id);
  db().prepare("delete from organization where id = ?").run(id); // everything else goes with it
  removeWorkspaceFiles(id);
}

type Auth = ReturnType<typeof build>;
const kept = globalThis as typeof globalThis & { __auth?: Auth };
export const auth = (): Auth => (kept.__auth ??= build());
export const resetAuth = () => { kept.__auth = undefined; };
