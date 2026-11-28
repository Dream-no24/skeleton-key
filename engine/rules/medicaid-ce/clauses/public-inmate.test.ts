import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./public-inmate.js";

describe("public-inmate clause", () => {
  it("EXEMPT when isInmateOfPublicInstitution is true", () => {
    expect(check({ isInmateOfPublicInstitution: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isInmateOfPublicInstitution is false", () => {
    expect(check({ isInmateOfPublicInstitution: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isInmateOfPublicInstitution is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isInmateOfPublicInstitution: fc.option(fc.boolean(), { nil: undefined }),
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
