import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(2)(A)(ii) — community service ≥ 80 hours in the month */
export const SOURCE = "SSA §1902(xx)(2)(A)(ii)";

export function check(facts: Facts): ClauseResult {
  if (facts.communityServiceHoursThisMonth === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Community service hours not provided.",
      source: SOURCE,
    };
  }
  if (facts.communityServiceHoursThisMonth >= 80) {
    return {
      status: "MEETS",
      reason: "You did 80 or more hours of community service this month.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "Fewer than 80 community service hours reported.",
    source: SOURCE,
  };
}
