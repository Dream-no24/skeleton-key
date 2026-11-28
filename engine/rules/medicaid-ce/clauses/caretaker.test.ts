import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./caretaker.js";

describe("caretaker clause", () => {
  it("EXEMPT when isCaretakerOfChildUnder14 is true", () => {
    expect(check({ isCaretakerOfChildUnder14: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT when dependentChildAge is 13", () => {
    expect(check({ dependentChildAge: 13 }).status).toBe("EXEMPT");
  });

  it("EXEMPT when dependentChildAge is 0", () => {
    expect(check({ dependentChildAge: 0 }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when dependentChildAge is 14", () => {
    expect(check({ dependentChildAge: 14, isCaretakerOfChildUnder14: false, isCaretakerOfDisabledIndividual: false }).status).toBe("NEEDS_MORE");
  });

  it("EXEMPT when isCaretakerOfDisabledIndividual is true", () => {
    expect(check({ isCaretakerOfDisabledIndividual: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when no caretaker status provided", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when all caretaker flags are false", () => {
    expect(
      check({
        isCaretakerOfChildUnder14: false,
        isCaretakerOfDisabledIndividual: false,
      }).status
    ).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isCaretakerOfChildUnder14: fc.option(fc.boolean(), { nil: undefined }),
          dependentChildAge: fc.option(fc.integer({ min: 0, max: 25 }), { nil: undefined }),
          isCaretakerOfDisabledIndividual: fc.option(fc.boolean(), { nil: undefined }),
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
