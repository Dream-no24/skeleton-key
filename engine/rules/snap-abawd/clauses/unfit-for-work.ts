import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Exception: physically or mentally unfit for work */
export function check(facts: Facts): ClauseResult {
  if (facts.isUnfitForWork === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are fit for work.", source: SOURCE };
  }
  if (facts.isUnfitForWork) {
    return { status: "EXEMPT", reason: "You are physically or mentally unfit for work. The time limit does not apply to you.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You are fit for work. This exception does not apply.", source: SOURCE };
}
