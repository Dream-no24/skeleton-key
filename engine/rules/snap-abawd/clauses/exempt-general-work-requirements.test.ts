import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./exempt-general-work-requirements.js";

describe("exempt-general-work-requirements clause", () => {
  it("EXEMPT when isExemptFromSNAPWorkRequirement is true", () => {
    expect(check({ isExemptFromSNAPWorkRequirement: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isExemptFromSNAPWorkRequirement is false", () => {
    expect(check({ isExemptFromSNAPWorkRequirement: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isExemptFromSNAPWorkRequirement is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isExemptFromSNAPWorkRequirement: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
