import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(2)(E) — any combination of qualifying activities totaling ≥ 80 hours */
export const SOURCE = "SSA §1902(xx)(2)(E); CMS CIB 2025-12-08 p.5";

export function check(facts: Facts): ClauseResult {
  if (facts.combinedQualifyingHoursThisMonth === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Combined qualifying hours not provided.",
      source: SOURCE,
    };
  }
  if (facts.combinedQualifyingHoursThisMonth >= 80) {
    return {
      status: "MEETS",
      reason: "Your combined qualifying hours this month total 80 or more.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "Your combined qualifying hours are fewer than 80 this month.",
    source: SOURCE,
  };
}
