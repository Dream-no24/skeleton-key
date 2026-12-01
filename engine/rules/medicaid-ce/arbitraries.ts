import * as fc from "fast-check";
import type { Facts } from "../../types.js";

/**
 * Shared fast-check arbitraries for the medicaid-ce rule pack.
 * Used by the pack-level property tests (Properties 1–6) and by the
 * form-filler property test (Property 4).
 */

const opt = <T>(arb: fc.Arbitrary<T>): fc.Arbitrary<T | undefined> =>
  fc.option(arb, { nil: undefined });

const hours = () => fc.integer({ min: 0, max: 744 });
const money = () => fc.integer({ min: 0, max: 100000 });
const age = () => fc.integer({ min: 0, max: 100 });
const months = () => fc.integer({ min: 0, max: 12 });
const asciiText = () => fc.asciiString({ maxLength: 16 });

/**
 * The full Facts arbitrary: every Facts field present or undefined.
 * Undefined keys are removed so the object matches the Facts interface
 * under exactOptionalPropertyTypes.
 */
export const factsArbitrary: fc.Arbitrary<Facts> = fc
  .record({
    // Qualifying activities
    workHoursThisMonth: opt(hours()),
    communityServiceHoursThisMonth: opt(hours()),
    workProgramHoursThisMonth: opt(hours()),
    educationEnrolledHalfTime: opt(fc.boolean()),
    combinedQualifyingHoursThisMonth: opt(hours()),
    monthlyIncome: opt(money()),
    isSeasonalWorker: opt(fc.boolean()),
    sixMonthAverageMonthlyIncome: opt(money()),
    // Specified exclusions
    isFormerFosterYouth: opt(fc.boolean()),
    isAmericanIndianOrAlaskaNative: opt(fc.boolean()),
    isCaretakerOfChildUnder14: opt(fc.boolean()),
    dependentChildAge: opt(age()),
    isCaretakerOfDisabledIndividual: opt(fc.boolean()),
    isVeteranWithTotalDisabilityRating: opt(fc.boolean()),
    isMedicallyFragile: opt(fc.boolean()),
    isCompliantWithTANFWorkRequirements: opt(fc.boolean()),
    isMemberOfSNAPHousehold: opt(fc.boolean()),
    isExemptFromSNAPWorkRequirement: opt(fc.boolean()),
    isInDrugAlcoholTreatment: opt(fc.boolean()),
    isInmateOfPublicInstitution: opt(fc.boolean()),
    isPregnant: opt(fc.boolean()),
    isInPostpartumPeriod: opt(fc.boolean()),
    // Mandatory exceptions
    ageYears: opt(age()),
    entitledToMedicarePartA: opt(fc.boolean()),
    enrolledInMedicarePartB: opt(fc.boolean()),
    isMandatoryCategoricallyNeedy: opt(fc.boolean()),
    wasInmateInPriorThreeMonths: opt(fc.boolean()),
    // Hardship
    isInInpatientOrNursingCare: opt(fc.boolean()),
    hardshipExemptionRequested: opt(fc.boolean()),
    countyHasDisasterDeclarationOrHighUnemployment: opt(fc.boolean()),
    isOnExtendedMedicalTravel: opt(fc.boolean()),
    // Verification period
    verificationType: opt(fc.constantFrom("application" as const, "renewal" as const)),
    consecutiveVerificationMonthsRequired: opt(months()),
    renewalMonthsProvided: opt(months()),
    stateHasDictatedSpecificMonths: opt(fc.boolean()),
    // Identity
    caseId: opt(asciiText()),
    memberName: opt(asciiText()),
  })
  .map((rec) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rec)) {
      if (v !== undefined) out[k] = v;
    }
    return out as Facts;
  });

/**
 * Exactly one qualifying activity at threshold; every other qualifying
 * field undefined; all exclusion/exception flags undefined or false;
 * ageYears ∈ [19, 64].
 */
export const qualifyingFactsSingleFlag: fc.Arbitrary<Facts> =
  fc
    .record({
      which: fc.constantFrom(
        "work" as const,
        "community" as const,
        "program" as const,
        "education" as const,
        "combined" as const,
        "income" as const,
        "seasonal" as const
      ),
      hours: fc.integer({ min: 80, max: 400 }),
      age: fc.integer({ min: 19, max: 64 }),
    })
    .map(({ which, hours, age }) => {
      const facts: Facts = { ageYears: age };
      switch (which) {
        case "work":
          facts.workHoursThisMonth = hours;
          break;
        case "community":
          facts.communityServiceHoursThisMonth = hours;
          break;
        case "program":
          facts.workProgramHoursThisMonth = hours;
          break;
        case "education":
          facts.educationEnrolledHalfTime = true;
          break;
        case "combined":
          facts.combinedQualifyingHoursThisMonth = hours;
          break;
        case "income":
          facts.monthlyIncome = 580 + hours;
          break;
        case "seasonal":
          facts.isSeasonalWorker = true;
          facts.sixMonthAverageMonthlyIncome = 580 + hours;
          break;
      }
      return facts;
    });

/**
 * Exactly one mandatory-exception condition set, with qualifying fields
 * also at threshold values (to prove ordering overrides qualifying).
 */
export const mandatoryExceptionFacts: fc.Arbitrary<Facts> = fc
  .record({
    which: fc.constantFrom(
      "age" as const,
      "medicareA" as const,
      "medicareB" as const,
      "categoricallyNeedy" as const,
      "priorInmate" as const
    ),
    age: fc.integer({ min: 0, max: 18 }),
    hours: fc.integer({ min: 80, max: 400 }),
  })
  .map(({ which, age, hours }) => {
    const facts: Facts = {
      // qualifying activities at/above threshold
      workHoursThisMonth: hours,
      communityServiceHoursThisMonth: hours,
      combinedQualifyingHoursThisMonth: hours,
      educationEnrolledHalfTime: true,
      monthlyIncome: 1000,
    };
    switch (which) {
      case "age":
        facts.ageYears = age;
        break;
      case "medicareA":
        facts.entitledToMedicarePartA = true;
        break;
      case "medicareB":
        facts.enrolledInMedicarePartB = true;
        break;
      case "categoricallyNeedy":
        facts.isMandatoryCategoricallyNeedy = true;
        break;
      case "priorInmate":
        facts.wasInmateInPriorThreeMonths = true;
        break;
    }
    return facts;
  });

/**
 * An arbitrary Facts A plus a positive integer delta d, for the
 * combined-hours monotonicity property.
 */
export const monotonePairArbitrary: fc.Arbitrary<{
  base: Facts;
  delta: number;
}> = fc.record({
  base: factsArbitrary,
  delta: fc.integer({ min: 1, max: 500 }),
});
