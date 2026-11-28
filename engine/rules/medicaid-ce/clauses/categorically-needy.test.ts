import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./categorically-needy.js";

describe("categorically-needy clause", () => {
  it("EXEMPT when isMandatoryCategoricallyNeedy is true", () => {
    expect(check({ isMandatoryCategoricallyNeedy: true }).status).toBe("EXEMPT");
  });

  it("NEEDS_MORE when isMandatoryCategoricallyNeedy is false", () => {
    expect(check({ isMandatoryCategoricallyNeedy: false }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when isMandatoryCategoricallyNeedy is absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("always returns a valid status and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(
        fc.record({
          isMandatoryCategoricallyNeedy: fc.option(fc.boolean(), { nil: undefined }),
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
