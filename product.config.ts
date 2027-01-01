/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Yearcrown",
  /** Short, lower case. Used for cookies and file names. */
  slug: "yearcrown",
  port: 5211,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 200, charts: 60 } } as Plan,
  /** `charts` is the number of patients planned in a calendar month. */
  plans: [
    { id: "office", name: "One office", monthly: 99, currency: "USD", stripePriceEnv: "STRIPE_PRICE_OFFICE", limits: { members: 8, storageMb: 1000, charts: 150 } },
    { id: "busy", name: "Busy office", monthly: 179, currency: "USD", stripePriceEnv: "STRIPE_PRICE_BUSY", limits: { members: 30, storageMb: 5000, charts: 800 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
