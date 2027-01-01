// Shows messages that were not sent because SMTP_URL is not set.
import { closeDb, db } from "../src/server/db.ts";
const rows = db().prepare("select * from outbox order by id desc limit ?").all(Number(process.argv[2] ?? 10)) as Record<string, string>[];
for (const m of rows.reverse()) console.log(`#${m.id} ${m.at} ${m.status}${m.error ? ` (${m.error})` : ""}\nTo: ${m.to_address}\nSubject: ${m.subject}\n\n${m.body}\n${"-".repeat(60)}`);
if (!rows.length) console.log("The outbox is empty.");
closeDb();
