import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./work-program.js";

describe("work-program clause", () => {
  it("MEETS when workProgramHoursThisMonth >= 80", () => {
    expect(check({ workProgramHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ workProgramHoursThisMonth: 160 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when workProgramHoursThisMonth < 80", () => {
    expect(check({ workProgramHoursThisMonth: 0 }).status).toBe("NEEDS_MORE");
    expect(check({ workProgramHoursThisMonth: 79 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when workProgramHoursThisMonth absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          workProgramHoursThisMonth: fc.option(fc.integer({ min: 0, max: 744 }), { nil: undefined }),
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
