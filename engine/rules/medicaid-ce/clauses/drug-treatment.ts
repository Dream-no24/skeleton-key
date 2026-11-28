import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(3)(G) — participant in a drug/alcohol treatment and rehabilitation program */
export const SOURCE = "SSA §1902(xx)(3)(G)";

export function check(facts: Facts): ClauseResult {
  if (facts.isInDrugAlcoholTreatment === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Drug or alcohol treatment status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isInDrugAlcoholTreatment === true) {
    return {
      status: "EXEMPT",
      reason: "You are in a drug or alcohol treatment program. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not in a treatment program. This exclusion does not apply.",
    source: SOURCE,
  };
}
