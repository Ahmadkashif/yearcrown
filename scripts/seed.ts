// Makes an account with a filled sample workspace, and prints how to sign in.
import { randomBytes, randomUUID } from "node:crypto";
import { seedSample } from "../src/product/seed.ts";
import { auth } from "../src/server/auth.ts";
import { closeDb, db } from "../src/server/db.ts";
import { env } from "../src/server/env.ts";
import { scoped } from "../src/server/scoped.ts";

const email = "sample@example.com";
if (db().prepare("select 1 from user where email = ?").get(email)) {
  console.log(`${email} is already there. Nothing changed.`);
} else {
  const password = randomBytes(9).toString("base64url");
  const { user } = await auth().api.signUpEmail({ body: { name: "Sample Owner", email, password } });
  const made = await auth().api.createOrganization({ body: { name: "Sample workspace", slug: randomUUID(), userId: user.id } });
  await seedSample({ id: made!.id, data: scoped(made!.id) });
  console.log(`Sign in at ${env.appUrl}/sign-in\n  email:    ${email}\n  password: ${password}`);
}
closeDb();
