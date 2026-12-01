import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 4 of 9 — veteran with a total disability rating is excluded */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 4 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  if (facts.isVeteranWithTotalDisabilityRating === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Veteran disability status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isVeteranWithTotalDisabilityRating === true) {
    return {
      status: "EXEMPT",
      reason: "You are a veteran with a total disability rating. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not a veteran with a total disability rating. This exclusion does not apply.",
    source: SOURCE,
  };
}
