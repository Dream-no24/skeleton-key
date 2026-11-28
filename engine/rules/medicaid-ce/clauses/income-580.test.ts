import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./income-580.js";

describe("income-580 clause", () => {
  it("MEETS when monthlyIncome >= 580", () => {
    expect(check({ monthlyIncome: 580 }).status).toBe("MEETS");
    expect(check({ monthlyIncome: 1000 }).status).toBe("MEETS");
  });

  it("reason mentions the $580 threshold and minimum wage calculation", () => {
    const result = check({ monthlyIncome: 600 });
    expect(result.reason).toContain("$580");
    expect(result.reason).toContain("$7.25");
  });

  it("NEEDS_MORE when monthlyIncome < 580", () => {
    expect(check({ monthlyIncome: 579 }).status).toBe("NEEDS_MORE");
    expect(check({ monthlyIncome: 0 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE reason also mentions the threshold", () => {
    const result = check({ monthlyIncome: 100 });
    expect(result.reason).toContain("$580");
  });

  it("NEEDS_MORE when monthlyIncome absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          monthlyIncome: fc.option(fc.integer({ min: 0, max: 10000 }), { nil: undefined }),
        }),
        (facts) => {
          const result = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(result.status);
          expect(result.source).toBe(SOURCE);
        }
      )
    );
  });
});
