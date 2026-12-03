import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { buildWindow, summarize, isMonthKey, entryForDecision } from "./tracker.js";
import type { MonthEntry, MonthKey } from "./tracker.js";

const monthArb = fc
  .tuple(fc.integer({ min: 1990, max: 2090 }), fc.integer({ min: 1, max: 12 }))
  .map(([y, m]) => `${y}-${String(m).padStart(2, "0")}`);
const entryArb = fc.constantFrom<MonthEntry>("countable", "working", "exempt", "none");

describe("tracker", () => {
  it("maps decisions to entries without guessing", () => {
    expect(entryForDecision("MEETS", false)).toBe("working");
    expect(entryForDecision("EXEMPT", false)).toBe("exempt");
    expect(entryForDecision("NEEDS_MORE", true)).toBe("countable");
    expect(entryForDecision("NEEDS_MORE", false)).toBe("none");
  });

  it("builds 36 months ending at the given month", () => {
    const w = buildWindow("2026-11");
    expect(w).toHaveLength(36);
    expect(w[35]).toBe("2026-11");
    expect(w[0]).toBe("2023-12");
  });

  it("returns an empty window for bad input", () => {
    expect(buildWindow("2026-13")).toEqual([]);
    expect(buildWindow("nope")).toEqual([]);
    expect(isMonthKey("2026-11")).toBe(true);
    expect(isMonthKey("2026-1")).toBe(false);
  });

  it("3 countable months leaves 0 remaining and reaches the limit", () => {
    const s = summarize({ "2026-09": "countable", "2026-10": "countable", "2026-11": "countable" }, "2026-11");
    expect(s.remaining).toBe(0);
    expect(s.limitReached).toBe(true);
  });

  it("working months do not use up the limit", () => {
    const s = summarize({ "2026-10": "working", "2026-11": "working", "2026-09": "countable" }, "2026-11");
    expect(s.countable).toBe(1);
    expect(s.working).toBe(2);
    expect(s.remaining).toBe(2);
    expect(s.limitReached).toBe(false);
  });

  it("ignores months older than the window", () => {
    const s = summarize({ "2020-01": "countable", "2026-11": "countable" }, "2026-11");
    expect(s.countable).toBe(1);
  });

  it("window is 36 unique ascending months ending at endMonth (property)", () => {
    fc.assert(
      fc.property(monthArb, (end) => {
        const w = buildWindow(end);
        expect(w).toHaveLength(36);
        expect(new Set(w).size).toBe(36);
        expect(w[35]).toBe(end);
        expect([...w].sort()).toEqual(w);
      })
    );
  });

  it("remaining is 0..3 and countable + remaining >= 3 only at the limit (property)", () => {
    fc.assert(
      fc.property(
        monthArb,
        fc.array(fc.tuple(fc.integer({ min: 0, max: 40 }), entryArb), { maxLength: 60 }),
        (end, picks) => {
          const w = buildWindow(end);
          const entries: Record<MonthKey, MonthEntry> = {};
          for (const [i, e] of picks) {
            const key = w[i];
            if (key) entries[key] = e;
          }
          const s = summarize(entries, end);
          expect(s.remaining).toBeGreaterThanOrEqual(0);
          expect(s.remaining).toBeLessThanOrEqual(3);
          expect(s.remaining).toBe(Math.max(0, 3 - s.countable));
          expect(s.limitReached).toBe(s.countable >= 3);
          expect(s.countable + s.working + s.exempt).toBeLessThanOrEqual(36);
        }
      )
    );
  });
});
