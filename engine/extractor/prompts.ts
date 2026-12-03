/**
 * Prompt builder functions for the Notice to Done extractor.
 *
 * Rules:
 * - Prompts must NOT contain the words "MEETS", "EXEMPT", or any eligibility verdict.
 * - Each prompt encodes a JSON schema of its expected output.
 * - Reading-level constraint: ≤ 20 words per sentence, 6th-grade vocabulary.
 * - The model must output `null` for any field it cannot read.
 */

/**
 * Build the prompt used to explain a Medicaid community engagement notice.
 * Returns a fully-rendered string ready to pass to the AI provider.
 */
export function buildNoticePrompt(program: "medicaid" | "snap" = "medicaid"): string {
  const name = program === "snap" ? "SNAP (food benefits)" : "Medicaid";
  return `You are a plain-language helper. Read this ${name} notice image. Explain it simply. Use short sentences. Use everyday words. Write at a 6th-grade reading level.

Do NOT use the words "meets", "exempt", or any words that judge whether a person qualifies. Just describe what the notice says.

Return ONLY a JSON object with these exact fields. Use null for any field you cannot find in the notice:

{
  "request": "What is the notice asking the person to do? One or two short sentences.",
  "deadlineDate": "The deadline date as a string (e.g., '2027-01-15'), or null if not found.",
  "caseId": "The case ID or case number from the notice, or null if not found.",
  "state": "The two-letter US state code (e.g., 'LA', 'NE'), or null if not found.",
  "howToRespond": "How can the person respond or submit information? One or two short sentences."
}

Keep the JSON short. Do not copy the notice text into your answer.
Return only the JSON object. No extra text before or after.`;
}

/**
 * Build the prompt used to extract structured Facts from a proof document image.
 * Returns a fully-rendered string ready to pass to the AI provider.
 * The model must output null for any field it cannot read.
 */
export function buildFactsPrompt(): string {
  return `You are a document reader. Look at this document image. Find specific facts about the person. Return ONLY a JSON object.

IMPORTANT — pay stub rule: If the document is a pay stub for a single pay period (e.g., 11/01–11/15), report ONLY the hours and gross pay shown for THAT pay period. Do NOT use year-to-date totals. Report the pay period hours in "workHoursThisMonth" and the gross pay for that period in "monthlyIncome". When a person has two stubs from the same month, the caller will add them together.

Use null for any field you cannot find or are not sure about. Do NOT guess.

Do NOT use the words "meets", "exempt", or any words that judge whether a person qualifies.

Here is the JSON schema:

{
  "workHoursThisMonth": null,
  "communityServiceHoursThisMonth": null,
  "workProgramHoursThisMonth": null,
  "educationEnrolledHalfTime": null,
  "combinedQualifyingHoursThisMonth": null,
  "monthlyIncome": null,
  "isSeasonalWorker": null,
  "sixMonthAverageMonthlyIncome": null,
  "isFormerFosterYouth": null,
  "isAmericanIndianOrAlaskaNative": null,
  "isCaretakerOfChildUnder14": null,
  "dependentChildAge": null,
  "isCaretakerOfDisabledIndividual": null,
  "isVeteranWithTotalDisabilityRating": null,
  "isMedicallyFragile": null,
  "isCompliantWithTANFWorkRequirements": null,
  "isMemberOfSNAPHousehold": null,
  "isExemptFromSNAPWorkRequirement": null,
  "isInDrugAlcoholTreatment": null,
  "isInmateOfPublicInstitution": null,
  "isPregnant": null,
  "isInPostpartumPeriod": null,
  "ageYears": null,
  "entitledToMedicarePartA": null,
  "enrolledInMedicarePartB": null,
  "isMandatoryCategoricallyNeedy": null,
  "wasInmateInPriorThreeMonths": null,
  "isInInpatientOrNursingCare": null,
  "hardshipExemptionRequested": null,
  "countyHasDisasterDeclarationOrHighUnemployment": null,
  "isOnExtendedMedicalTravel": null,
  "verificationType": null,
  "consecutiveVerificationMonthsRequired": null,
  "renewalMonthsProvided": null,
  "stateHasDictatedSpecificMonths": null,
  "caseId": null,
  "memberName": null
}

Field descriptions:
- workHoursThisMonth: number — hours worked in THIS pay period (not YTD). Use the gross-pay hours total on the stub.
- communityServiceHoursThisMonth: number — hours volunteering or doing community service in this period
- workProgramHoursThisMonth: number — hours in a government work program in this period
- educationEnrolledHalfTime: boolean — true if enrolled in school at least half-time
- combinedQualifyingHoursThisMonth: number — total hours across all approved activities in this period
- monthlyIncome: number — gross pay for THIS pay period only (not net pay, not YTD). Use the "Gross pay" or "Current" column.
- isSeasonalWorker: boolean — true if the person does seasonal work
- sixMonthAverageMonthlyIncome: number — average monthly income over the last 6 months in dollars
- isFormerFosterYouth: boolean — true if the person was in foster care before turning 18
- isAmericanIndianOrAlaskaNative: boolean — true if the person is American Indian or Alaska Native
- isCaretakerOfChildUnder14: boolean — true if caring for a child age 13 or younger
- dependentChildAge: number — age of the child they are caring for
- isCaretakerOfDisabledIndividual: boolean — true if caring for a person with a disability
- isVeteranWithTotalDisabilityRating: boolean — true if a veteran with a 100% disability rating
- isMedicallyFragile: boolean — true if the person has a serious medical condition that prevents work
- isCompliantWithTANFWorkRequirements: boolean — true if already meeting TANF work rules
- isMemberOfSNAPHousehold: boolean — true if the household gets SNAP food benefits
- isExemptFromSNAPWorkRequirement: boolean — true if exempt from SNAP work rules
- isInDrugAlcoholTreatment: boolean — true if in a drug or alcohol treatment program
- isInmateOfPublicInstitution: boolean — true if currently in jail, prison, or a public institution
- isPregnant: boolean — true if currently pregnant
- isInPostpartumPeriod: boolean — true if recently gave birth (postpartum coverage period)
- ageYears: number — the person's age in years
- entitledToMedicarePartA: boolean — true if entitled to Medicare Part A
- enrolledInMedicarePartB: boolean — true if enrolled in Medicare Part B
- isMandatoryCategoricallyNeedy: boolean — true if in a mandatory categorically needy group
- wasInmateInPriorThreeMonths: boolean — true if was in jail or prison in the last 3 months
- isInInpatientOrNursingCare: boolean — true if currently in a hospital, nursing home, or similar
- hardshipExemptionRequested: boolean — true if the person has asked for a hardship exception
- countyHasDisasterDeclarationOrHighUnemployment: boolean — true if the county has high unemployment or disaster declaration
- isOnExtendedMedicalTravel: boolean — true if away from home for medical care
- verificationType: string — either "application" or "renewal", or null
- consecutiveVerificationMonthsRequired: number — how many months in a row the state is asking for
- renewalMonthsProvided: number — how many months of proof the person provided for renewal
- stateHasDictatedSpecificMonths: boolean — true if the state is requiring specific months
- caseId: string — the case ID number on the document
- memberName: string — the full name of the Medicaid member

Return only the JSON object. No extra text before or after.`;
}
