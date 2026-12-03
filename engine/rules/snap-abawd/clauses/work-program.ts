import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE, REQUIRED_HOURS } from "../source.js";

export { SOURCE };

/** Take part in a work program at least 80 hours in the month */
export function check(facts: Facts): ClauseResult {
  const h = facts.workProgramHoursThisMonth;
  if (h === undefined) {
    return { status: "NEEDS_MORE", reason: "Work program hours not provided.", source: SOURCE };
  }
  if (h >= REQUIRED_HOURS) {
    return {
      status: "MEETS",
      reason: "You took part in a work program for 80 or more hours this month. This month counts as working.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You had fewer than 80 work program hours this month.",
    source: SOURCE,
  };
}
