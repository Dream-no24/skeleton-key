import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./seasonal-income.js";

describe("seasonal-income clause", () => {
  it("MEETS when isSeasonalWorker and sixMonthAverageMonthlyIncome >= 580", () => {
    expect(
      check({ isSeasonalWorker: true, sixMonthAverageMonthlyIncome: 580 }).status
    ).toBe("MEETS");
    expect(
      check({ isSeasonalWorker: true, sixMonthAverageMonthlyIncome: 1000 }).status
    ).toBe("MEETS");
  });

  it("NEEDS_MORE when isSeasonalWorker and sixMonthAverageMonthlyIncome < 580", () => {
    expect(
      check({ isSeasonalWorker: true, sixMonthAverageMonthlyIncome: 579 }).status
    ).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isSeasonalWorker is true but income absent", () => {
    expect(check({ isSeasonalWorker: true }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isSeasonalWorker is false", () => {
    expect(
      check({ isSeasonalWorker: false, sixMonthAverageMonthlyIncome: 1000 }).status
    ).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isSeasonalWorker is undefined", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isSeasonalWorker: fc.option(fc.boolean(), { nil: undefined }),
          sixMonthAverageMonthlyIncome: fc.option(
            fc.integer({ min: 0, max: 10000 }),
            { nil: undefined }
          ),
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
