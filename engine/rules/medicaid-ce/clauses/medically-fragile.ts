import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 5 of 9 — medically frail / special medical needs is excluded */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 5 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  if (facts.isMedicallyFragile === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Medical frailty status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isMedicallyFragile === true) {
    return {
      status: "EXEMPT",
      reason: "You are medically frail or have special medical needs. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not medically frail. This exclusion does not apply.",
    source: SOURCE,
  };
}
