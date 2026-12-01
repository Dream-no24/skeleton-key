import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(3) — under age 19 is exempt from community engagement */
export const SOURCE = "SSA §1902(xx)(3); CMS CIB 2025-12-08 p.6";

export function check(facts: Facts): ClauseResult {
  if (facts.ageYears === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Age not provided. We need your age to check this rule.",
      source: SOURCE,
    };
  }
  if (facts.ageYears < 19) {
    return {
      status: "EXEMPT",
      reason: "You are under 19. This rule does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are 19 or older. This exemption does not apply.",
    source: SOURCE,
  };
}
