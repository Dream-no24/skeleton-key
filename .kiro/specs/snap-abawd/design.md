# Design Document — snap-abawd

## Overview

A second app on the same engine. The LLM reads (notice, pay stubs). The rule pack decides one month. A pure
tracker counts months across a 36-month window. Source for every rule: the SNAP section of `docs/rules-source.md`.

## Layout

```
engine/rules/snap-abawd/
├── source.ts        # SOURCE string + constants (ages 18-64, 80 h, 3 months, 36-month window)
├── index.ts         # evaluate(facts, now?) + RulePack export
├── tracker.ts       # buildWindow, summarize, entryForDecision (pure)
└── clauses/         # age-range, child-under-14, pregnant, unfit-for-work,
                     # exempt-general-work-requirements, indian, work-hours, work-program, workfare
apps/snap-abawd/
├── public/          # index.html (noindex), _headers, sample-flag.js
├── src/             # main.ts, month-view.ts (pure helpers), sample-mode.ts
└── functions/ai.ts  # the single Pages Function
scripts/build-snap.mjs   # npm run build:snap → apps/snap-abawd/dist (+ /samples)
```

## Rule pack

Clauses reuse the existing groups: `mandatory-exception` (age-range), `specified-exclusion` (five exceptions),
`qualifying-activity` (work-hours, work-program, workfare). `evaluate` runs: age → exceptions (first EXEMPT
wins) → activities (any MEETS wins) → NEEDS_MORE. All clauses share one SOURCE.

New optional `Facts` fields (self-reported, not read from proofs): `isUnfitForWork`,
`isIndianUrbanIndianOrCaliforniaIndian`, `isInWorkfare`. Existing fields reused: `ageYears`,
`workHoursThisMonth`, `workProgramHoursThisMonth`, `isCaretakerOfChildUnder14`, `isPregnant`,
`isExemptFromSNAPWorkRequirement`.

Removed exceptions (veterans, homeless, former foster youth) have no clause. A property test shows
those flags never change the status.

Decision: work and work program hours are not added together, because the source lists each alone.
This is conservative. Open question for the program owner: confirm against the FNS memo.

## Tracker

`MonthEntry = countable | working | exempt | none`. `entryForDecision`: MEETS→working, EXEMPT→exempt,
NEEDS_MORE→countable only if the person gave hours, else none (never guess). `remaining = max(0, 3 − countable)`.
The window is a rolling 36 months ending at the chosen month. The source does not say how a state sets the
period, so the UI says "your state sets the exact period" and does not invent one.

## Engine extensions (backward compatible)

- `buildNoticePrompt(program = "medicaid")`: `"snap"` changes only the program name.
- `generateSnapReminders(deadline | null, monthEnd)` and `toICSFile(reminders, prodId?)`.
- `getSnapRoutes()`: three generic routes, no digits, URLs or emails (checked by a test).

## App

Steps: Notice (skippable) → Proof (camera or samples, typed numbers, month picker) → Months (chip, deciding
reasons with "Show the law", optional exemption checklist, tracker grid) → Send (generic routes, .ics).
Same CSS and card style as `apps/medicaid-work`. Sample_Mode gate copied into the app folder so the two apps
stay independent. `/ai` is a copy of the Medicaid function that selects the SNAP notice prompt.

CSP differs in one way: `style-src 'self' 'unsafe-inline'` (inline styles) and the demo flag is an external
`/sample-flag.js`, so `script-src 'self'` holds.

## Known gaps

- No SNAP-specific sample notice image exists. The notice step offers the Louisiana Medicaid sample, labelled
  "demo only, a Medicaid sample". TODO: add a SNAP sample notice.
- No state SNAP contact data in `docs/rules-source.md`, so routes are generic.

## Testing

Vitest + fast-check. Each clause: unit tests for each status plus a property test. Pack: purity, valid status,
SOURCE on every reason, age bounds, removed-exception invariance. Tracker: window shape, remaining bounds.
App: jsdom flow test (banner, noindex, sample gate, Use all sample proof = 82 h, MEETS, tracker, checklist,
routes, reminders, `/ai` failure). Function: contract test.
