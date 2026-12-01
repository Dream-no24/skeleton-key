import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) (state option) — county with a federal disaster declaration or high unemployment rate
 *  (≥ lesser of 8% or 1.5× the national rate) — state option, automatic (no request needed) */
export const SOURCE = "SSA §1902(xx)(3) (state option); CMS CIB 2025-12-08 pp.6-7";

export function check(facts: Facts): ClauseResult {
  if (facts.countyHasDisasterDeclarationOrHighUnemployment === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "County disaster or unemployment status not provided.",
      source: SOURCE,
    };
  }
  if (facts.countyHasDisasterDeclarationOrHighUnemployment === true) {
    return {
      status: "EXEMPT",
      reason:
        "Your county has a federal disaster declaration or high unemployment. This rule does not apply to you this month.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "Your county does not have a qualifying disaster or unemployment status. This hardship exemption does not apply.",
    source: SOURCE,
  };
}
