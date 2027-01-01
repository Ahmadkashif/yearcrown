import { closeDb, db } from "../src/server/db.ts";
console.log(`Database ready: ${(db().prepare("select count(*) n from migrations").get() as { n: number }).n} migrations have run.`);
closeDb();
