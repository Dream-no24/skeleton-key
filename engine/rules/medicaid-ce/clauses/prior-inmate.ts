import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(1)(D) — was an inmate in the 3 months before the current month */
export const SOURCE = "SSA §1902(xx)(1)(D)";

export function check(facts: Facts): ClauseResult {
  if (facts.wasInmateInPriorThreeMonths === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Prior incarceration status not provided.",
      source: SOURCE,
    };
  }
  if (facts.wasInmateInPriorThreeMonths === true) {
    return {
      status: "EXEMPT",
      reason:
        "You were incarcerated in the 3 months before this month. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "No prior incarceration in the past 3 months. This exemption does not apply.",
    source: SOURCE,
  };
}
