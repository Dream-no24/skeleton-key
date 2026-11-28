import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./drug-treatment.js";

describe("drug-treatment clause", () => {
  it("EXEMPT when isInDrugAlcoholTreatment is true", () => {
    expect(check({ isInDrugAlcoholTreatment: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isInDrugAlcoholTreatment is false", () => {
    expect(check({ isInDrugAlcoholTreatment: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isInDrugAlcoholTreatment is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isInDrugAlcoholTreatment: fc.option(fc.boolean(), { nil: undefined }),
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
