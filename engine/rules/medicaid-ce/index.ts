import type { Facts, Decision, RulePack, RuleClause, ClauseResult } from "../../types.js";
import * as workHours from "./clauses/work-hours.js";

// ── Clause registry ──────────────────────────────────────────────────────────

const ALL_CLAUSES: RuleClause[] = [
  // Pass 3: qualifying activities (SSA §1902(xx)(2)(A))
  {
    id: "work-hours",
    group: "qualifying-activity",
    source: workHours.SOURCE,
    check: workHours.check,
  },
  // Pass 1: mandatory exceptions (SSA §1902(xx)(1)) — none yet in this scaffold
  // Pass 2: specified exclusions (SSA §1902(xx)(3)) — none yet in this scaffold
  // Pass 4: hardship / verification-period — none yet in this scaffold
];

function clausesOf(
  ...groups: RuleClause["group"][]
): RuleClause[] {
  return ALL_CLAUSES.filter((c) => groups.includes(c.group));
}

// ── evaluate() ───────────────────────────────────────────────────────────────

const defaultIsoNow = (): string => new Date().toISOString();

export function evaluate(
  facts: Facts,
  now: () => string = defaultIsoNow
): Decision {
  const results: ClauseResult[] = [];

  // Pass 1: mandatory exceptions — first EXEMPT wins and short-circuits everything.
  for (const c of clausesOf("mandatory-exception")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "EXEMPT") {
      return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
    }
  }

  // Pass 2: specified exclusions — first EXEMPT short-circuits qualifying activities.
  for (const c of clausesOf("specified-exclusion")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "EXEMPT") {
      return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
    }
  }

  // Pass 3: qualifying activities — any MEETS ⇒ MEETS (keep scanning to collect all met clauses).
  let meets = false;
  for (const c of clausesOf("qualifying-activity")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "MEETS") meets = true;
  }
  if (meets) {
    return { status: "MEETS", reasons: results, evaluatedAt: now() };
  }

  // Pass 4: hardship and verification-period checks.
  for (const c of clausesOf("hardship", "verification-period")) {
    const r = c.check(facts);
    results.push(r);
    if (r.status === "EXEMPT") {
      return { status: "EXEMPT", reasons: results, evaluatedAt: now() };
    }
  }

  return { status: "NEEDS_MORE", reasons: results, evaluatedAt: now() };
}

// ── RulePack export ───────────────────────────────────────────────────────────

export const medicaidCERulePack: RulePack = {
  id: "medicaid-ce",
  name: "Medicaid Community Engagement",
  version: "0.1.0",
  description:
    "Implements P.L. 119-21 §71119 (SSA §1902(xx)) Medicaid community engagement requirements.",
  clauses: ALL_CLAUSES,
  evaluate,
};

export default medicaidCERulePack;
