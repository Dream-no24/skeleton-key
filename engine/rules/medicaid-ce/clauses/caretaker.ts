import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(9)(A)(ii), exclusion 3 of 9 — caretaker of a child age 13 or under, or of a disabled individual */
export const SOURCE = "SSA §1902(xx)(9)(A)(ii), exclusion 3 of 9 in CMS CIB 2025-12-08 pp.5-6";

export function check(facts: Facts): ClauseResult {
  const childCaretaker =
    facts.isCaretakerOfChildUnder14 === true ||
    (facts.dependentChildAge !== undefined && facts.dependentChildAge <= 13);
  const disabledCaretaker = facts.isCaretakerOfDisabledIndividual === true;

  if (
    facts.isCaretakerOfChildUnder14 === undefined &&
    facts.dependentChildAge === undefined &&
    facts.isCaretakerOfDisabledIndividual === undefined
  ) {
    return {
      status: "NEEDS_MORE",
      reason: "Caretaker status not provided.",
      source: SOURCE,
    };
  }
  if (childCaretaker || disabledCaretaker) {
    return {
      status: "EXEMPT",
      reason:
        "You care for a child age 13 or under, or for a disabled person. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not a caretaker under this rule. This exclusion does not apply.",
    source: SOURCE,
  };
}
