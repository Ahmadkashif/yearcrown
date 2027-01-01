# Yearcrown

Splits a dental treatment plan over two benefit years, inside the limits that the dentist sets, so the patient pays less. For dental practices in the United States. (Folder name: maxplan.)

![A treatment plan split over two benefit years](docs/screenshots/plan-laptop.png)

## What it does

1. Paste your fees, or type them.
2. Enter a dental plan once: when its year starts, the maximum, the deductible, the percent for each class, and which visit counts for a crown.
3. Add a patient by chart number, with what is used up so far, waiting periods and money carried over.
4. The dentist marks each treatment: can't wait, by a date, or can wait. And what must be finished first, and how long to heal.
5. See the ways side by side: everything soon, the usual split by hand, and the lowest cost. It suggests one of them, and never one where a treatment waits more than 12 months. If the lowest cost waits longer, it also looks for a lower cost within 12 months. Move a visit yourself and see what it costs.
6. A named dentist approves the plan. Nobody else can.
7. Print a page for the patient, or send a link with a code. They say yes or ask a question.
8. Record the visits and what the insurance really paid. The rest is planned again.

A claim must carry the day the work was really done. Yearcrown plans when visits happen, never what is written on a claim. If a visit moves, the sums are worked out again.

Yearcrown counts money and dates. It never decides what can wait, and every sum is an estimate until the insurance pays.

## Run it

Node 24 or newer.

```sh
npm install
npm run build && npm start     # http://127.0.0.1:5211
npm run seed                   # optional: an account with a sample practice, prints the password
```

Or `docker compose up --build`. "Look at a sample practice" on the home page needs no account.

Settings are in `.env.example`. All are optional on your own computer. Without `SMTP_URL`, emails are kept: `npm run outbox`. In production set `APP_URL` with https.

**Before real patients:** a practice needs a business associate agreement with whoever hosts this, and the host needs one with its own suppliers. See `STATUS.md`.

## Tests

```sh
npm test                               # engine, unit and API tests
npx playwright install chromium        # once, or set PW_CHANNEL=chrome
npm run test:e2e                       # whole journeys at 360 px and 1280 px, with axe
npm run typecheck
```

## What we measured

We took the rules of six federal dental plans from their 2027 brochures and the fees from New York's public dental fee schedule. Twelve made-up treatment plans, each planned from the 4th of every month, give 864 cases. Every number is what the patient pays, on average.

| How the work is spread | Patient pays |
|---|---|
| Everything as soon as possible | $3,042 |
| A careful split by hand: work that can wait goes to the new year once the maximum is gone | $2,848 |
| **Yearcrown, the dates it suggests** | $2,809 |
| Yearcrown, the lowest cost it shows next to them | $2,783 |

- **Often there is nothing to save.** In 483 of 864 cases the split costs the same as doing everything soon. Small plans fit in one year.
- **A careful split by hand already gets most of it.** Yearcrown's suggestion was cheaper than that in 124 cases, by $300 on average there. The gain comes with many crowns, a small maximum, or a crown that is started in one year and cemented in the next.
- **It never suggests a wait of more than 12 months, and skips a small saving for a long wait.** In 89 cases the lowest cost would hold a treatment back longer than that. For a shorter wait, an extra year must save at least $200, or the amount the practice sets. In 170 cases it passed over the lowest cost. That cost $128 on average there and ended the work 292 days sooner. In 81 cases this made it dearer than the split by hand, by $41 on average.
- **The order inside a year counts too.** The deductible comes off the first claims, so it costs less when that is work the plan pays a lower percent of. The search tries this wherever the dentist's limits allow it.
- The lowest cost was never dearer than the other ways, and a separate checker found no broken limit. In all 864 cases the search could rule out anything cheaper. In large mixed plans it sometimes can't, and then the screen says how much a cheaper plan could still save.
- The slowest case took 38 ms. A made-up plan with 24 mixed treatments can take about 2 seconds.

What this does not show: the treatment plans are made up, the mix is ours, and no insurer has paid a claim on it. We set what is urgent and how long the rest can wait. For a real patient the dentist decides that. Real plans also refuse claims for reasons that no calculation sees. No practice has used Yearcrown yet.

`npm run study` runs it again. The rules of the six plans are in `scripts/study.ts` with their links.

## How it is built

- `src/engine/`: the insurance sum (`bill.ts`), the planner (`plan.ts`), visits (`book.ts`) and a checker that knows nothing of the planner (`check.ts`). No framework. Money is in cents.
- `src/client/`: the screens. `src/product/`: charts, approval, the patient's page, the PDF. `src/server/` is the shared base: accounts, workspaces, plans, share links.
- One Node process and one SQLite file.

**How a sum is made.** Treatments are counted in the order of the day that the plan counts. For each one: the amount the plan allows, less the deductible that is still due, times the percent, up to what is left of the maximum. Each benefit year starts fresh (`src/engine/bill.ts`).

`npm run backup` copies the database, files and secret into one folder, also while the app runs. To restore, stop the app and put them back in `DATA_DIR`. Keep the secret: patients' links are worked out from it.

`npm run pictures` takes the pictures again from a running server.

More: `docs/PRODUCT.md`, `docs/MARKET.md`, `brand/BRAND.md`, `STATUS.md`, `DATA_LICENSES.md`.

## Licence

Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, data and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
