import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(2)(A)(iii) — work program participation ≥ 80 hours in the month */
export const SOURCE = "SSA §1902(xx)(2)(A)(iii)";

export function check(facts: Facts): ClauseResult {
  if (facts.workProgramHoursThisMonth === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Work program hours not provided.",
      source: SOURCE,
    };
  }
  if (facts.workProgramHoursThisMonth >= 80) {
    return {
      status: "MEETS",
      reason: "You did 80 or more hours in a work program this month.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "Fewer than 80 work program hours reported.",
    source: SOURCE,
  };
}
