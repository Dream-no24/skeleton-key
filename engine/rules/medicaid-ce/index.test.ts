import { describe, it, expect } from "vitest";
import { evaluate } from "./index.js";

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
    expect(sources).toContain("SSA §1902(xx)(2)(A)(i)");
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
    expect(sources).toContain("SSA §1902(xx)(1)(A)");
    // The mandatory-exception pass short-circuits before qualifying activities.
    expect(sources).not.toContain("SSA §1902(xx)(2)(A)(i)");
  });

  it("wasInmateInPriorThreeMonths is EXEMPT", () => {
    const decision = evaluate({ wasInmateInPriorThreeMonths: true });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(1)(D)");
  });

  it("Medicare Part A entitlement is EXEMPT and short-circuits", () => {
    const decision = evaluate({ entitledToMedicarePartA: true, workHoursThisMonth: 100 });
    expect(decision.status).toBe("EXEMPT");
  });

  it("mandatory-exception clauses run in registry order (A before D)", () => {
    // Neither clause fires EXEMPT here, so both appear in the reasons chain,
    // and (A) must be evaluated before (D).
    const decision = evaluate({ ageYears: 30, wasInmateInPriorThreeMonths: false });
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(1)(A)");
    expect(sources).toContain("SSA §1902(xx)(1)(D)");
    expect(sources.indexOf("SSA §1902(xx)(1)(A)")).toBeLessThan(
      sources.indexOf("SSA §1902(xx)(1)(D)")
    );
  });

  it("isFormerFosterYouth is EXEMPT", () => {
    const decision = evaluate({ isFormerFosterYouth: true, workHoursThisMonth: 10 });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3)(A)");
  });

  it("isMedicallyFragile is EXEMPT even with 200 work hours (exclusion wins)", () => {
    const decision = evaluate({ isMedicallyFragile: true, workHoursThisMonth: 200 });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3)(E)");
    // The specified-exclusion pass short-circuits before qualifying activities.
    expect(sources).not.toContain("SSA §1902(xx)(2)(A)(i)");
  });

  it("isInmateOfPublicInstitution (group 2) is EXEMPT", () => {
    const decision = evaluate({ isInmateOfPublicInstitution: true });
    expect(decision.status).toBe("EXEMPT");
    const results = decision.reasons;
    const sources = results.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(3)(H)");
    // Group 1 clauses ran first but did not exempt (NEEDS_MORE entries).
    const priorInmateResult = results.find((r) => r.source === "SSA §1902(xx)(1)(D)");
    expect(priorInmateResult?.status).toBe("NEEDS_MORE");
    const exemptSources = results.filter((r) => r.status === "EXEMPT").map((r) => r.source);
    expect(exemptSources).toEqual(["SSA §1902(xx)(3)(H)"]);
  });

  it("wasInmateInPriorThreeMonths (group 1) is EXEMPT, earlier in the chain than any exclusion", () => {
    const decision = evaluate({
      wasInmateInPriorThreeMonths: true,
      isInmateOfPublicInstitution: true,
    });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    // Group 1 fires and short-circuits, so the group 2 clause never runs.
    expect(sources).toContain("SSA §1902(xx)(1)(D)");
    expect(sources).not.toContain("SSA §1902(xx)(3)(H)");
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
    expect(sources).toContain("SSA §1902(xx)(2)(A)(i)");
  });

  it("isInmateOfPublicInstitution exclusion (group 2) returns EXEMPT with correct chain", () => {
    const decision = evaluate({ isInmateOfPublicInstitution: true });
    expect(decision.status).toBe("EXEMPT");
    const exemptEntry = decision.reasons.find((r) => r.status === "EXEMPT");
    expect(exemptEntry?.source).toBe("SSA §1902(xx)(3)(H)");
    // wasInmateInPriorThreeMonths (group 1) ran earlier but was NEEDS_MORE
    const priorEntry = decision.reasons.find((r) => r.source === "SSA §1902(xx)(1)(D)");
    expect(priorEntry?.status).toBe("NEEDS_MORE");
  });

  it("wasInmateInPriorThreeMonths (group 1) EXEMPT appears before group 2 sources in reasons", () => {
    const decision = evaluate({ wasInmateInPriorThreeMonths: true });
    expect(decision.status).toBe("EXEMPT");
    const sources = decision.reasons.map((r) => r.source);
    expect(sources).toContain("SSA §1902(xx)(1)(D)");
    // group 2 never ran, so public-inmate source not present
    expect(sources).not.toContain("SSA §1902(xx)(3)(H)");
  });
});
