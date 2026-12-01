import { describe, it, expect, vi } from "vitest";
import {
  handleCheckEligibility,
  handleExplainNotice,
  handleFillForm,
  validateFacts,
} from "./tools.js";
import type { AIProvider } from "../engine/extractor/ai-provider.js";
import type { Decision } from "../engine/types.js";

describe("check_eligibility", () => {
  it("returns a Decision for valid Facts", async () => {
    const result = await handleCheckEligibility({ workHoursThisMonth: 80 });
    expect(result.isError).toBeUndefined();
    const decision = JSON.parse(result.content[0]!.text) as Decision;
    expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(decision.status);
    expect(decision.reasons.length).toBeGreaterThan(0);
    expect(decision.reasons[0]!.source.length).toBeGreaterThan(0);
  });

  it("rejects a wrong-typed field with a structured error", async () => {
    const result = await handleCheckEligibility({
      workHoursThisMonth: "ninety",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain(
      "facts.workHoursThisMonth must be a number when provided"
    );
  });

  it("drops unknown keys without error", async () => {
    const result = await handleCheckEligibility({
      workHoursThisMonth: 90,
      hackerField: true,
    });
    expect(result.isError).toBeUndefined();
  });

  it("rejects non-object input", async () => {
    const result = await handleCheckEligibility("nope");
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("facts must be an object");
  });

  it("rejects a bad verificationType", async () => {
    const result = await handleCheckEligibility({ verificationType: "maybe" });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain(
      'facts.verificationType must be "application" or "renewal"'
    );
  });
});

describe("explain_notice", () => {
  const mockProvider: AIProvider = {
    analyzeImage: vi.fn(async () =>
      JSON.stringify({
        request: "Send proof of work hours.",
        deadlineDate: "2026-12-24",
        caseId: "12345",
        state: "LA",
        howToRespond: "Mail or upload the form.",
        rawText: "...",
      })
    ),
    extractFacts: vi.fn(async () => "{}"),
  };

  it("returns a NoticeExplanation with a mocked provider", async () => {
    const result = await handleExplainNotice(
      { imageBase64: "aGVsbG8=", mimeType: "image/png" },
      mockProvider
    );
    expect(result.isError).toBeUndefined();
    const explanation = JSON.parse(result.content[0]!.text);
    expect(explanation.request).toBe("Send proof of work hours.");
    expect(explanation.deadlineDate).toBe("2026-12-24");
    expect(explanation.state).toBe("LA");
    expect(typeof explanation.rawText).toBe("string");
  });

  it("rejects a missing imageBase64", async () => {
    const result = await handleExplainNotice({}, mockProvider);
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("imageBase64 must be a string");
  });

  it("returns a structured error when no provider is configured", async () => {
    const result = await handleExplainNotice({ imageBase64: "aGVsbG8=" }, undefined);
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("No vision provider configured");
  });

  it("returns a structured error when the provider throws", async () => {
    const failing: AIProvider = {
      analyzeImage: vi.fn(async () => {
        throw new Error("vision down");
      }),
      extractFacts: vi.fn(async () => {
        throw new Error("vision down");
      }),
    };
    const result = await handleExplainNotice({ imageBase64: "aGVsbG8=" }, failing);
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("explain_notice failed");
  });
});

describe("fill_form", () => {
  it("returns a non-empty pdfBase64 for a minimal valid LA input", async () => {
    const result = await handleFillForm({ state: "LA", facts: {} });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]!.text) as { pdfBase64: string };
    expect(typeof payload.pdfBase64).toBe("string");
    expect(payload.pdfBase64.length).toBeGreaterThan(100);
  });

  it("returns a non-empty pdfBase64 for NE with a declaration date", async () => {
    const result = await handleFillForm({
      state: "NE",
      facts: { caseId: "C-7", memberName: "Alex Doe" },
      declarationDate: "2027-03-15",
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]!.text) as { pdfBase64: string };
    expect(payload.pdfBase64.length).toBeGreaterThan(100);
  });

  it("rejects an unsupported state with a structured error", async () => {
    const result = await handleFillForm({ state: "XX", facts: {} });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('state must be "LA" or "NE"');
  });

  it("rejects wrong-typed facts fields", async () => {
    const result = await handleFillForm({
      state: "LA",
      facts: { ageYears: "thirty" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("facts.ageYears must be a number");
  });
});

describe("validateFacts", () => {
  it("accepts null and undefined input as empty facts", () => {
    expect(validateFacts(null)).toEqual({ ok: true, value: {} });
    expect(validateFacts(undefined)).toEqual({ ok: true, value: {} });
  });

  it("accepts booleans and numbers of the right type", () => {
    const result = validateFacts({ isPregnant: true, ageYears: 30 });
    expect(result).toEqual({ ok: true, value: { isPregnant: true, ageYears: 30 } });
  });

  it("treats null field values as absent", () => {
    const result = validateFacts({ ageYears: null, workHoursThisMonth: 10 });
    expect(result).toEqual({ ok: true, value: { workHoursThisMonth: 10 } });
  });
});
