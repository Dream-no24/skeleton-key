import type { Facts, ClauseResult } from "../../../types.js";
import { SOURCE, MIN_AGE, MAX_AGE } from "../source.js";

export { SOURCE };

/** The time limit applies only to ages 18 through 64 */
export function check(facts: Facts): ClauseResult {
  const age = facts.ageYears;
  if (age === undefined || Number.isNaN(age)) {
    return {
      status: "NEEDS_MORE",
      reason: "Age not provided. We need your age to check this rule.",
      source: SOURCE,
    };
  }
  if (age < MIN_AGE || age > MAX_AGE) {
    return {
      status: "EXEMPT",
      reason: "The time limit is for ages 18 to 64. You are outside that range, so it does not apply to you.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason: "You are between 18 and 64. The time limit can apply to you.",
    source: SOURCE,
  };
}
