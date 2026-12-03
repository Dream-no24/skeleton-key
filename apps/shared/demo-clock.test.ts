import { describe, expect, it } from "vitest";
import { clockNow, daysUntil, DEMO_TODAY_ISO } from "./demo-clock.js";

describe("demo clock", () => {
  it("samples use the fixed date; real photos use the real clock", () => {
    expect(clockNow(true).toISOString()).toBe(`${DEMO_TODAY_ISO}T00:00:00.000Z`);
    expect(Math.abs(clockNow(false).getTime() - Date.now())).toBeLessThan(1000);
  });
  it("counts 21 days from Dec 3 to Dec 24, 2026", () => {
    expect(daysUntil("2026-12-24", clockNow(true))).toBe(21);
  });
});
