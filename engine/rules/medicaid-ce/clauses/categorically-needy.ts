import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) — mandatory categorically needy group member is exempt */
export const SOURCE = "SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6";

export function check(facts: Facts): ClauseResult {
  if (facts.isMandatoryCategoricallyNeedy === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Categorically needy status not provided.",
      source: SOURCE,
    };
  }
  if (facts.isMandatoryCategoricallyNeedy === true) {
    return {
      status: "EXEMPT",
      reason: "You are in a mandatory categorically needy group. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are not in a mandatory categorically needy group. This exemption does not apply.",
    source: SOURCE,
  };
}
