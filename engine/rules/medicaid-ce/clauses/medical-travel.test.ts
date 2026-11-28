import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./medical-travel.js";

describe("medical-travel clause", () => {
  it("EXEMPT when both isOnExtendedMedicalTravel and hardshipExemptionRequested are true", () => {
    expect(
      check({ isOnExtendedMedicalTravel: true, hardshipExemptionRequested: true }).status
    ).toBe("EXEMPT");
  });

  it("NEEDS_MORE when only isOnExtendedMedicalTravel is true (request not made)", () => {
    expect(check({ isOnExtendedMedicalTravel: true, hardshipExemptionRequested: false }).status).toBe(
      "NEEDS_MORE"
    );
  });

  it("NEEDS_MORE when only hardshipExemptionRequested is true", () => {
    expect(check({ isOnExtendedMedicalTravel: false, hardshipExemptionRequested: true }).status).toBe(
      "NEEDS_MORE"
    );
  });

  it("NEEDS_MORE when both flags are absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isOnExtendedMedicalTravel: fc.option(fc.boolean(), { nil: undefined }),
          hardshipExemptionRequested: fc.option(fc.boolean(), { nil: undefined }),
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
