import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE, REQUIRED_HOURS } from "../source.js";

export { SOURCE };

/** Work at least 80 hours in the month */
export function check(facts: Facts): ClauseResult {
  const h = facts.workHoursThisMonth;
  if (h === undefined) {
    return { status: "NEEDS_MORE", reason: "Work hours not provided.", source: SOURCE };
  }
  if (h >= REQUIRED_HOURS) {
    return {
      status: "MEETS",
      reason: "You worked 80 or more hours this month. This month counts as working.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You worked fewer than 80 hours this month.",
    source: SOURCE,
  };
}
