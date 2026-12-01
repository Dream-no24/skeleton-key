/**
 * MCP tool handlers for Notice to Done.
 *
 * Pure, testable handlers: each takes parsed JSON args and returns an
 * MCP-shaped tool result ({ content, isError? }). The stdio server in
 * index.ts dispatches to these. No Cloudflare bindings here.
 */

import { evaluate } from "../engine/rules/medicaid-ce/index.js";
import { fillForm } from "../engine/form/index.js";
import type { FormState } from "../engine/form/index.js";
import { explainNotice } from "../engine/extractor/notice.js";
import { ExtractionError } from "../engine/extractor/notice.js";
import type { Facts } from "../engine/types.js";
import { UnsupportedFormStateError } from "../engine/types.js";
import type { AIProvider } from "../engine/extractor/ai-provider.js";

// ── Result helpers ──────────────────────────────────────────────────────────

export interface ToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  /** Index signature keeps the result assignable to the SDK ServerResult. */
  [key: string]: unknown;
}

function textResult(payload: unknown): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }] };
}

function errorResult(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

// ── Facts validation ────────────────────────────────────────────────────────

type FieldKind = "number" | "boolean" | "string" | "verification-type";

const FACTS_FIELD_KINDS: Record<string, FieldKind> = {
  // Qualifying activities
  workHoursThisMonth: "number",
  communityServiceHoursThisMonth: "number",
  workProgramHoursThisMonth: "number",
  educationEnrolledHalfTime: "boolean",
  combinedQualifyingHoursThisMonth: "number",
  monthlyIncome: "number",
  isSeasonalWorker: "boolean",
  sixMonthAverageMonthlyIncome: "number",
  // Specified exclusions
  isFormerFosterYouth: "boolean",
  isAmericanIndianOrAlaskaNative: "boolean",
  isCaretakerOfChildUnder14: "boolean",
  dependentChildAge: "number",
  isCaretakerOfDisabledIndividual: "boolean",
  isVeteranWithTotalDisabilityRating: "boolean",
  isMedicallyFragile: "boolean",
  isCompliantWithTANFWorkRequirements: "boolean",
  isMemberOfSNAPHousehold: "boolean",
  isExemptFromSNAPWorkRequirement: "boolean",
  isInDrugAlcoholTreatment: "boolean",
  isInmateOfPublicInstitution: "boolean",
  isPregnant: "boolean",
  isInPostpartumPeriod: "boolean",
  // Mandatory exceptions
  ageYears: "number",
  entitledToMedicarePartA: "boolean",
  enrolledInMedicarePartB: "boolean",
  isMandatoryCategoricallyNeedy: "boolean",
  wasInmateInPriorThreeMonths: "boolean",
  // Hardship
  isInInpatientOrNursingCare: "boolean",
  hardshipExemptionRequested: "boolean",
  countyHasDisasterDeclarationOrHighUnemployment: "boolean",
  isOnExtendedMedicalTravel: "boolean",
  // Verification period
  verificationType: "verification-type",
  consecutiveVerificationMonthsRequired: "number",
  renewalMonthsProvided: "number",
  stateHasDictatedSpecificMonths: "boolean",
  // Identity
  caseId: "string",
  memberName: "string",
};

export type Validated<T> = { ok: true; value: T } | { ok: false; errors: string[] };

/**
 * Validate a raw JSON value against the Facts interface.
 * Unknown keys are dropped; wrong-typed fields are rejected with a
 * descriptive message. Never throws.
 */
export function validateFacts(input: unknown): Validated<Facts> {
  const facts: Record<string, unknown> = {};
  const errors: string[] = [];

  if (input === null || input === undefined) {
    return { ok: true, value: {} };
  }
  if (typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, errors: ["facts must be an object when provided"] };
  }

  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    const kind = FACTS_FIELD_KINDS[key];
    // Unknown keys are silently dropped.
    if (kind === undefined) continue;

    if (raw === null || raw === undefined) continue;

    switch (kind) {
      case "number":
        if (typeof raw !== "number" || !isFinite(raw)) {
          errors.push(`facts.${key} must be a number when provided`);
        } else {
          facts[key] = raw;
        }
        break;
      case "boolean":
        if (typeof raw !== "boolean") {
          errors.push(`facts.${key} must be a boolean when provided`);
        } else {
          facts[key] = raw;
        }
        break;
      case "string":
        if (typeof raw !== "string") {
          errors.push(`facts.${key} must be a string when provided`);
        } else {
          facts[key] = raw;
        }
        break;
      case "verification-type":
        if (raw !== "application" && raw !== "renewal") {
          errors.push(
            `facts.${key} must be "application" or "renewal" when provided`
          );
        } else {
          facts[key] = raw;
        }
        break;
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: facts as Facts };
}

// ── check_eligibility ───────────────────────────────────────────────────────

export function handleCheckEligibility(args: unknown): ToolResult {
  const validated = validateFacts(args);
  if (!validated.ok) {
    return errorResult(validated.errors.join("; "));
  }
  try {
    const decision = evaluate(validated.value);
    return textResult(decision);
  } catch (err) {
    return errorResult(
      `check_eligibility failed: ${err instanceof Error ? err.message : "unknown error"}`
    );
  }
}

// ── explain_notice ──────────────────────────────────────────────────────────

export async function handleExplainNotice(
  args: unknown,
  provider: AIProvider | undefined
): Promise<ToolResult> {
  if (typeof (args as Record<string, unknown>)?.imageBase64 !== "string") {
    return errorResult("imageBase64 must be a string");
  }
  const body = args as { imageBase64: string; mimeType?: unknown };
  if (body.mimeType !== undefined && typeof body.mimeType !== "string") {
    return errorResult("mimeType must be a string when provided");
  }
  if (!provider) {
    return errorResult(
      "No vision provider configured: set NTD_AI_HTTP_URL to the deployed app's /api/ai endpoint"
    );
  }
  try {
    const explanation = await explainNotice(
      {
        imageBase64: body.imageBase64,
        mimeType: typeof body.mimeType === "string" ? body.mimeType : "image/jpeg",
        prompt: "",
      },
      provider
    );
    return textResult(explanation);
  } catch (err) {
    if (err instanceof ExtractionError) {
      return errorResult(`explain_notice failed: ${err.message}`);
    }
    return errorResult(
      `explain_notice failed: ${err instanceof Error ? err.message : "unknown error"}`
    );
  }
}

// ── fill_form ───────────────────────────────────────────────────────────────

export async function handleFillForm(args: unknown): Promise<ToolResult> {
  const body = (args ?? {}) as Record<string, unknown>;
  const state = body["state"];
  if (state !== "LA" && state !== "NE") {
    return errorResult('state must be "LA" or "NE"');
  }

  const factsInput = body["facts"];
  if (
    factsInput !== null &&
    factsInput !== undefined &&
    typeof factsInput !== "object"
  ) {
    return errorResult("facts must be an object when provided");
  }
  const validated = validateFacts(factsInput ?? {});
  if (!validated.ok) {
    return errorResult(validated.errors.join("; "));
  }

  const declarationDate =
    typeof body["declarationDate"] === "string" &&
    !Number.isNaN(Date.parse(body["declarationDate"]))
      ? new Date(body["declarationDate"] as string)
      : undefined;

  try {
    const bytes = await fillForm(validated.value, state as FormState, undefined, declarationDate);
    const pdfBase64 = Buffer.from(bytes).toString("base64");
    return textResult({ pdfBase64 });
  } catch (err) {
    if (err instanceof UnsupportedFormStateError) {
      return errorResult(err.message);
    }
    return errorResult(
      `fill_form failed: ${err instanceof Error ? err.message : "unknown error"}`
    );
  }
}
