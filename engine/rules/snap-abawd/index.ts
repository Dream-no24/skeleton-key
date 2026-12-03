import type { Facts, Decision, RulePack, RuleClause, ClauseResult } from "../../types.js";
import { SOURCE } from "./source.js";
import * as ageRange from "./clauses/age-range.js";
import * as childUnder14 from "./clauses/child-under-14.js";
import * as pregnant from "./clauses/pregnant.js";
import * as unfitForWork from "./clauses/unfit-for-work.js";
import * as exemptGeneral from "./clauses/exempt-general-work-requirements.js";
import * as indian from "./clauses/indian.js";
import * as workHours from "./clauses/work-hours.js";
import * as workProgram from "./clauses/work-program.js";
import * as workfare from "./clauses/workfare.js";

export { SOURCE };
export * from "./tracker.js";

/**
 * Clause registry. Veterans, homeless people and former foster youth are NOT
 * exceptions any more (P.L. 119-21 §10102), so no clause exists for them.
 */
const ALL_CLAUSES: RuleClause[] = [
  { id: "age-range", group: "mandatory-exception", source: SOURCE, check: ageRange.check },
  { id: "child-under-14", group: "specified-exclusion", source: SOURCE, check: childUnder14.check },
  { id: "pregnant", group: "specified-exclusion", source: SOURCE, check: pregnant.check },
  { id: "unfit-for-work", group: "specified-exclusion", source: SOURCE, check: unfitForWork.check },
  {
    id: "exempt-general-work-requirements",
    group: "specified-exclusion",
    source: SOURCE,
    check: exemptGeneral.check,
  },
  { id: "indian", group: "specified-exclusion", source: SOURCE, check: indian.check },
  { id: "work-hours", group: "qualifying-activity", source: SOURCE, check: workHours.check },
  { id: "work-program", group: "qualifying-activity", source: SOURCE, check: workProgram.check },
  { id: "workfare", group: "qualifying-activity", source: SOURCE, check: workfare.check },
];

const defaultIsoNow = (): string => new Date().toISOString();

/**
 * Decide one month. EXEMPT: the time limit does not apply (age or exception).
 * MEETS: the month counts as working. NEEDS_MORE: the month would count
 * toward the 3-month limit, or we still lack facts.
 */
export function evaluate(facts: Facts, now: () => string = defaultIsoNow): Decision {
  const results: ClauseResult[] = [];

  for (const c of ALL_CLAUSES.filter((c) => c.group === "mandatory-exception")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "EXEMPT") return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
  }
  for (const c of ALL_CLAUSES.filter((c) => c.group === "specified-exclusion")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "EXEMPT") return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
  }
  let meets = false;
  for (const c of ALL_CLAUSES.filter((c) => c.group === "qualifying-activity")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "MEETS") meets = true;
  }
  return { status: meets ? "MEETS" : "NEEDS_MORE", reasons: results, evaluatedAt: now() };
}

export const snapAbawdRulePack: RulePack = {
  id: "snap-abawd",
  name: "SNAP ABAWD Time Limit",
  version: "0.1.0",
  description:
    "Implements Food and Nutrition Act §6(o) as amended by P.L. 119-21 §10102: 3 countable months in 36 unless 80 hours a month of work, a work program, or workfare.",
  clauses: ALL_CLAUSES,
  evaluate,
};

export default snapAbawdRulePack;
