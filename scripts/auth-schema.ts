// Prints the SQL for tables the auth library still needs. Run after upgrading better-auth or changing its options,
// then put the output in a new migration.
import { getMigrations } from "better-auth/db/migration";
import { auth } from "../src/server/auth.ts";
const { compileMigrations } = await getMigrations(auth().options);
console.log(await compileMigrations());
