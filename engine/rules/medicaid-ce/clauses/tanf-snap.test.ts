import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./tanf-snap.js";

describe("tanf-snap clause", () => {
  it("EXEMPT path 1: compliant with TANF work requirements", () => {
    expect(check({ isCompliantWithTANFWorkRequirements: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT path 2: SNAP household member, not exempt from SNAP work requirement", () => {
    expect(
      check({ isMemberOfSNAPHousehold: true, isExemptFromSNAPWorkRequirement: false }).status
    ).toBe("EXEMPT");
  });

  it("EXEMPT path 3: both TANF compliance and SNAP membership with SNAP work compliance", () => {
    expect(
      check({
        isCompliantWithTANFWorkRequirements: true,
        isMemberOfSNAPHousehold: true,
        isExemptFromSNAPWorkRequirement: false,
      }).status
    ).toBe("EXEMPT");
  });

  it("NEEDS_MORE when SNAP member is exempt from the SNAP work requirement", () => {
    expect(
      check({ isMemberOfSNAPHousehold: true, isExemptFromSNAPWorkRequirement: true }).status
    ).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when SNAP exemption status is unknown", () => {
    expect(check({ isMemberOfSNAPHousehold: true }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when no TANF/SNAP facts provided", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isCompliantWithTANFWorkRequirements: fc.option(fc.boolean(), { nil: undefined }),
          isMemberOfSNAPHousehold: fc.option(fc.boolean(), { nil: undefined }),
          isExemptFromSNAPWorkRequirement: fc.option(fc.boolean(), { nil: undefined }),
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
