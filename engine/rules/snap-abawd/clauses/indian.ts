import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE } from "../source.js";

export { SOURCE };

/** Exception: Indian, Urban Indian, or California Indian */
export function check(facts: Facts): ClauseResult {
  if (facts.isIndianUrbanIndianOrCaliforniaIndian === undefined) {
    return { status: "NEEDS_MORE", reason: "We do not know if you are in this group.", source: SOURCE };
  }
  if (facts.isIndianUrbanIndianOrCaliforniaIndian) {
    return { status: "EXEMPT", reason: "You are an Indian, Urban Indian, or California Indian. The time limit does not apply to you.", source: SOURCE };
  }
  return { status: "NEEDS_MORE", reason: "You said you are not in this group. This exception does not apply.", source: SOURCE };
}
