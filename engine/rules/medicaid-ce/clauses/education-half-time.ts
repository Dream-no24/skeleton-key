import type { Facts, ClauseResult } from "../../types.js";

/** SSA §1902(xx)(2)(A)(iv) — enrolled in an educational program at least half-time */
export const SOURCE = "SSA §1902(xx)(2)(A)(iv)";

export function check(facts: Facts): ClauseResult {
  if (facts.educationEnrolledHalfTime === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "School enrollment status not provided.",
      source: SOURCE,
    };
  }
  if (facts.educationEnrolledHalfTime === true) {
    return {
      status: "MEETS",
      reason: "You are in school at least half-time.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not enrolled at least half-time.",
    source: SOURCE,
  };
}
