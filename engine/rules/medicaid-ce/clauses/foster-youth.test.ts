import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./foster-youth.js";

describe("foster-youth clause", () => {
  it("EXEMPT when isFormerFosterYouth is true", () => {
    expect(check({ isFormerFosterYouth: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isFormerFosterYouth is false", () => {
    expect(check({ isFormerFosterYouth: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isFormerFosterYouth is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isFormerFosterYouth: fc.option(fc.boolean(), { nil: undefined }),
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
