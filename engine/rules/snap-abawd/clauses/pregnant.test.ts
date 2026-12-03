import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./pregnant.js";

describe("pregnant clause", () => {
  it("EXEMPT when isPregnant is true", () => {
    expect(check({ isPregnant: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isPregnant is false", () => {
    expect(check({ isPregnant: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isPregnant is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isPregnant: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
