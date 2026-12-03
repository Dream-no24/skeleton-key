import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./indian.js";

describe("indian clause", () => {
  it("EXEMPT when isIndianUrbanIndianOrCaliforniaIndian is true", () => {
    expect(check({ isIndianUrbanIndianOrCaliforniaIndian: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isIndianUrbanIndianOrCaliforniaIndian is false", () => {
    expect(check({ isIndianUrbanIndianOrCaliforniaIndian: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isIndianUrbanIndianOrCaliforniaIndian is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({ isIndianUrbanIndianOrCaliforniaIndian: fc.option(fc.boolean(), { nil: undefined }) }),
        (facts) => {
          const r = check(facts);
          expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(r.status);
          expect(r.source).toBe(SOURCE);
        }
      )
    );
  });
});
