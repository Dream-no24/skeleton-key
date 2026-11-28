import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./prior-inmate.js";

describe("prior-inmate clause", () => {
  it("EXEMPT when wasInmateInPriorThreeMonths is true", () => {
    expect(check({ wasInmateInPriorThreeMonths: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when wasInmateInPriorThreeMonths is false", () => {
    expect(check({ wasInmateInPriorThreeMonths: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when wasInmateInPriorThreeMonths is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          wasInmateInPriorThreeMonths: fc.option(fc.boolean(), { nil: undefined }),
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
