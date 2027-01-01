import { pdf, type Person, upload } from "./helpers"; import { approved, benefitOf, patient, treatmentOf } from "./make";

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/treatments/[id]": { make: async (p) => `/api/treatments/${(await p.ok("POST", "/api/treatments", { list: [treatmentOf("SECRET-A")] })).treatments[0].id}`, change: treatmentOf("stolen") },
  "/api/benefits/[id]": { make: async (p) => `/api/benefits/${(await p.ok("POST", "/api/benefits", benefitOf("SECRET-A"))).benefit.id}`, change: benefitOf("stolen") },
  "/api/charts/[id]": { make: async (p) => `/api/charts/${await patient(p)}`, change: { label: "stolen" } },
  "/api/charts/[id]/move": { make: async (p) => `/api/charts/${await patient(p)}/move`, change: { item: "d", start: "2027-10-11", finish: "2027-10-25" } },
  "/api/charts/[id]/visit": { make: async (p) => `/api/charts/${await approved(p)}/visit`, change: { item: "r", start: null, finish: null, paid: null } },
  "/api/charts/[id]/approve": { make: async (p) => `/api/charts/${await patient(p)}/approve`, change: { agree: true } },
  "/api/charts/[id]/reopen": { make: async (p) => `/api/charts/${await approved(p)}/reopen` },
  "/api/charts/[id]/close": { make: async (p) => `/api/charts/${await approved(p)}/close` },
  "/api/charts/[id]/rest": { make: async (p) => `/api/charts/${await approved(p)}/rest`, change: { from: "2027-11-01" } },
  "/api/charts/[id]/code": { make: async (p) => `/api/charts/${await approved(p)}/code` },
  "/api/charts/[id]/paper": { make: async (p) => `/api/charts/${await approved(p)}/paper` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
