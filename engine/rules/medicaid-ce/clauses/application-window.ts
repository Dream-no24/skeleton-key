import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(1)(A) — at application, verification is 1 month before, but a state may
 *  require up to 3 consecutive months at most.
 *
 *  Note: EXEMPT is structurally impossible for this clause. It evaluates the lawfulness of
 *  the state's verification window; it can never exempt a person from community engagement. */
export const SOURCE = "SSA §1902(xx)(1)(A); CMS CIB 2025-12-08 p.7";

export function check(facts: Facts): ClauseResult {
  if (facts.verificationType === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Verification type (application or renewal) not provided.",
      source: SOURCE,
    };
  }
  if (facts.verificationType !== "application") {
    return {
      status: "MEETS",
      reason:
        "This is a renewal. The 3-month application cap does not apply at renewal.",
      source: SOURCE,
    };
  }
  if (facts.consecutiveVerificationMonthsRequired === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "The number of required verification months is not provided.",
      source: SOURCE,
    };
  }
  if (facts.consecutiveVerificationMonthsRequired > 3) {
    return {
      status: "NEEDS_MORE",
      reason:
        "Your state asked for more than 3 consecutive months at application. The law caps this at 3 months. This looks like a state error.",
      source: SOURCE,
    };
  }
  return {
    status: "MEETS",
    reason:
      "Your state's application verification window is 3 consecutive months or fewer. This is within the legal cap.",
    source: SOURCE,
  };
}
