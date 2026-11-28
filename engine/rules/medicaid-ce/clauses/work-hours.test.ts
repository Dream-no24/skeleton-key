import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./work-hours.js";

describe("work-hours clause", () => {
  it("MEETS when hours >= 80", () => {
    expect(check({ workHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ workHoursThisMonth: 120 }).status).toBe("MEETS");
    expect(check({ workHoursThisMonth: 744 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when hours < 80", () => {
    expect(check({ workHoursThisMonth: 0 }).status).toBe("NEEDS_MORE");
    expect(check({ workHoursThisMonth: 40 }).status).toBe("NEEDS_MORE");
    expect(check({ workHoursThisMonth: 79 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when hours absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("result always cites SOURCE", () => {
    expect(check({ workHoursThisMonth: 80 }).source).toBe(SOURCE);
    expect(check({ workHoursThisMonth: 10 }).source).toBe(SOURCE);
    expect(check({}).source).toBe(SOURCE);
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          workHoursThisMonth: fc.option(fc.integer({ min: 0, max: 744 }), {
            nil: undefined,
          }),
        }).map((r): import("../../../types.js").Facts => ({
          ...(r.workHoursThisMonth !== undefined
            ? { workHoursThisMonth: r.workHoursThisMonth }
            : {}),
        })),
        (facts) => {
          const result = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(result.status);
          expect(result.source).toBe(SOURCE);
          expect(result.reason.length).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });
});
