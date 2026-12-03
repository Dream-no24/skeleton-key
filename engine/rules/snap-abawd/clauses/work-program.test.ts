import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { check, SOURCE } from "./work-program.js";

describe("work-program clause", () => {
  it("MEETS at 80 hours and above", () => {
    expect(check({ workProgramHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(check({ workProgramHoursThisMonth: 200 }).status).toBe("MEETS");
  });

  it("NEEDS_MORE below 80 hours", () => {
    expect(check({ workProgramHoursThisMonth: 79.5 }).status).toBe("NEEDS_MORE");
    expect(check({ workProgramHoursThisMonth: 0 }).status).toBe("NEEDS_MORE");
  });

  it("NEEDS_MORE when hours are absent", () => {
    expect(check({}).status).toBe("NEEDS_MORE");
  });

  it("MEETS exactly when hours >= 80, and always cites SOURCE (property)", () => {
    fc.assert(
      fc.property(fc.double({ min: 0, max: 744, noNaN: true }), (h) => {
        const r = check({ workProgramHoursThisMonth: h });
        expect(r.status).toBe(h >= 80 ? "MEETS" : "NEEDS_MORE");
        expect(r.source).toBe(SOURCE);
      })
    );
  });
});
