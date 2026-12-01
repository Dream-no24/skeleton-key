import type { Facts, ClauseResult } from "../../../types.js";

/** SSA §1902(xx)(1)(B) and (4) — at renewal, at least 1 month in the period, consecutive or not;
 *  the state may NOT dictate which months. Renewal is every 6 months for most expansion
 *  adults from 2027-01-01.
 *
 *  Note: EXEMPT is structurally impossible for this clause. It evaluates the lawfulness of
 *  the state's renewal verification demand; it can never exempt a person. */
export const SOURCE = "SSA §1902(xx)(1)(B) and (4); CMS CIB 2025-12-08 p.7";

export function check(facts: Facts): ClauseResult {
  if (facts.verificationType === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "Verification type (application or renewal) not provided.",
      source: SOURCE,
    };
  }
  if (facts.verificationType !== "renewal") {
    return {
      status: "MEETS",
      reason:
        "This is an application. Renewal month rules do not apply here.",
      source: SOURCE,
    };
  }
  if (facts.stateHasDictatedSpecificMonths === true) {
    return {
      status: "NEEDS_MORE",
      reason:
        "Your state is dictating which months you must show. The law says the state may not do this. Any month in the period counts.",
      source: SOURCE,
    };
  }
  if (facts.renewalMonthsProvided === undefined) {
    return {
      status: "NEEDS_MORE",
      reason: "The number of renewal months you have shown is not provided.",
      source: SOURCE,
    };
  }
  if (facts.renewalMonthsProvided >= 1) {
    return {
      status: "MEETS",
      reason:
        "You have shown at least 1 month in the renewal period. Months do not need to be consecutive.",
      source: SOURCE,
    };
  }
  return {
    status: "NEEDS_MORE",
    reason:
      "You have not shown any qualifying month in the renewal period yet. Any single month counts; months do not need to be consecutive.",
    source: SOURCE,
  };
}
