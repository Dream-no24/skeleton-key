import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 9 of 9 — pregnant or entitled to postpartum coverage */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 9 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  if (facts.isPregnant === undefined && facts.isInPostpartumPeriod === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Pregnancy or postpartum status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isPregnant === true || facts.isInPostpartumPeriod === true) {
    return {
      status: "EXEMPT",
      reason: "You are pregnant or in a postpartum period. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not pregnant or postpartum. This exclusion does not apply.",
    source: SOURCE,
  };
}
