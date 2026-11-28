import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./application-window.js";

describe("application-window clause", () => {
  it("NEEDS_MORE when application and consecutiveVerificationMonthsRequired > 3", () => {
    const result = check({
      verificationType: "application",
      consecutiveVerificationMonthsRequired: 4,
    });
    expect(result.status).toBe("NEEDS_MORE");
    expect(result.reason).toContain("3");
  });

  it("MEETS when application and consecutiveVerificationMonthsRequired <= 3", () => {
    expect(
      check({ verificationType: "application", consecutiveVerificationMonthsRequired: 1 }).status
    ).toBe("MEETS");
    expect(
      check({ verificationType: "application", consecutiveVerificationMonthsRequired: 3 }).status
    ).toBe("MEETS");
  });

  it("MEETS at renewal (the application cap does not apply)", () => {
    expect(check({ verificationType: "renewal" }).status).toBe("MEETS");
  });

  it("NEEDS_MORE when verificationType absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when application but months required absent", () => {
    expect(check({ verificationType: "application" }).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          verificationType: fc.option(fc.constantFrom("application" as const, "renewal" as const), {
            nil: undefined,
          }),
          consecutiveVerificationMonthsRequired: fc.option(
            fc.integer({ min: 1, max: 12 }),
            { nil: undefined }
          ),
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
