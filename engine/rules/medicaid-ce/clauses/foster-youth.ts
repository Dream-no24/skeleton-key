import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(3)(A) — former foster care youth group member is excluded */
export const SOURCE = "SSA §1902(xx)(3)(A)";

export function check(facts: Facts): ClauseResult {
  if (facts.isFormerFosterYouth === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Former foster youth status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isFormerFosterYouth === true) {
    return {
      status: "EXEMPT",
      reason: "You are a former foster youth. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not a former foster youth. This exclusion does not apply.",
    source: SOURCE,
  };
}
