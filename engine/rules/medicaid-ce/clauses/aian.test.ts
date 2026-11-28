import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./aian.js";

describe("aian clause", () => {
  it("EXEMPT when isAmericanIndianOrAlaskaNative is true", () => {
    expect(check({ isAmericanIndianOrAlaskaNative: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isAmericanIndianOrAlaskaNative is false", () => {
    expect(check({ isAmericanIndianOrAlaskaNative: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isAmericanIndianOrAlaskaNative is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isAmericanIndianOrAlaskaNative: fc.option(fc.boolean(), { nil: undefined }),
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
