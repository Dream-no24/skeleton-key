---
inclusion: fileMatch
fileMatchPattern: "engine/rules/**"
---

# Rules authoring

This guide applies whenever you create or edit files under `engine/rules/`.

## What a rule is

A rule encodes one clause of one statute as a **pure function** plus metadata. It takes a `Facts`
object and returns `"MEETS" | "EXEMPT" | "NEEDS_MORE"` with a cited reason. No I/O, no side effects,
no global state.

## File layout for a rule pack

```
engine/rules/<program>/
├── index.ts          # Exports RulePack and evaluate(facts): Decision
├── clauses/
│   ├── <clause-id>.ts     # One file per statute clause
│   └── ...
└── clauses/<clause-id>.test.ts  # Unit + property tests alongside each clause
```

## Encoding a statute clause

Every clause file must export:

1. **`SOURCE`** — exact citation string (statute, section, subsection).
2. **`check(facts: Facts): ClauseResult`** — pure function. Never throws; return
   `{ status: "NEEDS_MORE", reason, source }` for missing data instead of throwing.

```ts
// engine/rules/medicaid-ce/clauses/work-hours.ts

import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(2)(A) — work ≥ 80 hours in the month */
export const SOURCE = "SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4";

export function check(facts: Facts): ClauseResult {
  if (facts.workHoursThisMonth === undefined) {
    return { status: "NEEDS_MORE", reason: "Work hours not provided.", source: SOURCE };
  }
  if (facts.workHoursThisMonth >= 80) {
    return { status: "MEETS", reason: "Worked 80+ hours this month.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "Fewer than 80 work hours reported.", source: SOURCE };
}
```

## Source citation rules

- `SOURCE` must be copied **verbatim** from the **Citation map** table at the bottom of
  `docs/rules-source.md`. Do not invent sub-paragraph letters or paraphrase.
- Choose the row whose "Rule" column matches the clause you are encoding:
  - Qualifying activities A–G use the rows "Qualifying A work ≥80h" through "Qualifying G …".
  - Specified exclusions use "Exclusion n (n = 1..9 …)" with the correct n from the
    numbered list in `docs/rules-source.md` (foster-youth=1, AIAN=2, caretaker=3, veteran=4,
    medically-fragile=5, tanf-snap=6, drug-treatment=7, public-inmate=8, pregnant-postpartum=9).
  - Mandatory exceptions (under-19, Medicare, categorically-needy, prior-inmate) all use
    the "Mandatory exceptions" row.
  - Optional short-term hardships (inpatient, disaster/unemployment, medical travel) all use
    the "Optional short-term hardship" row.
  - Verification-window clauses use "Application look-back" or "Renewal" as appropriate.
- Because some rows share one SOURCE string (e.g., all mandatory exceptions), tests that
  distinguish clauses within the same group must use `reason` text, not `source`.
- For CMS/USDA implementing guidance references already embedded in the SOURCE string, do not
  repeat them in a separate JSDoc comment. Keep the JSDoc description brief.
- Every `ClauseResult` returned to the caller must include `source: SOURCE`.

## Property-based tests with fast-check

Every clause file must have a co-located `.test.ts` that includes:

1. At least one **unit test** per branch (MEETS, EXEMPT, NEEDS_MORE).
2. At least one **property test** that checks the clause never throws and always returns a valid
   status for any generated input.

```ts
// engine/rules/medicaid-ce/clauses/work-hours.test.ts

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./work-hours.js";

describe("work-hours clause", () => {
  it("MEETS when hours >= 80", () => {
    expect(check({ workHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ workHoursThisMonth: 120 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when hours < 80", () => {
    expect(check({ workHoursThisMonth: 40 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when hours absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ workHoursThisMonth: fc.option(fc.integer({ min: 0, max: 744 })) }),
        (facts) => {
          const result = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(result.status);
          expect(result.source).toBe(SOURCE);
        }
      )
    );
  });
});
```

## Checklist before committing a new clause

- [ ] `SOURCE` is copied verbatim from the **Citation map** table in `docs/rules-source.md`
- [ ] Function is pure — no imports with side effects, no `Date.now()`, no `Math.random()`
- [ ] All three status values are reachable (or document why a status is structurally impossible)
- [ ] Co-located `.test.ts` has unit tests for every branch and at least one property test
- [ ] `evaluate()` in `index.ts` is updated to call the new clause
