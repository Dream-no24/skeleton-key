import { describe, it, expect, vi } from "vitest";
import * as fc from "fast-check";
import { parseFactsResponse, extractFacts } from "./facts.js";
import { ExtractionError } from "./notice.js";
import type { AIProvider, AIImageRequest } from "./ai-provider.js";

describe("parseFactsResponse", () => {
  it("returns all-undefined Facts when all values are null", () => {
    const raw = JSON.stringify({
      workHoursThisMonth: null,
      communityServiceHoursThisMonth: null,
      educationEnrolledHalfTime: null,
      ageYears: null,
      caseId: null,
      memberName: null,
      isPregnant: null,
      verificationType: null,
    });
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBeUndefined();
    expect(facts.communityServiceHoursThisMonth).toBeUndefined();
    expect(facts.educationEnrolledHalfTime).toBeUndefined();
    expect(facts.ageYears).toBeUndefined();
    expect(facts.caseId).toBeUndefined();
    expect(facts.memberName).toBeUndefined();
    expect(facts.isPregnant).toBeUndefined();
    expect(facts.verificationType).toBeUndefined();
  });

  it("populates only the fields that are present and correctly typed", () => {
    const raw = JSON.stringify({
      workHoursThisMonth: 85,
      educationEnrolledHalfTime: true,
      caseId: "CASE-001",
      memberName: "Jane Doe",
      ageYears: 32,
      isPregnant: false,
      verificationType: "application",
    });
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBe(85);
    expect(facts.educationEnrolledHalfTime).toBe(true);
    expect(facts.caseId).toBe("CASE-001");
    expect(facts.memberName).toBe("Jane Doe");
    expect(facts.ageYears).toBe(32);
    expect(facts.isPregnant).toBe(false);
    expect(facts.verificationType).toBe("application");
    // Fields not in the payload should be undefined
    expect(facts.isSeasonalWorker).toBeUndefined();
  });

  it("discards wrong-typed values (sets them to undefined)", () => {
    const raw = JSON.stringify({
      workHoursThisMonth: "eighty", // string where number expected
      educationEnrolledHalfTime: 1, // number where boolean expected
      ageYears: "thirty", // string where number expected
      verificationType: "maybe", // invalid enum value
    });
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBeUndefined();
    expect(facts.educationEnrolledHalfTime).toBeUndefined();
    expect(facts.ageYears).toBeUndefined();
    expect(facts.verificationType).toBeUndefined();
  });

  it("never returns null on any field — only undefined or typed value", () => {
    const raw = JSON.stringify({
      workHoursThisMonth: null,
      ageYears: null,
      caseId: null,
      isPregnant: null,
      verificationType: null,
    });
    const facts = parseFactsResponse(raw);
    // Every field that was null must be undefined, not null
    for (const val of Object.values(facts)) {
      expect(val).not.toBeNull();
    }
  });

  it("returns empty Facts without throwing for malformed JSON", () => {
    const facts = parseFactsResponse("not json!!!");
    expect(facts).toEqual({});
    expect(() => parseFactsResponse("not json!!!")).not.toThrow();
  });

  it("salvages fields from a truncated JSON output (token-limit cutoff)", () => {
    const raw =
      '{"workHoursThisMonth": 80, "monthlyIncome": 1240, "caseId": "SAMPLE-4471-23", "state": "LA", "rawText": "SAMPLE DOC...';
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBe(80);
    expect(facts.monthlyIncome).toBe(1240);
    expect(facts.caseId).toBe("SAMPLE-4471-23");
    // rawText is not a Facts key; state is a string Facts key but the model
    // emits it only for notices — absent from Facts regardless
    expect("state" in facts).toBe(false);
  });

  it("salvages boolean and null fields from a truncated JSON output", () => {
    const raw =
      '{"isPregnant": true, "ageYears": 31, "isInmateOfPublicInstitution": null, "memberName": "Sam';
    const facts = parseFactsResponse(raw);
    expect(facts.isPregnant).toBe(true);
    expect(facts.ageYears).toBe(31);
    expect("isInmateOfPublicInstitution" in facts).toBe(false);
    // memberName was cut mid-string: dropped, not half-kept
    expect("memberName" in facts).toBe(false);
  });

  it("strips code fences and parses the inner JSON", () => {
    const inner = JSON.stringify({ ageYears: 25, memberName: "Alex" });
    const raw = "```json\n" + inner + "\n```";
    const facts = parseFactsResponse(raw);
    expect(facts.ageYears).toBe(25);
    expect(facts.memberName).toBe("Alex");
  });

  it("unwraps a double-encoded JSON string (model returned a quoted string)", () => {
    const inner = JSON.stringify({
      workHoursThisMonth: 44,
      monthlyIncome: 900,
      caseId: "SAMPLE-4471-23",
    });
    const raw = JSON.stringify(inner);
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBe(44);
    expect(facts.monthlyIncome).toBe(900);
    expect(facts.caseId).toBe("SAMPLE-4471-23");
  });

  it("unwraps a fenced, double-encoded JSON string", () => {
    const inner = JSON.stringify({
      workHoursThisMonth: 52,
      monthlyIncome: 1200,
    });
    const raw = "```json\n" + JSON.stringify(inner) + "\n```";
    const facts = parseFactsResponse(raw);
    expect(facts.workHoursThisMonth).toBe(52);
    expect(facts.monthlyIncome).toBe(1200);
  });
});

describe("extractFacts", () => {
  it("calls extractFacts on provider and returns parsed Facts", async () => {
    const mockRaw = JSON.stringify({
      workHoursThisMonth: 90,
      ageYears: 40,
      caseId: "XYZ-999",
    });

    const mockProvider: AIProvider = {
      analyzeImage: vi.fn(),
      extractFacts: vi.fn().mockResolvedValue(mockRaw),
    };

    const req: AIImageRequest = { imageBase64: "base64data", prompt: "" };
    const facts = await extractFacts(req, mockProvider);
    expect(mockProvider.extractFacts).toHaveBeenCalledOnce();
    expect(facts.workHoursThisMonth).toBe(90);
    expect(facts.ageYears).toBe(40);
    expect(facts.caseId).toBe("XYZ-999");
  });

  it("throws ExtractionError when provider fails", async () => {
    const mockProvider: AIProvider = {
      analyzeImage: vi.fn(),
      extractFacts: vi.fn().mockRejectedValue(new Error("timeout")),
    };
    const req: AIImageRequest = { imageBase64: "x", prompt: "" };
    await expect(extractFacts(req, mockProvider)).rejects.toBeInstanceOf(
      ExtractionError
    );
  });
});

// Feature: notice-engine-medicaid, Property 9: Facts parsing uses undefined, never null
describe("Property 9: parseFactsResponse never yields null and keeps types", () => {
  const NUMBER_FIELDS = [
    "workHoursThisMonth", "communityServiceHoursThisMonth", "workProgramHoursThisMonth",
    "combinedQualifyingHoursThisMonth", "monthlyIncome", "sixMonthAverageMonthlyIncome",
    "dependentChildAge", "ageYears", "consecutiveVerificationMonthsRequired",
    "renewalMonthsProvided",
  ];
  const BOOLEAN_FIELDS = [
    "educationEnrolledHalfTime", "isSeasonalWorker", "isFormerFosterYouth",
    "isAmericanIndianOrAlaskaNative", "isCaretakerOfChildUnder14",
    "isCaretakerOfDisabledIndividual", "isVeteranWithTotalDisabilityRating",
    "isMedicallyFragile", "isCompliantWithTANFWorkRequirements",
    "isMemberOfSNAPHousehold", "isExemptFromSNAPWorkRequirement",
    "isInDrugAlcoholTreatment", "isInmateOfPublicInstitution", "isPregnant",
    "isInPostpartumPeriod", "entitledToMedicarePartA", "enrolledInMedicarePartB",
    "isMandatoryCategoricallyNeedy", "wasInmateInPriorThreeMonths",
    "isInInpatientOrNursingCare", "hardshipExemptionRequested",
    "countyHasDisasterDeclarationOrHighUnemployment", "isOnExtendedMedicalTravel",
    "stateHasDictatedSpecificMonths",
  ];
  const STRING_FIELDS = ["caseId", "memberName"];

  const allFields = [...NUMBER_FIELDS, ...BOOLEAN_FIELDS, ...STRING_FIELDS, "verificationType"];
  const valueArb = fc.oneof(
    fc.constant(null),
    fc.constant(undefined),
    fc.string({ maxLength: 12 }),
    fc.integer({ min: -5, max: 500 }),
    fc.boolean()
  );
  const responseArb = fc.record(
    Object.fromEntries(allFields.map((f) => [f, valueArb])),
    { withDeletedKeys: true }
  ).map((rec) => JSON.stringify(rec));

  it("never throws; present fields are typed or undefined; never null", () => {
    fc.assert(
      fc.property(responseArb, (json) => {
        let facts: ReturnType<typeof parseFactsResponse> | null = null;
        expect(() => {
          facts = parseFactsResponse(json);
        }).not.toThrow();
        expect(facts).not.toBeNull();
        const f = facts as unknown as Record<string, unknown>;
        for (const key of allFields) {
          const v = f[key];
          expect(v).not.toBeNull();
          if (NUMBER_FIELDS.includes(key)) expect(["number", "undefined"]).toContain(typeof v);
          else if (BOOLEAN_FIELDS.includes(key)) expect(["boolean", "undefined"]).toContain(typeof v);
          else if (STRING_FIELDS.includes(key)) expect(["string", "undefined"]).toContain(typeof v);
          else {
            expect(v === undefined || v === "application" || v === "renewal").toBe(true);
          }
        }
      }),
      { numRuns: 100 }
    );
  });
});
