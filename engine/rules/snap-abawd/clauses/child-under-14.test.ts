import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./child-under-14.js";

describe("child-under-14 clause", () => {
  it("EXEMPT when isCaretakerOfChildUnder14 is true", () => {
    expect(check({ isCaretakerOfChildUnder14: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isCaretakerOfChildUnder14 is false", () => {
    expect(check({ isCaretakerOfChildUnder14: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isCaretakerOfChildUnder14 is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isCaretakerOfChildUnder14: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
