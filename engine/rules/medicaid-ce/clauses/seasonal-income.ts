import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(2)(G) — seasonal worker whose 6-month average monthly income
 *  is at or above the federal minimum wage × 80 hours ($580) */
export const SOURCE = "SSA §1902(xx)(2)(G); CMS CIB 2025-12-08 p.5";

export function check(facts: Facts): ClauseResult {
  if (facts.isSeasonalWorker === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Seasonal worker status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isSeasonalWorker !== true) {
    return {
      status: "NEEDS_MORE",
      reason: "You are not a seasonal worker. This option does not apply.",
      source: SOURCE,
    };
  }
  if (facts.sixMonthAverageMonthlyIncome === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Your 6-month average monthly income is not provided.",
      source: SOURCE,
    };
  }
  if (facts.sixMonthAverageMonthlyIncome >= 580) {
    return {
      status: "MEETS",
      reason:
        "As a seasonal worker, your 6-month average monthly income meets the $580 threshold.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason:
      "As a seasonal worker, your 6-month average monthly income is below $580.",
    source: SOURCE,
  };
}
