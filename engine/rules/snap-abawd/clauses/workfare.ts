import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Workfare */
export function check(facts: Facts): ClauseResult {
  if (facts.isInWorkfare === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are in workfare this month.", source: SOURCE };
  }
  if (facts.isInWorkfare) {
    return { status: "MEETS", reason: "You are in a workfare program this month. This month counts as working.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You are not in workfare this month.", source: SOURCE };
}
