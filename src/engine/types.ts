// Money is in cents. Dates are "2026-12-14". Class A is preventive, B basic, C major. "N" is not covered.
export type Cls = "A" | "B" | "C" | "N";
/** What a dental plan says about money. Entered once by the practice and used for many patients. */
export type Benefit = {
  /** Month and day on which the benefit year starts, such as "01-01" or "07-01". */ starts: string;
  /** The most the plan pays in one year. Null when it has no limit. */ max: number | null;
  /** Classes that don't use up the maximum. */ outside: Cls[];
  deductible: number; /** Classes the deductible is taken from. */ deductibleOn: Cls[];
  /** Percent the plan pays for each class. */ pays: { A: number; B: number; C: number };
  /** Which visit counts for a treatment that takes two: the day it is started or finished. */ counts: "start" | "finish";
};
/** Where one patient stands today. */
export type Standing = {
  /** Paid by the plan so far in this benefit year. */ used: number; deductibleMet: number;
  /** Extra maximum carried into the next benefit year. */ carry: number;
  /** First day each class is paid, when a waiting period is still running. */ waits: { A: string | null; B: string | null; C: string | null };
  /** Last day of coverage, when it is known to end. */ ends: string | null;
};
export type Need = "now" | "by" | "can";
export type Item = {
  id: string; code: string; name: string; tooth: string; cls: Cls;
  /** What the patient is charged in all. In network this is the plan's fee. */ fee: number;
  /** The amount the plan counts: its allowance, or the cheaper treatment it pays for instead. */ allow: number;
  /** The plan pays nothing before this day, because of a frequency limit. */ paidFrom: string | null;
  minutes: number; /** Minutes of the second visit, or 0 when one visit is enough. */ second: number;
  /** Fewest and most days between the two visits. */ gap: [number, number];
  /** Set by the dentist. "now" is done as soon as possible, "by" not after the date. */ need: Need; by: string | null;
  /** Treatments that must be finished first, and the days to heal after them. */ after: { id: string; days: number }[];
  /** Treatments with the same word here are done in the same visit. */ together: string;
  /** What really happened. The finish is null while the second visit is still to come, and `paid` is null until the plan has answered. */
  did?: { start: string; finish: string | null; paid: number | null } | null;
};
export type Case = { benefit: Benefit; standing: Standing; items: Item[]; /** First day the patient can come. */ from: string; /** The day on which the standing was true, when it isn't the first day. */ asOf?: string; /** Fewest days between two visits. */ pace: number; /** Longest visit in minutes. */ sitting: number };
export type Done = { item: string; start: string; finish: string };
export type Line = { item: string; /** The day the plan counts. */ day: string; year: string; plan: number; patient: number; deductible: number; /** Why the plan pays less than its percent. */ why: "none" | "not-covered" | "waiting" | "too-soon" | "ended" | "max" };
export type Year = { from: string; plan: number; patient: number; /** Left of the maximum. Null without a limit. */ left: number | null };
export type Bill = { lines: Line[]; years: Year[]; plan: number; patient: number };
export type Way = { done: Done[]; bill: Bill };
