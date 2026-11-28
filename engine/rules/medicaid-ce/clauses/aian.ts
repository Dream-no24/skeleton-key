import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(3)(B) — American Indian / Alaska Native is excluded */
export const SOURCE = "SSA §1902(xx)(3)(B)";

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
