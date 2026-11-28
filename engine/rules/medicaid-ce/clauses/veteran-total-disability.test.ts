import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./veteran-total-disability.js";

describe("veteran-total-disability clause", () => {
  it("EXEMPT when isVeteranWithTotalDisabilityRating is true", () => {
    expect(check({ isVeteranWithTotalDisabilityRating: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isVeteranWithTotalDisabilityRating is false", () => {
    expect(check({ isVeteranWithTotalDisabilityRating: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isVeteranWithTotalDisabilityRating is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isVeteranWithTotalDisabilityRating: fc.option(fc.boolean(), { nil: undefined }),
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
