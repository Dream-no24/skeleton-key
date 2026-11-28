import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./combined-hours.js";

describe("combined-hours clause", () => {
  it("MEETS when combinedQualifyingHoursThisMonth >= 80", () => {
    expect(check({ combinedQualifyingHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ combinedQualifyingHoursThisMonth: 200 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when combinedQualifyingHoursThisMonth < 80", () => {
    expect(check({ combinedQualifyingHoursThisMonth: 0 }).status).toBe("NEEDS_MORE");
    expect(check({ combinedQualifyingHoursThisMonth: 79 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when combinedQualifyingHoursThisMonth absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          combinedQualifyingHoursThisMonth: fc.option(
            fc.integer({ min: 0, max: 744 }),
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
