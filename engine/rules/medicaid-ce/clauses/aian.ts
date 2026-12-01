import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 2 of 9 — American Indian / Alaska Native is excluded */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 2 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  if (facts.isAmericanIndianOrAlaskaNative === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "American Indian or Alaska Native status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isAmericanIndianOrAlaskaNative === true) {
    return {
      status: "EXEMPT",
      reason: "You are American Indian or Alaska Native. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not American Indian or Alaska Native. This exclusion does not apply.",
    source: SOURCE,
  };
}
