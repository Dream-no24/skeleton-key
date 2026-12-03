import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Exception: exempt from the general work requirements */
export function check(facts: Facts): ClauseResult {
  if (facts.isExemptFromSNAPWorkRequirement === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are exempt from the general work rules.", source: SOURCE };
  }
  if (facts.isExemptFromSNAPWorkRequirement) {
    return { status: "EXEMPT", reason: "You are exempt from the general SNAP work rules. The time limit does not apply to you.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You are not exempt from the general work rules. This exception does not apply.", source: SOURCE };
}
