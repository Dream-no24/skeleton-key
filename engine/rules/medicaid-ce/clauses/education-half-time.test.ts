import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./education-half-time.js";

describe("education-half-time clause", () => {
  it("MEETS when educationEnrolledHalfTime is true", () => {
    expect(check({ educationEnrolledHalfTime: true }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when educationEnrolledHalfTime is false", () => {
    expect(check({ educationEnrolledHalfTime: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when educationEnrolledHalfTime is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          educationEnrolledHalfTime: fc.option(fc.boolean(), { nil: undefined }),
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
