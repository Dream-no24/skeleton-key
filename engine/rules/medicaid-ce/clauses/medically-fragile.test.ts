import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./medically-fragile.js";

describe("medically-fragile clause", () => {
  it("EXEMPT when isMedicallyFragile is true", () => {
    expect(check({ isMedicallyFragile: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isMedicallyFragile is false", () => {
    expect(check({ isMedicallyFragile: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isMedicallyFragile is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isMedicallyFragile: fc.option(fc.boolean(), { nil: undefined }),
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
