import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 6 of 9 — compliant with TANF work requirements, or SNAP household member
 *  who is not exempt from the SNAP work requirement */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 6 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  // Path 1: TANF compliance.
  if (facts.isCompliantWithTANFWorkRequirements === true) {
    return {
      status: "EXEMPT",
      reason: "You meet TANF work requirements. This rule does not apply to you.",
      source: SOURCE,
    };
  }

  // Path 2: SNAP household member not exempt from the SNAP work requirement.
  if (
    facts.isMemberOfSNAPHousehold === true &&
    facts.isExemptFromSNAPWorkRequirement === false
  ) {
    return {
      status: "EXEMPT",
      reason:
        "You are in a SNAP household and meet SNAP work requirements. This rule does not apply to you.",
      source: SOURCE,
    };
  }

  if (
    facts.isCompliantWithTANFWorkRequirements === undefined &&
    facts.isMemberOfSNAPHousehold === undefined
  ) {
    return {
      status: "NEEDS_MORE",
      reason: "TANF or SNAP status not provided.",
      source: SOURCE,
    };
  }

  if (facts.isMemberOfSNAPHousehold === true && facts.isExemptFromSNAPWorkRequirement === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Your SNAP work requirement status is not provided.",
      source: SOURCE,
    };
  }

  return {
    status: "NEEDS_MORE",
    reason: "You do not meet TANF or SNAP work requirements. This exclusion does not apply.",
    source: SOURCE,
  };
}
