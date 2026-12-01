import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) (state option) — extended travel for medical care on request — state option */
export const SOURCE = "SSA §1902(xx)(3) (state option); CMS CIB 2025-12-08 pp.6-7";

export function check(facts: Facts): ClauseResult {
  if (
    facts.isOnExtendedMedicalTravel === undefined &&
    facts.hardshipExemptionRequested === undefined
  ) {
    return {
      status: "NEEDS_MORE",
      reason: "Extended medical travel and hardship exemption request status not provided.",
      source: SOURCE,
    };
  }
  if (
    facts.isOnExtendedMedicalTravel === true &&
    facts.hardshipExemptionRequested === true
  ) {
    return {
      status: "EXEMPT",
      reason:
        "You are on extended travel for medical care and have requested a hardship exemption. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason:
      "You do not meet both conditions (extended medical travel AND exemption request) for this hardship. This exemption does not apply.",
    source: SOURCE,
  };
}
