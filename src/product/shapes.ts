import { z } from "zod";
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Give a date").refine((d) => !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d, "That date doesn't exist").refine((d) => d > "2000" && d < "2100", "Check the year");
const cents = (what: string, max = 10_000_000) => z.number(`Give ${what}`).int().min(0, `${what} can't be less than 0`).max(max, `${what} is too high`);
const short = (what: string, max = 80) => z.string().trim().min(1, `Give ${what}`).max(max, `${what} is too long`);
export const Cls = z.enum(["A", "B", "C", "N"]);
const mins = z.number().int().min(0).max(480);
const gapOk = (x: { second?: number; gap_low?: number; gap_high?: number }) => !x.second || (x.gap_high ?? 0) >= (x.gap_low ?? 0);

export const Practice = z.object({ phone: z.string().trim().max(40), sitting: z.number().int().min(30, "A visit is at least 30 minutes").max(480), pace: z.number().int().min(1).max(60), worth: cents("what a year of waiting must save", 500_000).optional() });
export const Dentist = z.object({ userId: z.string().max(80), name: short("the dentist's name, as patients know it"), on: z.boolean() });
export const Treatment = z.object({ name: short("a name"), code: z.string().trim().max(12).default(""), cls: Cls, fee: cents("the fee"), minutes: mins.min(5, "Give the minutes"), second: mins.default(0), gap_low: z.number().int().min(0).max(365).default(0), gap_high: z.number().int().min(0).max(365).default(0) }).refine(gapOk, { path: ["gap_high"], message: "The most days can't be fewer than the least" });
export const Treatments = z.object({ list: z.array(Treatment).min(1, "There is nothing to add").max(300) });

export const Rules = z.object({
  starts: z.string().regex(/^(0[1-9]|1[0-2])-01$/, "Choose the month in which the benefit year starts"), max: cents("the maximum").nullable(), outside: z.array(z.enum(["A", "B", "C"])).max(3),
  deductible: cents("the deductible", 1_000_000), deductibleOn: z.array(z.enum(["A", "B", "C"])).max(3), pays: z.object({ A: z.number().min(0).max(100), B: z.number().min(0).max(100), C: z.number().min(0).max(100) }), counts: z.enum(["start", "finish"]),
});
export const Benefit = z.object({ name: short("the plan's name", 120), rules: Rules, source: z.string().trim().max(300).default(""), checked_on: day.nullable().default(null) });
const maybe = day.nullable();
export const Standing = z.object({ used: cents("what was used"), deductibleMet: cents("the deductible met"), carry: cents("what is carried over"), waits: z.object({ A: maybe, B: maybe, C: maybe }), ends: maybe });
export const Item = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/), code: z.string().trim().max(12), name: short("the treatment"), tooth: z.string().trim().max(30), cls: Cls, fee: cents("the fee"), allow: cents("what the plan counts"), paidFrom: maybe,
  minutes: mins, second: mins, gap: z.tuple([z.number().int().min(0).max(365), z.number().int().min(0).max(365)]), need: z.enum(["now", "by", "can"]), by: maybe,
  after: z.array(z.object({ id: z.string().max(40), days: z.number().int().min(0).max(730) })).max(10), together: z.string().trim().max(20),
  did: z.object({ start: day, finish: maybe, paid: cents("what was paid").nullable() }).nullable().optional(),
}).refine((i) => !i.second || i.gap[1] >= i.gap[0], "The most days between two visits can't be fewer than the least").refine((i) => i.need !== "by" || !!i.by, "Give the last day, or choose another limit")
  .refine((i) => !i.did?.finish || i.did.finish >= i.did.start, "The finish can't be before the start");
export const Items = z.array(Item).max(24, "At most 24 treatments in one plan").superRefine((list, c) => {
  const ids = new Set(list.map((i) => i.id)); if (ids.size !== list.length) c.addIssue("Two treatments have the same id");
  for (const i of list) for (const a of i.after) if (a.id === i.id || !ids.has(a.id)) c.addIssue(`${i.name}: choose another treatment to come first`);
});
export const NewChart = z.object({ label: short("a chart number or initials", 40), benefitId: z.string().max(80), standing: Standing, from_day: day, as_of: day }).refine((x) => x.as_of <= x.from_day, { path: ["from_day"], message: "The first visit can't be before the day the benefits were checked" });
export const ChartChange = z.object({ label: short("a chart number or initials", 40), benefitId: z.string().max(80), standing: Standing, from_day: day, as_of: day, items: Items, note: z.string().max(2000), message: z.string().max(600), way: z.enum(["soon", "hand", "best", "near"]) }).partial();
export const Move = z.object({ item: z.string().max(40), start: day, finish: day });
export const Did = z.object({ item: z.string().max(40), start: day.nullable(), finish: maybe, paid: cents("what was paid").nullable() });
export const Approve = z.object({ agree: z.literal(true, "Tick the box to say that you have read the plan") });
export const Code = z.object({ code: z.string().trim().regex(/^\d{6}$/, "The code has 6 numbers") });
export const Answer = Code.extend({ answer: z.enum(["yes", "question"]), question: z.string().trim().max(600).default("") }).refine((x) => x.answer === "yes" || x.question.length > 2, { path: ["question"], message: "Write your question" });
export type Rules = z.infer<typeof Rules>; export type ItemIn = z.infer<typeof Item>; export type StandingIn = z.infer<typeof Standing>;
