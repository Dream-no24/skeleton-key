import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./medicare.js";

describe("medicare clause", () => {
  it("EXEMPT when entitled to Medicare Part A", () => {
    expect(check({ entitledToMedicarePartA: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT when enrolled in Medicare Part B", () => {
    expect(check({ enrolledInMedicarePartB: true }).status).toBe("EXEMPT");
  });

  it("EXEMPT when both Medicare flags are true", () => {
    expect(
      check({ entitledToMedicarePartA: true, enrolledInMedicarePartB: true }).status
    ).toBe("EXEMPT");
  });

  it("NEEDS_MORE when neither Medicare flag is set", () => {
    expect(
      check({ entitledToMedicarePartA: false, enrolledInMedicarePartB: false }).status
    ).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when Medicare status absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          entitledToMedicarePartA: fc.option(fc.boolean(), { nil: undefined }),
          enrolledInMedicarePartB: fc.option(fc.boolean(), { nil: undefined }),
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
