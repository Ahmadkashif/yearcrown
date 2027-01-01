# Status

Yearcrown (folder p11-maxplan), 2027-01-01. Port 5211, tests 5311.

## Acceptance criteria

The criteria are in `docs/PRODUCT.md`. "Journey" is `tests/e2e/journey.spec.ts`, run at 360 px and 1280 px.

| # | Criterion, in short | Proof |
|---|---|---|
| 1 | Benefit plans, fees, patients and treatments typed or pasted, and corrected | `tests/unit/paste.test.ts`, `tests/api/charts.test.ts`; journey |
| 2 | Allowance, deductible, percent, maximum, in that order | `tests/engine/plan.test.ts`, sums worked out by hand |
| 3 | No plan breaks a limit that the dentist set | `tests/engine/plan.test.ts`: 1,500 made-up cases through a checker that knows nothing of the planner |
| 4 | No cheaper dates are found than the lowest cost shown, or the screen says how much cheaper they could be | `tests/engine/plan.test.ts`: the same cases against every way to spread the work, and 500 cases against 200 random sets of dates each |
| 5 | Never dearer than everything soon, or than the split by hand | `tests/engine/plan.test.ts`; `npm run study` |
| 6 | A treatment with two visits counts on the day the plan says | `tests/engine/plan.test.ts` |
| 7 | Waiting periods, frequency limits, any first month, money carried over, a new deductible | `tests/engine/plan.test.ts`; `tests/api/charts.test.ts` runs each month and each way to count |
| 8 | "Can't wait" is never moved, whatever it costs | `tests/engine/plan.test.ts`: the same dates in every way in 400 cases. The form has no answer filled in: someone must say if a treatment can wait |
| 9 | Only a named dentist approves, and a change ends the approval | `tests/api/charts.test.ts`; journey |
| 10 | The patient's page has no office notes, needs a code, ends, and can be switched off. Before the code, neither the page nor its source names Yearcrown or the subject | `tests/api/share.test.ts`, `tests/api/charts.test.ts`; journey |
| 11 | Real payments replace estimates, and the rest is planned again | `tests/engine/plan.test.ts`, `tests/api/charts.test.ts`; journey |
| 12 | Practices can't see each other | `tests/api/isolation.test.ts` |
| 13 | "Today" is the day where the practice is | `tests/api/today.test.ts`, `tests/api/zone.test.ts`; journey, in a browser set to Denver |
| 14 | What a dentist approved and the patient answered is kept, and then only an owner can delete the plan | `tests/api/approvals.test.ts`; journey |

## Checks

All run on 2027-01-01 from a clean copy without `node_modules`, except Lighthouse, Docker and the walk.

- `npm test`: 12 engine tests and 100 unit and API tests pass. Three of them fix the clock at the evening of December 31 in New York and Los Angeles, when UTC has the next day, and at the morning of January 1 in Tokyo, when UTC has the day before.
- `npm run test:e2e`: 12 of 12 pass (6 journeys at two sizes, axe WCAG 2.1 AA, no page wider than the screen). It also reads the source of a live and a dead private link, for the name and for the words of the home page.
- `npm run typecheck` and `npm run build` pass. `npm audit` finds 0 known vulnerabilities.
- `docker compose up`: builds, becomes healthy, opens the home page and the sample, and makes the patient's page as a PDF.
- Lighthouse, performance on a phone: home 97, method 99. Before the last changes to the planner and the private link: pricing 92, and 100 for all three on a laptop. Accessibility was 100 every time.
- Home page on a phone: 250 KB before pictures, 313 KB with them.
- Walked as a new practice on a phone from sign-up to the first plan. The browser journey, also at phone size, goes on through the dentist's approval, the link and code, the patient's question and yes, and a payment lower than expected. A second walk on a phone chose the lowest cost for a sample patient against the suggestion, read the warning that names each treatment waiting more than 12 months, approved it and opened the office copy. Faults found and fixed: "Can wait" was filled in before anyone had said so, the program suggested waiting a year longer to save $75, and a long practice name pushed the menu to a second row.
- Random dates against the lowest cost: 1,500 made-up cases with 1,500 tries each, four times over. No dates were cheaper where the planner says it is sure. Every possible set of dates in 1,068 small cases, 1,039 of them sure: the same result. Where it isn't sure, dates up to $72 cheaper were found, never more than the screen says.

## Known limits

- No practice has used it yet, and no insurer's payment has been compared with its sums.
- No dentist or dental biller has checked it.
- The start value of $200 for a year of waiting is ours. An owner can change it under Practice.
- The 12 months are counted from the first day of the plan. When the rest is planned again, they are counted from the new first day.
- With many mixed treatments the search stops early. The screen then says how much a cheaper plan could still save.
- The saving is often zero. A careful split by hand gets most of it: see the README.
- One dental plan for each patient. No second insurance, no orthodontic plans.
- It doesn't look up benefits or connect to a practice system. Staff type in what the insurer told them.
- The practice types what the plan allows for each treatment. Rules inside a plan, such as a cheaper treatment paid instead, or no payment for a missing tooth, are entered by hand as that amount.
- It suggests days, and doesn't know the schedule. Visits are booked in the practice's own system.
- A plan with very many treatments may stop before every way is tried. The screen says so when that happens.
- Real email sending (SMTP) and Stripe payments are written but were not tried against the real services, because we have no keys.
- A practice made by a browser that gives no time zone counts in New York time until an owner changes it. The Practice page says so.
- One server with one SQLite file. The file is not encrypted by the product: use an encrypted disk. English only.

## The owner must supply

- A **HIPAA business associate agreement** with the host and the email company, and one to sign with each practice, before the first real patient. A review of the security rule by someone who knows it.
- A domain, and hosting with https and an encrypted disk that is backed up.
- A trademark check on the name "Yearcrown".
- A dentist and a dental biller who read the sample plans and the sums.
- An SMTP account (`SMTP_URL`, `MAIL_FROM`) and an address for the contact page (`CONTACT_EMAIL`).
- Stripe keys and two prices, to take money. Until then the trial has no end.
- A lawyer's review of `privacy` and `terms` in `src/app/(site)/` (both are drafts and lack the company's name and address).
