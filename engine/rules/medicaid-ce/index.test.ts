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
});
