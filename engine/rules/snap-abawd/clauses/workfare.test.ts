import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./workfare.js";

describe("workfare clause", () => {
  it("MEETS when isInWorkfare is true", () => {
    expect(check({ isInWorkfare: true }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when isInWorkfare is false", () => {
    expect(check({ isInWorkfare: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isInWorkfare is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isInWorkfare: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
