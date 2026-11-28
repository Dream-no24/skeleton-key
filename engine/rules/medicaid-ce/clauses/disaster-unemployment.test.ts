import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./disaster-unemployment.js";

describe("disaster-unemployment clause", () => {
  it("EXEMPT when countyHasDisasterDeclarationOrHighUnemployment is true", () => {
    expect(check({ countyHasDisasterDeclarationOrHighUnemployment: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when countyHasDisasterDeclarationOrHighUnemployment is false", () => {
    expect(check({ countyHasDisasterDeclarationOrHighUnemployment: false }).status).toBe(
      "NEEDS_MORE"
    );
  });

  it("NEEDS_MORE when countyHasDisasterDeclarationOrHighUnemployment is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          countyHasDisasterDeclarationOrHighUnemployment: fc.option(fc.boolean(), {
            nil: undefined,
          }),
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
