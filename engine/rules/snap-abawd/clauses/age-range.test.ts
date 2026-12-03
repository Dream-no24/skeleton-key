import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./age-range.js";

describe("age-range clause", () => {
  it("EXEMPT under 18 and over 64", () => {
    expect(check({ ageYears: 17 }).status).toBe("EXEMPT");
    expect(check({ ageYears: 65 }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE at the edges 18 and 64", () => {
    expect(check({ ageYears: 18 }).status).toBe("NEEDS_MORE");
    expect(check({ ageYears: 64 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when age is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("EXEMPT exactly outside 18..64, and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 120 }), (age) => {
        const r = check({ ageYears: age });
        expect(r.status).toBe(age < 18 || age > 64 ? "EXEMPT" : "NEEDS_MORE");
        expect(r.source).toBe(SOURCE);
      })
    );
  });
});
