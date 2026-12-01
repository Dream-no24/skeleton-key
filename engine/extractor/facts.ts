import type { Facts } from "../types.js";
import type { AIProvider, AIImageRequest } from "./ai-provider.js";
import { buildFactsPrompt } from "./prompts.js";
import { ExtractionError, prepareRawText, salvageJsonScalars } from "./notice.js";

/** Every Facts key the model may emit. Used by the truncated-output salvage. */
const factsKeys: readonly string[] = [
  "workHoursThisMonth",
  "communityServiceHoursThisMonth",
  "workProgramHoursThisMonth",
  "educationEnrolledHalfTime",
  "combinedQualifyingHoursThisMonth",
  "monthlyIncome",
  "isSeasonalWorker",
  "sixMonthAverageMonthlyIncome",
  "isFormerFosterYouth",
  "isAmericanIndianOrAlaskaNative",
  "isCaretakerOfChildUnder14",
  "dependentChildAge",
  "isCaretakerOfDisabledIndividual",
  "isVeteranWithTotalDisabilityRating",
  "isMedicallyFragile",
  "isCompliantWithTANFWorkRequirements",
  "isMemberOfSNAPHousehold",
  "isExemptFromSNAPWorkRequirement",
  "isInDrugAlcoholTreatment",
  "isInmateOfPublicInstitution",
  "isPregnant",
  "isInPostpartumPeriod",
  "ageYears",
  "entitledToMedicarePartA",
  "enrolledInMedicarePartB",
  "isMandatoryCategoricallyNeedy",
  "wasInmateInPriorThreeMonths",
  "isInInpatientOrNursingCare",
  "hardshipExemptionRequested",
  "countyHasDisasterDeclarationOrHighUnemployment",
  "isOnExtendedMedicalTravel",
  "verificationType",
  "consecutiveVerificationMonthsRequired",
  "renewalMonthsProvided",
  "stateHasDictatedSpecificMonths",
  "caseId",
  "memberName",
];

/**
 * Extract the first balanced `{...}` block from a string, handling nested braces.
 * Returns the substring or null if no balanced block is found.
 */
function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/**
 * Parse the raw model output into a Facts object.
 * Rules:
 * - null / absent values → undefined (never null on any field)
 * - wrong-typed values → field discarded (set to undefined)
 * - never throws
 */
export function parseFactsResponse(raw: string): Facts {
  // Strip code fences and unwrap quoted-string wrappers (double encoding)
  const stripped = prepareRawText(raw);
  const jsonStr = extractFirstJsonObject(stripped);

  let obj: Record<string, unknown> | null = null;

  if (jsonStr) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonStr);
    } catch {
      parsed = null;
    }
    if (typeof parsed === "object" && parsed !== null) {
      obj = parsed as Record<string, unknown>;
    }
  }

  // Truncated output (token-limit cutoff): salvage the scalar keys that
  // closed cleanly before the cutoff with a regex over the partial text.
  if (!obj) {
    obj = salvageJsonScalars(stripped, factsKeys);
    if (Object.keys(obj).length === 0) return {};
  }

  /**
   * Coerce helpers — each returns the right type or undefined.
   * null always becomes undefined.
   */
  function asNumber(v: unknown): number | undefined {
    if (v === null || v === undefined) return undefined;
    if (typeof v === "number" && isFinite(v)) return v;
    return undefined;
  }

  function asBoolean(v: unknown): boolean | undefined {
    if (v === null || v === undefined) return undefined;
    if (typeof v === "boolean") return v;
    return undefined;
  }

  function asString(v: unknown): string | undefined {
    if (v === null || v === undefined) return undefined;
    if (typeof v === "string") return v;
    return undefined;
  }

  function asVerificationType(v: unknown): "application" | "renewal" | undefined {
    if (v === "application" || v === "renewal") return v;
    return undefined;
  }

  const fields: Record<string, unknown> = {
    // Qualifying activities
    workHoursThisMonth: asNumber(obj["workHoursThisMonth"]),
    communityServiceHoursThisMonth: asNumber(obj["communityServiceHoursThisMonth"]),
    workProgramHoursThisMonth: asNumber(obj["workProgramHoursThisMonth"]),
    educationEnrolledHalfTime: asBoolean(obj["educationEnrolledHalfTime"]),
    combinedQualifyingHoursThisMonth: asNumber(obj["combinedQualifyingHoursThisMonth"]),
    monthlyIncome: asNumber(obj["monthlyIncome"]),
    isSeasonalWorker: asBoolean(obj["isSeasonalWorker"]),
    sixMonthAverageMonthlyIncome: asNumber(obj["sixMonthAverageMonthlyIncome"]),

    // Specified excluded individuals
    isFormerFosterYouth: asBoolean(obj["isFormerFosterYouth"]),
    isAmericanIndianOrAlaskaNative: asBoolean(obj["isAmericanIndianOrAlaskaNative"]),
    isCaretakerOfChildUnder14: asBoolean(obj["isCaretakerOfChildUnder14"]),
    dependentChildAge: asNumber(obj["dependentChildAge"]),
    isCaretakerOfDisabledIndividual: asBoolean(obj["isCaretakerOfDisabledIndividual"]),
    isVeteranWithTotalDisabilityRating: asBoolean(obj["isVeteranWithTotalDisabilityRating"]),
    isMedicallyFragile: asBoolean(obj["isMedicallyFragile"]),
    isCompliantWithTANFWorkRequirements: asBoolean(obj["isCompliantWithTANFWorkRequirements"]),
    isMemberOfSNAPHousehold: asBoolean(obj["isMemberOfSNAPHousehold"]),
    isExemptFromSNAPWorkRequirement: asBoolean(obj["isExemptFromSNAPWorkRequirement"]),
    isInDrugAlcoholTreatment: asBoolean(obj["isInDrugAlcoholTreatment"]),
    isInmateOfPublicInstitution: asBoolean(obj["isInmateOfPublicInstitution"]),
    isPregnant: asBoolean(obj["isPregnant"]),
    isInPostpartumPeriod: asBoolean(obj["isInPostpartumPeriod"]),

    // Mandatory exceptions
    ageYears: asNumber(obj["ageYears"]),
    entitledToMedicarePartA: asBoolean(obj["entitledToMedicarePartA"]),
    enrolledInMedicarePartB: asBoolean(obj["enrolledInMedicarePartB"]),
    isMandatoryCategoricallyNeedy: asBoolean(obj["isMandatoryCategoricallyNeedy"]),
    wasInmateInPriorThreeMonths: asBoolean(obj["wasInmateInPriorThreeMonths"]),

    // Hardship
    isInInpatientOrNursingCare: asBoolean(obj["isInInpatientOrNursingCare"]),
    hardshipExemptionRequested: asBoolean(obj["hardshipExemptionRequested"]),
    countyHasDisasterDeclarationOrHighUnemployment: asBoolean(
      obj["countyHasDisasterDeclarationOrHighUnemployment"]
    ),
    isOnExtendedMedicalTravel: asBoolean(obj["isOnExtendedMedicalTravel"]),

    // Verification period
    verificationType: asVerificationType(obj["verificationType"]),
    consecutiveVerificationMonthsRequired: asNumber(
      obj["consecutiveVerificationMonthsRequired"]
    ),
    renewalMonthsProvided: asNumber(obj["renewalMonthsProvided"]),
    stateHasDictatedSpecificMonths: asBoolean(obj["stateHasDictatedSpecificMonths"]),

    // Form / identity
    caseId: asString(obj["caseId"]),
    memberName: asString(obj["memberName"]),
  };

  // Remove undefined keys so the object satisfies Facts under
  // exactOptionalPropertyTypes (no explicit-undefined optional properties).
  const compact: Record<string, unknown> = {};
  for (const key of Object.keys(fields)) {
    if (fields[key] !== undefined) compact[key] = fields[key];
  }
  return compact as Facts;
}

/**
 * Extract Facts from a document image.
 * Throws ExtractionError on provider failure.
 */
export async function extractFacts(
  image: AIImageRequest,
  provider: AIProvider
): Promise<Facts> {
  const req: AIImageRequest = {
    ...image,
    prompt: buildFactsPrompt(),
    maxTokens: 600,
  };
  let raw: string;
  try {
    raw = await provider.extractFacts(req);
  } catch (err) {
    throw new ExtractionError("Facts extraction failed", err);
  }
  return parseFactsResponse(raw);
}
