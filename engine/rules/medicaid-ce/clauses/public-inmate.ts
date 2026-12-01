import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 — inmate of a public institution */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 8 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  if (facts.isInmateOfPublicInstitution === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Public institution inmate status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isInmateOfPublicInstitution === true) {
    return {
      status: "EXEMPT",
      reason: "You are an inmate of a public institution. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not an inmate of a public institution. This exclusion does not apply.",
    source: SOURCE,
  };
}
