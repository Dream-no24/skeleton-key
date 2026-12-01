import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(2)(F) — monthly income at or above the federal minimum wage × 80 hours
 *  (federal minimum wage threshold: $7.25 × 80 hours = $580) */
export const SOURCE = "SSA §1902(xx)(2)(F); CMS CIB 2025-12-08 p.5";

export function check(facts: Facts): ClauseResult {
  if (facts.monthlyIncome === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Monthly income not provided.",
      source: SOURCE,
    };
  }
  if (facts.monthlyIncome >= 580) {
    return {
      status: "MEETS",
      reason:
        "Your monthly income meets the threshold. Federal minimum wage threshold: $7.25 × 80 hours = $580.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason:
      "Your monthly income is below $580. Federal minimum wage threshold: $7.25 × 80 hours = $580.",
    source: SOURCE,
  };
}
