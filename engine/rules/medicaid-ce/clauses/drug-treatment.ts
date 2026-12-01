import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 7 of 9 — participant in a drug/alcohol treatment and rehabilitation program */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 7 of 9 in CMS CIB 2025-12-08 pp.5-6";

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
