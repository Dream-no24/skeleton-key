import { describe, it, expect, vi } from "vitest";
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

  it("strips code fences and parses the inner JSON", () => {
    const inner = JSON.stringify({ ageYears: 25, memberName: "Alex" });
    const raw = "```json\n" + inner + "\n```";
    const facts = parseFactsResponse(raw);
    expect(facts.ageYears).toBe(25);
    expect(facts.memberName).toBe("Alex");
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
