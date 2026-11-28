import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./age-under-19.js";

describe("age-under-19 clause", () => {
  it("EXEMPT when age < 19", () => {
    expect(check({ ageYears: 0 }).status).toBe("EXEMPT");
    expect(check({ ageYears: 18 }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when age >= 19", () => {
    expect(check({ ageYears: 19 }).status).toBe("NEEDS_MORE");
    expect(check({ ageYears: 64 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when age absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          ageYears: fc.option(fc.integer({ min: 0, max: 120 }), { nil: undefined }),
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
