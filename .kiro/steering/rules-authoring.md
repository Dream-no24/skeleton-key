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

/** SSA §1902(xx)(2)(A)(i) — work ≥ 80 hours in the month */
export const SOURCE = "SSA §1902(xx)(2)(A)(i)";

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

- `SOURCE` must be the **primary legal citation**: statute + section + subsection.
- For CMS/USDA implementing guidance, add the guidance as a secondary comment, not as `SOURCE`.
- Do not paraphrase the citation. Copy it exactly from `docs/rules-source.md` or the source document.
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

- [ ] `SOURCE` matches the exact citation in `docs/rules-source.md`
- [ ] Function is pure — no imports with side effects, no `Date.now()`, no `Math.random()`
- [ ] All three status values are reachable (or document why a status is structurally impossible)
- [ ] Co-located `.test.ts` has unit tests for every branch and at least one property test
- [ ] `evaluate()` in `index.ts` is updated to call the new clause
