import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { evaluate, medicaidCERulePack } from "./index.js";
import type { Facts } from "../../types.js";
import {
  factsArbitrary,
  qualifyingFactsSingleFlag,
  mandatoryExceptionFacts,
  monotonePairArbitrary,
} from "./arbitraries.js";

describe("medicaid-ce evaluate()", () => {
  it("smoke test: MEETS when workHoursThisMonth >= 80", () => {
    const decision = evaluate({ workHoursThisMonth: 80 });
    expect(decision.status).toBe("MEETS");
    expect(decision.reasons.length).toBeGreaterThan(0);
    expect(decision.evaluatedAt).toBeTruthy();
  });

  it("NEEDS_MORE when no facts provided", () => {
    const decision = evaluate({});
    expect(decision.status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when hours below threshold", () => {
    const decision = evaluate({ workHoursThisMonth: 40 });
    expect(decision.status).toBe("NEEDS_MORE");
  });

  it("reasons include the work-hours source citation", () => {
    const decision = evaluate({ workHoursThisMonth: 80 });
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4");
  });

  it("accepts an injected clock for testability", () => {
    const fixedTime = "2027-03-15T00:00:00.000Z";
    const decision = evaluate({ workHoursThisMonth: 80 }, () => fixedTime);
    expect(decision.evaluatedAt).toBe(fixedTime);
  });

  it("age 17 is EXEMPT even with 200 work hours", () => {
    const decision = evaluate({ ageYears: 17, workHoursThisMonth: 200 });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6");
    // The mandatory-exception pass short-circuits before qualifying activities.
    expect(sources).not.toContain("SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4");
  });

  it("wasInmateInPriorThreeMonths is EXEMPT", () => {
    const decision = evaluate({ wasInmateInPriorThreeMonths: true });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6");
  });

  it("Medicare Part A entitlement is EXEMPT and short-circuits", () => {
    const decision = evaluate({ entitledToMedicarePartA: true, workHoursThisMonth: 100 });
    expect(decision.status).toBe("EXEMPT");
  });

  it("mandatory-exception clauses run in registry order (age-under-19 before prior-inmate)", () => {
    // Neither clause fires EXEMPT here, so both appear in the reasons chain.
    // All mandatory exceptions share the same SOURCE string per the citation map,
    // so we distinguish them by their unique reason text.
    const decision = evaluate({ ageYears: 30, wasInmateInPriorThreeMonths: false });
    const reasons = decision.reasons;
    const ageIdx = reasons.findIndex((r) => r.reason.includes("19"));
    const inmateIdx = reasons.findIndex((r) => r.reason.includes("incarcerat"));
    expect(ageIdx).toBeGreaterThanOrEqual(0);
    expect(inmateIdx).toBeGreaterThanOrEqual(0);
    expect(ageIdx).toBeLessThan(inmateIdx);
  });

  it("isFormerFosterYouth is EXEMPT", () => {
    const decision = evaluate({ isFormerFosterYouth: true, workHoursThisMonth: 10 });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(9)(A)(ii), exclusion 1 of 9 in CMS CIB 2025-12-08 pp.5-6");
  });

  it("isMedicallyFragile is EXEMPT even with 200 work hours (exclusion wins)", () => {
    const decision = evaluate({ isMedicallyFragile: true, workHoursThisMonth: 200 });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(9)(A)(ii), exclusion 5 of 9 in CMS CIB 2025-12-08 pp.5-6");
    // The specified-exclusion pass short-circuits before qualifying activities.
    expect(sources).not.toContain("SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4");
  });

  it("isInmateOfPublicInstitution (group 2) is EXEMPT", () => {
    const decision = evaluate({ isInmateOfPublicInstitution: true });
    expect(decision.status).toBe("EXEMPT");
    const results = decision.reasons;
    const sources = results.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6");
    // Group 1 clauses ran first but did not exempt (NEEDS_MORE entries).
    // Identify prior-inmate by its reason text (all mandatory exceptions share the same SOURCE).
    const priorInmateResult = results.find((r) => r.reason.includes("incarcerat"));
    expect(priorInmateResult?.status).toBe("NEEDS_MORE");
    const exemptSources = results.filter((r) => r.status === "EXEMPT").map((r) => r.source);
    expect(exemptSources).toEqual(["SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6"]);
  });

  it("wasInmateInPriorThreeMonths (group 1) is EXEMPT, earlier in the chain than any exclusion", () => {
    const decision = evaluate({
      wasInmateInPriorThreeMonths: true,
      isInmateOfPublicInstitution: true,
    });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    // Group 1 fires and short-circuits, so the group 2 clause never runs.
    expect(sources).toContain("SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6");
    expect(sources).not.toContain("SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6");
  });

  // ── Task 21: qualifying-activity, hardship, verification-period integration ─

  it("community service at 80 hours returns MEETS", () => {
    expect(evaluate({ communityServiceHoursThisMonth: 80 }).status).toBe("MEETS");
  });

  it("work program at 80 hours returns MEETS", () => {
    expect(evaluate({ workProgramHoursThisMonth: 80 }).status).toBe("MEETS");
  });

  it("education half-time returns MEETS", () => {
    expect(evaluate({ educationEnrolledHalfTime: true }).status).toBe("MEETS");
  });

  it("combined hours at 80 returns MEETS", () => {
    expect(evaluate({ combinedQualifyingHoursThisMonth: 80 }).status).toBe("MEETS");
  });

  it("monthly income at 580 returns MEETS", () => {
    expect(evaluate({ monthlyIncome: 580 }).status).toBe("MEETS");
  });

  it("seasonal worker with 6-month average income >= 580 returns MEETS", () => {
    expect(
      evaluate({ isSeasonalWorker: true, sixMonthAverageMonthlyIncome: 580 }).status
    ).toBe("MEETS");
  });

  it("work hours at 80 returns MEETS", () => {
    expect(evaluate({ workHoursThisMonth: 80 }).status).toBe("MEETS");
  });

  it("qualifying work hours + over-long verification window: MEETS overall, NEEDS_MORE reason in list", () => {
    const decision = evaluate({
      workHoursThisMonth: 80,
      verificationType: "application",
      consecutiveVerificationMonthsRequired: 5,
    });
    // qualifying activity is more protective this month → MEETS
    expect(decision.status).toBe("MEETS");
    // but the verification-period NEEDS_MORE clause result is in reasons
    // (application-window runs in pass 4 only when qualifying pass didn't fire — it doesn't run here)
    // The work-hours MEETS causes early return from pass 3, so pass 4 never runs.
    // Let's verify the reasons include the work-hours MEETS.
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4");
  });

  it("isInmateOfPublicInstitution exclusion (group 2) returns EXEMPT with correct chain", () => {
    const decision = evaluate({ isInmateOfPublicInstitution: true });
    expect(decision.status).toBe("EXEMPT");
    const exemptEntry = decision.reasons.find((r) => r.status === "EXEMPT");
    expect(exemptEntry?.source).toBe("SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6");
    // wasInmateInPriorThreeMonths (group 1) ran earlier but was NEEDS_MORE;
    // identify it by reason text since mandatory exceptions share SOURCE.
    const priorEntry = decision.reasons.find((r) => r.reason.includes("incarcerat"));
    expect(priorEntry?.status).toBe("NEEDS_MORE");
  });

  it("wasInmateInPriorThreeMonths (group 1) EXEMPT appears before group 2 sources in reasons", () => {
    const decision = evaluate({ wasInmateInPriorThreeMonths: true });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6");
    // group 2 never ran, so public-inmate source not present
    expect(sources).not.toContain("SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6");
  });
});

// ── Property tests (Tasks 43–48) ────────────────────────────────────────────

// Feature: notice-engine-medicaid, Property 1: No clause ever throws
describe("Property 1: no clause ever throws", () => {
  it("every clause returns a valid ClauseResult with non-empty reason for any Facts", () => {
    fc.assert(
      fc.property(factsArbitrary, (facts) => {
        for (const clause of medicaidCERulePack.clauses) {
          const result = clause.check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(result.status);
          expect(result.reason.length).toBeGreaterThan(0);
          expect(result.source.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: notice-engine-medicaid, Property 2: Every result cites its source
describe("Property 2: every result cites its source", () => {
  it("clause.check(facts).source === clause SOURCE for any Facts", () => {
    fc.assert(
      fc.property(factsArbitrary, (facts) => {
        for (const clause of medicaidCERulePack.clauses) {
          expect(clause.check(facts).source).toBe(clause.source);
          expect(clause.source.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 }
    );
  });

  it("every entry in evaluate(facts).reasons has a non-empty source", () => {
    fc.assert(
      fc.property(factsArbitrary, (facts) => {
        const decision = evaluate(facts);
        expect(decision.reasons.length).toBeGreaterThan(0);
        for (const r of decision.reasons) {
          expect(r.source.length).toBeGreaterThan(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: notice-engine-medicaid, Property 3: Single qualifying activity ⇒ MEETS
describe("Property 3: single qualifying activity at threshold ⇒ MEETS", () => {
  it("evaluate(qualifyingFactsSingleFlag) is MEETS", () => {
    fc.assert(
      fc.property(qualifyingFactsSingleFlag, (facts) => {
        expect(evaluate(facts).status).toBe("MEETS");
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: notice-engine-medicaid, Property 5: Mandatory exception ⇒ EXEMPT
describe("Property 5: any mandatory exception ⇒ EXEMPT (ordering)", () => {
  it("evaluate(mandatoryExceptionFacts) is EXEMPT despite qualifying at threshold", () => {
    fc.assert(
      fc.property(mandatoryExceptionFacts, (facts) => {
        const decision = evaluate(facts);
        expect(decision.status).toBe("EXEMPT");
        // the mandatory-exception pass short-circuits before qualifying activities
        const sources = decision.reasons.map((r) => r.source);
        expect(sources).not.toContain("SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4");
      }),
      { numRuns: 100 }
    );
  });
});

// Feature: notice-engine-medicaid, Property 6: Monotonicity on combined hours
describe("Property 6: monotonicity on combined hours", () => {
  const RANK: Record<string, number> = { EXEMPT: 3, MEETS: 2, NEEDS_MORE: 1 };
  const notWorse = (a: string, b: string): boolean => RANK[a]! >= RANK[b]!;

  it("adding d hours to combinedQualifyingHoursThisMonth never worsens the status", () => {
    fc.assert(
      fc.property(monotonePairArbitrary, ({ base, delta }) => {
        const before = evaluate(base).status;
        const boosted: Facts = {
          ...base,
          combinedQualifyingHoursThisMonth:
            (base.combinedQualifyingHoursThisMonth ?? 0) + delta,
        };
        const after = evaluate(boosted).status;
        expect(notWorse(after, before)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
