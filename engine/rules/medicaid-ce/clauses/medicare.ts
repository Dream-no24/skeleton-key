import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) — entitled to or enrolled in Medicare is exempt */
export const SOURCE = "SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6";

export function check(facts: Facts): ClauseResult {
  if (
    facts.entitledToMedicarePartA === undefined &&
    facts.enrolledInMedicarePartB === undefined
  ) {
    return {
      status: "NEEDS_MORE",
      reason: "Medicare status not provided.",
      source: SOURCE,
    };
  }
  if (facts.entitledToMedicarePartA === true || facts.enrolledInMedicarePartB === true) {
    return {
      status: "EXEMPT",
      reason: "You are entitled to or enrolled in Medicare. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not enrolled in Medicare. This exemption does not apply.",
    source: SOURCE,
  };
}
