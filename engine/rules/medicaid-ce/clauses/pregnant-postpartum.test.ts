import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./pregnant-postpartum.js";

describe("pregnant-postpartum clause", () => {
  it("EXEMPT when isPregnant is true", () => {
    expect(check({ isPregnant: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT when isInPostpartumPeriod is true", () => {
    expect(check({ isInPostpartumPeriod: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT when both pregnancy and postpartum flags are true", () => {
    expect(check({ isPregnant: true, isInPostpartumPeriod: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when both flags are false", () => {
    expect(check({ isPregnant: false, isInPostpartumPeriod: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when both flags are absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isPregnant: fc.option(fc.boolean(), { nil: undefined }),
          isInPostpartumPeriod: fc.option(fc.boolean(), { nil: undefined }),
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
