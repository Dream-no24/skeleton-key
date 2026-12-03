import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./unfit-for-work.js";

describe("unfit-for-work clause", () => {
  it("EXEMPT when isUnfitForWork is true", () => {
    expect(check({ isUnfitForWork: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isUnfitForWork is false", () => {
    expect(check({ isUnfitForWork: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isUnfitForWork is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isUnfitForWork: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
