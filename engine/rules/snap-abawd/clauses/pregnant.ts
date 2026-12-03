import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Exception: pregnant */
export function check(facts: Facts): ClauseResult {
  if (facts.isPregnant === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are pregnant.", source: SOURCE };
  }
  if (facts.isPregnant) {
    return { status: "EXEMPT", reason: "You are pregnant. The time limit does not apply to you.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You are not pregnant. This exception does not apply.", source: SOURCE };
}
