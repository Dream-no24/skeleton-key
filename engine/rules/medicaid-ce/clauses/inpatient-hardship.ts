import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) (state option) — inpatient, nursing facility, ICF, or psychiatric facility care
 *  on request — state option */
export const SOURCE = "SSA §1902(xx)(3) (state option); CMS CIB 2025-12-08 pp.6-7";

export function check(facts: Facts): ClauseResult {
  if (
    facts.isInInpatientOrNursingCare === undefined &&
    facts.hardshipExemptionRequested === undefined
  ) {
    return {
      status: "NEEDS_MORE",
      reason: "Inpatient care and hardship exemption request status not provided.",
      source: SOURCE,
    };
  }
  if (
    facts.isInInpatientOrNursingCare === true &&
    facts.hardshipExemptionRequested === true
  ) {
    return {
      status: "EXEMPT",
      reason:
        "You are in inpatient or nursing care and have requested a hardship exemption. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason:
      "You do not meet both conditions (inpatient care AND exemption request) for this hardship. This exemption does not apply.",
    source: SOURCE,
  };
}
