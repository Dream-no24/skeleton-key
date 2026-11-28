import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./renewal-consecutive.js";

describe("renewal-consecutive clause", () => {
  it("NEEDS_MORE when renewal and stateHasDictatedSpecificMonths is true", () => {
    const result = check({
      verificationType: "renewal",
      stateHasDictatedSpecificMonths: true,
    });
    expect(result.status).toBe("NEEDS_MORE");
    expect(result.reason).toContain("may not");
  });

  it("MEETS when renewal and renewalMonthsProvided >= 1 (non-consecutive months OK)", () => {
    const result = check({
      verificationType: "renewal",
      renewalMonthsProvided: 1,
    });
    expect(result.status).toBe("MEETS");
    expect(result.reason).toContain("consecutive");
  });

  it("MEETS when renewal and renewalMonthsProvided is 3 (spread across the period)", () => {
    expect(
      check({ verificationType: "renewal", renewalMonthsProvided: 3 }).status
    ).toBe("MEETS");
  });

  it("NEEDS_MORE when renewal and renewalMonthsProvided is 0", () => {
    expect(
      check({ verificationType: "renewal", renewalMonthsProvided: 0 }).status
    ).toBe("NEEDS_MORE");
  });

  it("MEETS at application (renewal rules do not apply)", () => {
    expect(check({ verificationType: "application" }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when verificationType absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          verificationType: fc.option(fc.constantFrom("application" as const, "renewal" as const), {
            nil: undefined,
          }),
          renewalMonthsProvided: fc.option(fc.integer({ min: 0, max: 6 }), { nil: undefined }),
          stateHasDictatedSpecificMonths: fc.option(fc.boolean(), { nil: undefined }),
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
