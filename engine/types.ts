// Shared types for Notice to Done — Medicaid engine

export interface Facts {
  // Qualifying activities (SSA §1902(xx)(2)(A))
  workHoursThisMonth?: number;
  communityServiceHoursThisMonth?: number;
  workProgramHoursThisMonth?: number;
  educationEnrolledHalfTime?: boolean;
  combinedQualifyingHoursThisMonth?: number;
  monthlyIncome?: number; // (vi): >= 580 = 80h × $7.25
  isSeasonalWorker?: boolean;
  sixMonthAverageMonthlyIncome?: number; // (vii): >= 580

  // Specified excluded individuals (SSA §1902(xx)(3))
  isFormerFosterYouth?: boolean;
  isAmericanIndianOrAlaskaNative?: boolean;
  isCaretakerOfChildUnder14?: boolean; // dependent child age 13 or under
  dependentChildAge?: number;
  isCaretakerOfDisabledIndividual?: boolean;
  isVeteranWithTotalDisabilityRating?: boolean;
  isMedicallyFragile?: boolean; // incl. disabling mental disorder, SUD, ADL impairment
  isCompliantWithTANFWorkRequirements?: boolean;
  isMemberOfSNAPHousehold?: boolean;
  isExemptFromSNAPWorkRequirement?: boolean;
  isInDrugAlcoholTreatment?: boolean;
  isInmateOfPublicInstitution?: boolean;
  isPregnant?: boolean;
  isInPostpartumPeriod?: boolean;

  // Mandatory exceptions (SSA §1902(xx)(1))
  ageYears?: number; // < 19 → exempt
  entitledToMedicarePartA?: boolean;
  enrolledInMedicarePartB?: boolean;
  isMandatoryCategoricallyNeedy?: boolean;
  wasInmateInPriorThreeMonths?: boolean;

  // Optional short-term hardship (SSA §1902(xx)(4)) — state option
  isInInpatientOrNursingCare?: boolean;
  hardshipExemptionRequested?: boolean;
  countyHasDisasterDeclarationOrHighUnemployment?: boolean;
  isOnExtendedMedicalTravel?: boolean;

  // Verification period (SSA §1902(xx)(5))
  verificationType?: "application" | "renewal";
  consecutiveVerificationMonthsRequired?: number; // > 3 at application → NEEDS_MORE (state error)
  renewalMonthsProvided?: number; // >= 1 → accepted, non-consecutive ok
  stateHasDictatedSpecificMonths?: boolean; // true → NEEDS_MORE (state may not dictate)

  // SNAP ABAWD time limit (FNA §6(o)) — self-reported, not read from proofs
  isUnfitForWork?: boolean; // physically or mentally unfit for work
  isIndianUrbanIndianOrCaliforniaIndian?: boolean; // new exception, P.L. 119-21 §10102
  isInWorkfare?: boolean; // taking part in a workfare program this month

  // Form / identity fields
  caseId?: string;
  memberName?: string;
}

export type ClauseStatus = "MEETS" | "EXEMPT" | "NEEDS_MORE";

export interface ClauseResult {
  status: ClauseStatus;
  /** Plain-language reason at ≤ 6th-grade reading level. */
  reason: string;
  /** Exact citation; MUST equal the clause's exported SOURCE constant. */
  source: string;
}

export interface Decision {
  status: ClauseStatus;
  /** Supporting clause results in evaluation order. */
  reasons: ClauseResult[];
  /** ISO 8601 timestamp of evaluation. */
  evaluatedAt: string;
}

export interface RulePack {
  id: string;
  name: string;
  version: string;
  description: string;
  /** Clauses as data: ordered array of clause descriptors. */
  clauses: RuleClause[];
  evaluate(facts: Facts): Decision;
}

export interface RuleClause {
  id: string;
  /** Evaluation group; determines ordering. */
  group:
    | "mandatory-exception"
    | "specified-exclusion"
    | "qualifying-activity"
    | "verification-period"
    | "hardship";
  source: string;
  check(facts: Facts): ClauseResult;
}

export interface SubmissionRoute {
  method: "online" | "email" | "fax" | "mail" | "in-person" | "phone" | "qr";
  label: string;
  detail: string | null;
  url?: string;
  icon: string;
}

export interface ICSReminder {
  uid: string;
  summary: string;
  dtstart: string;
  dtend: string;
  description: string;
}

export interface NoticeExplanation {
  request: string;
  deadlineDate: string | null;
  caseId: string | null;
  state: string | null;
  howToRespond: string;
  rawText: string;
}

export class UnsupportedFormStateError extends Error {
  constructor(state: string) {
    super(`Unsupported form state: ${state}`);
    this.name = "UnsupportedFormStateError";
  }
}
