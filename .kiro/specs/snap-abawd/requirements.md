# Requirements Document

## Introduction

Notice to Done — SNAP ABAWD Edition is a mobile-first web app for adults who get SNAP and may be subject to the
ABAWD time limit. Under Food and Nutrition Act §6(o), as amended by P.L. 119-21 §10102 (effective 2025-11-01),
an able-bodied adult without dependents may get SNAP for only 3 countable months in 36, unless they work or
take part in a program at least 80 hours a month, or do workfare. The app reads a mailed notice, reads pay
stubs, decides one month with a deterministic rule pack, and shows a 36-month tracker.

All rules come only from the SNAP section of `docs/rules-source.md`. The app reuses `engine/` (extractor, rule
pack, routes, reminders) and adds `apps/snap-abawd/`. It is a separate folder from `apps/medicaid-work/`.

## Glossary

- **App**: The `apps/snap-abawd/` Cloudflare Pages application.
- **SNAP_Rule_Pack**: `engine/rules/snap-abawd/`, exporting `evaluate(facts): Decision` and tracker functions.
- **Countable_Month**: A month in which the person got SNAP and did not meet the work rule and had no exception.
- **Working_Month**: A month counted as working: work ≥ 80 h, work program ≥ 80 h, or workfare.
- **Tracker**: The 36-month view with Countable and Working months and months remaining.
- **Facts**: The typed boundary between the Extractor and the rules engine (`engine/types.ts`).
- **Sample_Mode**: Runtime flag for the public demo; only bundled sample documents are accepted.
- **SOURCE**: `Food and Nutrition Act §6(o), as amended by P.L. 119-21 §10102; USDA FNS memo 2025-12-22`.

## Requirements

### Requirement 1: Rule pack decides one month

**User Story:** As a SNAP recipient, I want a clear answer for a month, so that I know if it counts toward my 3.

#### Acceptance Criteria

1. THE SNAP_Rule_Pack SHALL export `evaluate(facts, now?)` as a pure function that never throws and returns a Decision with status MEETS, EXEMPT or NEEDS_MORE.
2. WHEN `ageYears` is below 18 or above 64, THE SNAP_Rule_Pack SHALL return EXEMPT.
3. WHEN `ageYears` is 18 through 64 and a work, work program or workfare clause is met, THE SNAP_Rule_Pack SHALL return MEETS unless an exception applies.
4. WHEN `workHoursThisMonth` is at least 80, THE SNAP_Rule_Pack SHALL return MEETS for the month.
5. WHEN `workProgramHoursThisMonth` is at least 80, THE SNAP_Rule_Pack SHALL return MEETS for the month.
6. WHEN `isInWorkfare` is true, THE SNAP_Rule_Pack SHALL return MEETS for the month.
7. WHEN any of these is true, THE SNAP_Rule_Pack SHALL return EXEMPT: responsible for a child under 14; pregnant; physically or mentally unfit for work; exempt from the general work requirements; Indian, Urban Indian or California Indian.
8. THE SNAP_Rule_Pack SHALL NOT treat veteran status, homelessness or former foster youth status as an exception.
9. THE SNAP_Rule_Pack SHALL NOT add work hours and work program hours together.
10. WHEN no clause is met and no exception applies, THE SNAP_Rule_Pack SHALL return NEEDS_MORE.
11. THE SNAP_Rule_Pack SHALL set `source` on every ClauseResult to exactly the SOURCE string.
12. THE SNAP_Rule_Pack SHALL take no input from the Extractor except through Facts, and SHALL NOT call any AIProvider.

### Requirement 2: 36-month tracker

**User Story:** As a SNAP recipient, I want to see my last 36 months, so that I know how many countable months I have left.

#### Acceptance Criteria

1. THE SNAP_Rule_Pack SHALL provide a pure `buildWindow(endMonth)` returning exactly 36 unique "YYYY-MM" months, oldest first, ending at `endMonth`.
2. THE SNAP_Rule_Pack SHALL provide a pure `summarize(entries, endMonth)` returning counts of Countable, Working and Exempt months in the window and `remaining = max(0, 3 − countable)`.
3. THE SNAP_Rule_Pack SHALL ignore entries outside the window.
4. THE App SHALL show countable months used (of 3), months counted as working, and months remaining.
5. WHEN countable months reach 3, THE App SHALL show a plain-language note and tell the person to contact their state SNAP office.
6. THE App SHALL set the chosen month's entry from the Decision, and SHALL let the person tap other months to cycle: no SNAP, countable, working, exempt.
7. WHEN the Decision is NEEDS_MORE and no hours were given, THE App SHALL NOT mark the month countable.
8. THE App SHALL say the state sets the exact 36-month period and SHALL NOT invent its own start date.

### Requirement 3: Four-step flow (Notice → Proof → Months → Send)

**User Story:** As a smartphone-only user, I want a short guided flow.

#### Acceptance Criteria

1. THE App SHALL show four steps in this order: Notice, Proof, Months, Send, with a progress bar.
2. THE App SHALL let the person skip the Notice step.
3. WHEN a notice image is given, THE App SHALL call `/ai` with task `explain` and show request, deadline, case ID and how to respond in plain language.
4. WHEN a proof image is given, THE App SHALL call `/ai` with task `facts`, and SHALL add `workHoursThisMonth` across all proofs.
5. THE App SHALL let the person type hours worked, work program hours, workfare, age, and the month the numbers are for. Typed values SHALL win over proof values.
6. WHILE any proof read is in progress, THE App SHALL disable the button that continues to Months.
7. WHEN a proof arrives after a Decision is shown, THE App SHALL re-run the Decision.
8. WHEN `/ai` fails, THE App SHALL show a clear on-page error.

### Requirement 4: Deciding reasons and citations

#### Acceptance Criteria

1. THE App SHALL show only the clauses that explain the status (met clauses for MEETS, exception clause for EXEMPT, at most 3 for NEEDS_MORE, actionable first).
2. THE App SHALL show the SOURCE string for every reason under "Show the law".
3. THE App SHALL show "Not an official decision" in the sticky banner, on the Months card, on the Send card and in the footer.
4. THE App SHALL write all text at about a 6th-grade reading level.

### Requirement 5: Optional exemption checklist

#### Acceptance Criteria

1. THE App SHALL show a collapsed, optional checklist with the five exceptions in Requirement 1.7.
2. WHEN the person checks or unchecks an item, THE App SHALL re-run the Decision and update the Tracker at once.
3. THE checklist SHALL NOT list veterans, homeless people or former foster youth.

### Requirement 6: Routes and reminders

#### Acceptance Criteria

1. THE App SHALL show generic routes: "Contact your state SNAP office", the state's SNAP website or portal, and mail to the address on the notice.
2. THE routes SHALL NOT contain phone numbers, addresses, emails, fax numbers or URLs, because none are in `docs/rules-source.md` for SNAP.
3. THE App SHALL offer a month-end hours reminder `.ics`, and a notice-deadline `.ics` when the notice has a deadline.
4. THE App SHALL NOT send anything to any agency. The only network call is `/ai` to its own Pages Function.

### Requirement 7: Public demo safety

#### Acceptance Criteria

1. THE App SHALL show a SAMPLE DEMO banner and `<meta name="robots" content="noindex, nofollow">`, and `_headers` SHALL set `X-Robots-Tag: noindex, nofollow`.
2. WHILE Sample_Mode is on, THE App SHALL replace each file input with a sample picker, block drag-drop and paste, and show "Do not upload real documents".
3. THE App SHALL provide "Use all sample proof", which loads `sample-paystub-1.png` and `sample-paystub-2.png`, sets the month to 2026-11, and sums 44 h + 38 h = 82 h.
4. THE bundled samples SHALL be served from `/samples`.

### Requirement 8: Build and reuse

#### Acceptance Criteria

1. THE repo SHALL provide `npm run build:snap` producing `apps/snap-abawd/dist` including `/samples`.
2. THE App SHALL live in `apps/snap-abawd/`, separate from `apps/medicaid-work/`, with exactly one Pages Function `functions/ai.ts` using `env.AI` through the AIProvider adapter and no keys in source.
3. THE App SHALL reuse the engine extractor, routes and reminders, extended in a backward-compatible way for Medicaid.
4. THE SNAP_Rule_Pack SHALL have a co-located unit test and a fast-check property test for every clause, and property tests for the whole pack and the Tracker.
5. THE initial JS bundle SHALL be under 100 kB gzipped.
