# Yearcrown

**Promise.** Enter the treatment plan, the dentist's order and what the insurance has left. Get the visit plan that costs the patient least, with a page they can take home.

## Who buys it
The owner or office manager of a US dental practice. The user is the treatment coordinator, who explains the money to the patient in the chair.

## The job today
The patient needs $5,000 of work and the insurance pays up to $1,500 a year. The coordinator prints the whole plan from the practice system, sees "over annual max" next to half of it, and works out by hand what could wait until the benefits start again. Open Dental can show estimates as of one date for the whole plan, and its manual lists "NewYear" as an example of a priority that staff set by hand. It doesn't work out the split.

Three things go wrong by hand. A crown started in December and cemented in January counts in January: the federal GEHA plan, for one, dates a crown by the day it is cemented and a root canal by the day the canal is filled. The deductible is due again in the new year. And a waiting period or a frequency limit can make the later date the only one that is paid at all.

## The group we serve better
**Practices that explain treatment money face to face, without a large system project.** We do one step well: the split, on dates that really count, inside the dentist's limits.
1. **The dentist's limits come first.** Each treatment is marked "can't wait", "by a date" or "can wait", with what must come before it and how long to heal. The program never moves treatment past those limits, and says what the limit costs.
2. **The date that counts.** Treatments with two visits have a start and a finish, and the plan's own rule says which one counts.
3. **Three ways side by side.** Everything as soon as possible, the usual hand split, and the lowest cost, with the patient's cost for each year. One is suggested. An extra year of waiting has to save at least $200, or what the practice sets, and no treatment is suggested to wait more than 12 months. The dentist can choose a longer plan on purpose.
4. **A page for the patient.** Visits, what the insurance should pay, what they pay and when, in plain words, marked as an estimate.

## The journey
1. Open the sample practice. Move a crown from December to January and watch the cost.
2. Sign up. Add the practice's fees, or paste them.
3. Enter a benefit plan once: year start, maximum, deductible, percent for each class, waiting periods, frequency limits, which date counts. Use it again for the next patient.
4. Enter the patient's plan with initials or a chart number, and what is used so far. Paste or type the treatments.
5. The dentist sets the limits: can't wait, by when, what comes first, same visit.
6. See the suggested dates and why. Move a visit by hand and see the cost.
7. A dentist approves it by name. Print the patient's page, or send a link that ends.
8. The patient says yes or asks a question. Mark visits done and enter what the insurance paid: the rest is worked out again.

## Acceptance criteria
1. A benefit plan, fees, a patient and treatments can be typed or pasted, and corrected at any time.
2. The insurance estimate follows the order: allowance, alternate benefit, deductible, percent, maximum. It matches examples worked out by hand from official plan brochures.
3. No plan the program makes breaks a limit the dentist set. A separate checker tests this.
4. The lowest cost found is the lowest there is, the order of claims inside a year included. Dates drawn at random never beat it. Where the search can't be sure, it says how much could be missing.
5. The lowest cost is never dearer for the patient than everything as soon as possible, or than the usual hand split.
6. A treatment with two visits counts on the date the plan says, also across the end of the year.
7. Waiting periods, frequency limits, a benefit year that starts in any month, rollover and a second deductible are all counted.
8. "Can't wait" is never moved, whatever it costs, and the screen says so.
9. Only a named dentist approves. A change after that needs a new approval.
10. The patient's page has no internal notes, is marked as an estimate, and its link ends and can be switched off.
11. Actual payments replace estimates, and the rest is planned again.
12. One practice can never see another's data.
13. "Today" is the day where the practice is, never the day in UTC, so an evening on December 31 stays in the old year.
14. What a dentist approved and the patient answered is kept when the plan changes, and then only an owner can delete the plan.

## Out
Checking eligibility with insurers, sending claims, two insurances at once, orthodontic plans, financing offers, and any advice on what treatment is needed. **The dentist decides what can wait. The program only counts.**
