// Reads a fee list pasted from a spreadsheet: name, class, fee, and the rest if it is there.
import type { TreatmentRow } from "@/product/charts"; import { workOf } from "./tooth";
export type Read = { list: Omit<TreatmentRow, "id">[]; problems: string[] };
const CLS: Record<string, "A" | "B" | "C" | "N"> = { a: "A", preventive: "A", preventative: "A", diagnostic: "A", b: "B", basic: "B", intermediate: "B", c: "C", major: "C", n: "N", none: "N", "not covered": "N", cosmetic: "N" };
export function readFees(text: string): Read {
  const list: Read["list"] = [], problems: string[] = [];
  text.split(/\r?\n/).forEach((raw, k) => {
    if (!raw.trim()) return; const odd = !raw.includes("\t") && raw.replace(/"[^"]*"/g, "").match(/\d{1,3},\d{3}(?!\d)/); if (odd) { problems.push(`Line ${k + 1}: the comma in ${odd[0]} is unclear. Write ${odd[0].replace(",", "")}, or copy the cells straight from the spreadsheet`); return; }
    const cells = (raw.includes("\t") ? raw.split("\t") : raw.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.slice(0, -1).map((c) => c.replace(/,$/, ""))).map((c) => c.trim().replace(/^"|"$/g, "").replace(/""/g, '"').trim()).filter((c, i, all) => c || i < all.length);
    const code = cells.find((c) => /^D\d{4}$/i.test(c)) ?? "", cls = cells.map((c) => CLS[c.toLowerCase()]).find(Boolean), money = cells.filter((c) => /^\$?\s?\d[\d,]*(\.\d{1,2})?$/.test(c)).map((c) => Number(c.replace(/[$,\s]/g, ""))), name = cells.find((c) => /[a-z]{3}/i.test(c) && !/^D\d{4}$/i.test(c) && !CLS[c.toLowerCase()]);
    if (!money.length && k === 0) return; // the row of headings
    if (!name) { problems.push(`Line ${k + 1}: no treatment name`); return; } if (!money.length) { problems.push(`Line ${k + 1}: no fee for ${name}`); return; } if (!cls) { problems.push(`Line ${k + 1}: write Preventive, Basic, Major or Not covered for ${name}`); return; }
    const two = ["crown", "bridge", "denture"].includes(workOf(name)); list.push({ name: name.slice(0, 80), code: code.toUpperCase(), cls, fee: Math.round(money[0] * 100), minutes: money[1] && money[1] >= 5 && money[1] <= 480 ? Math.round(money[1]) : 60, second: two ? 30 : 0, gap_low: two ? 14 : 0, gap_high: two ? 42 : 0 });
  });
  return { list, problems };
}
