import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./community-service.js";

describe("community-service clause", () => {
  it("MEETS when communityServiceHoursThisMonth >= 80", () => {
    expect(check({ communityServiceHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ communityServiceHoursThisMonth: 120 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when communityServiceHoursThisMonth < 80", () => {
    expect(check({ communityServiceHoursThisMonth: 0 }).status).toBe("NEEDS_MORE");
    expect(check({ communityServiceHoursThisMonth: 79 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when communityServiceHoursThisMonth absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          communityServiceHoursThisMonth: fc.option(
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
