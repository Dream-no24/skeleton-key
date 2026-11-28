import type { Facts, Decision, RulePack, RuleClause, ClauseResult } from "../../types.js";
import * as workHours from "./clauses/work-hours.js";
import * as ageUnder19 from "./clauses/age-under-19.js";
import * as medicare from "./clauses/medicare.js";
import * as categoricallyNeedy from "./clauses/categorically-needy.js";
import * as priorInmate from "./clauses/prior-inmate.js";
import * as fosterYouth from "./clauses/foster-youth.js";
import * as aian from "./clauses/aian.js";
import * as caretaker from "./clauses/caretaker.js";
import * as veteranTotalDisability from "./clauses/veteran-total-disability.js";
import * as medicallyFragile from "./clauses/medically-fragile.js";
import * as tanfSnap from "./clauses/tanf-snap.js";
import * as drugTreatment from "./clauses/drug-treatment.js";
import * as publicInmate from "./clauses/public-inmate.js";
import * as pregnantPostpartum from "./clauses/pregnant-postpartum.js";
import * as communityService from "./clauses/community-service.js";
import * as workProgram from "./clauses/work-program.js";
import * as educationHalfTime from "./clauses/education-half-time.js";
import * as combinedHours from "./clauses/combined-hours.js";
import * as income580 from "./clauses/income-580.js";
import * as seasonalIncome from "./clauses/seasonal-income.js";
import * as inpatientHardship from "./clauses/inpatient-hardship.js";
import * as disasterUnemployment from "./clauses/disaster-unemployment.js";
import * as medicalTravel from "./clauses/medical-travel.js";
import * as applicationWindow from "./clauses/application-window.js";
import * as renewalConsecutive from "./clauses/renewal-consecutive.js";

// ── Clause registry ──────────────────────────────────────────────────────────

const ALL_CLAUSES: RuleClause[] = [
  // Pass 1: mandatory exceptions (SSA §1902(xx)(1))
  {
    id: "age-under-19",
    group: "mandatory-exception",
    source: ageUnder19.SOURCE,
    check: ageUnder19.check,
  },
  {
    id: "medicare",
    group: "mandatory-exception",
    source: medicare.SOURCE,
    check: medicare.check,
  },
  {
    id: "categorically-needy",
    group: "mandatory-exception",
    source: categoricallyNeedy.SOURCE,
    check: categoricallyNeedy.check,
  },
  {
    id: "prior-inmate",
    group: "mandatory-exception",
    source: priorInmate.SOURCE,
    check: priorInmate.check,
  },
  // Pass 2: specified exclusions (SSA §1902(xx)(3))
  {
    id: "foster-youth",
    group: "specified-exclusion",
    source: fosterYouth.SOURCE,
    check: fosterYouth.check,
  },
  {
    id: "aian",
    group: "specified-exclusion",
    source: aian.SOURCE,
    check: aian.check,
  },
  {
    id: "caretaker",
    group: "specified-exclusion",
    source: caretaker.SOURCE,
    check: caretaker.check,
  },
  {
    id: "veteran-total-disability",
    group: "specified-exclusion",
    source: veteranTotalDisability.SOURCE,
    check: veteranTotalDisability.check,
  },
  {
    id: "medically-fragile",
    group: "specified-exclusion",
    source: medicallyFragile.SOURCE,
    check: medicallyFragile.check,
  },
  {
    id: "tanf-snap",
    group: "specified-exclusion",
    source: tanfSnap.SOURCE,
    check: tanfSnap.check,
  },
  {
    id: "drug-treatment",
    group: "specified-exclusion",
    source: drugTreatment.SOURCE,
    check: drugTreatment.check,
  },
  {
    id: "public-inmate",
    group: "specified-exclusion",
    source: publicInmate.SOURCE,
    check: publicInmate.check,
  },
  {
    id: "pregnant-postpartum",
    group: "specified-exclusion",
    source: pregnantPostpartum.SOURCE,
    check: pregnantPostpartum.check,
  },
  // Pass 3: qualifying activities (SSA §1902(xx)(2)(A))
  {
    id: "work-hours",
    group: "qualifying-activity",
    source: workHours.SOURCE,
    check: workHours.check,
  },
  {
    id: "community-service",
    group: "qualifying-activity",
    source: communityService.SOURCE,
    check: communityService.check,
  },
  {
    id: "work-program",
    group: "qualifying-activity",
    source: workProgram.SOURCE,
    check: workProgram.check,
  },
  {
    id: "education-half-time",
    group: "qualifying-activity",
    source: educationHalfTime.SOURCE,
    check: educationHalfTime.check,
  },
  {
    id: "combined-hours",
    group: "qualifying-activity",
    source: combinedHours.SOURCE,
    check: combinedHours.check,
  },
  {
    id: "income-580",
    group: "qualifying-activity",
    source: income580.SOURCE,
    check: income580.check,
  },
  {
    id: "seasonal-income",
    group: "qualifying-activity",
    source: seasonalIncome.SOURCE,
    check: seasonalIncome.check,
  },
  // Pass 4: hardship (SSA §1902(xx)(4)) and verification-period (SSA §1902(xx)(5))
  {
    id: "inpatient-hardship",
    group: "hardship",
    source: inpatientHardship.SOURCE,
    check: inpatientHardship.check,
  },
  {
    id: "disaster-unemployment",
    group: "hardship",
    source: disasterUnemployment.SOURCE,
    check: disasterUnemployment.check,
  },
  {
    id: "medical-travel",
    group: "hardship",
    source: medicalTravel.SOURCE,
    check: medicalTravel.check,
  },
  {
    id: "application-window",
    group: "verification-period",
    source: applicationWindow.SOURCE,
    check: applicationWindow.check,
  },
  {
    id: "renewal-consecutive",
    group: "verification-period",
    source: renewalConsecutive.SOURCE,
    check: renewalConsecutive.check,
  },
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
