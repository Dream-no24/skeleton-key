import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Exception: responsible for a child under 14 */
export function check(facts: Facts): ClauseResult {
  if (facts.isCaretakerOfChildUnder14 === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are responsible for a child under 14.", source: SOURCE };
  }
  if (facts.isCaretakerOfChildUnder14) {
    return { status: "EXEMPT", reason: "You are responsible for a child under 14. The time limit does not apply to you.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You are not responsible for a child under 14. This exception does not apply.", source: SOURCE };
}
