import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(2)(A) — work ≥ 80 hours in the month */
export const SOURCE = "SSA §1902(xx)(2)(A); CMS CIB 2025-12-08 p.4";

export function check(facts: Facts): ClauseResult {
  if (facts.workHoursThisMonth === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Work hours not provided.",
      source: SOURCE,
    };
  }
  if (facts.workHoursThisMonth >= 80) {
    return {
      status: "MEETS",
      reason: "Worked 80 or more hours this month.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "Fewer than 80 work hours reported.",
    source: SOURCE,
  };
}
