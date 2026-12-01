import { describe, it, expect, vi } from "vitest";
import * as fc from "fast-check";
import { parseNoticeResponse, explainNotice, ExtractionError } from "./notice.js";
import type { AIProvider, AIImageRequest } from "./ai-provider.js";

describe("parseNoticeResponse", () => {
  it("parses valid JSON and returns expected shape", () => {
    const raw = JSON.stringify({
      request: "Send proof of work by Jan 15.",
      deadlineDate: "2027-01-15",
      caseId: "123456",
      state: "LA",
      howToRespond: "Mail the form or go online.",
      rawText: "some text",
    });
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("Send proof of work by Jan 15.");
    expect(result.deadlineDate).toBe("2027-01-15");
    expect(result.caseId).toBe("123456");
    expect(result.state).toBe("LA");
    expect(result.howToRespond).toBe("Mail the form or go online.");
    // rawText is always the original raw string
    expect(result.rawText).toBe(raw);
  });

  it("salvages fields from a truncated JSON output (token-limit cutoff)", () => {
    const raw =
      '{"request": "x", "deadlineDate": "2026-12-24", "caseId": "SAMPLE-4471-23", "state": "LA", "rawText": "SAMPLE DOC...';
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("x");
    expect(result.deadlineDate).toBe("2026-12-24");
    expect(result.caseId).toBe("SAMPLE-4471-23");
    expect(result.state).toBe("LA");
    expect(result.howToRespond).toBe("");
    expect(result.rawText).toBe(raw);
  });

  it("salvages fields from a truncated fenced JSON output", () => {
    const raw =
      '```json\n{"request": "Send proof of work hours.", "deadlineDate": "2026-12-24", "caseId": "SAMPLE-4471-23", "state": "LA", "howToResp';
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("Send proof of work hours.");
    expect(result.deadlineDate).toBe("2026-12-24");
    expect(result.caseId).toBe("SAMPLE-4471-23");
    expect(result.state).toBe("LA");
    // howToRespond was cut off mid-string: dropped, not half-kept
    expect(result.howToRespond).toBe("");
  });

  it("returns all-null/empty shape (without throwing) for malformed JSON", () => {
    const raw = "not json at all !!!";
    const result = parseNoticeResponse(raw);
    expect(() => parseNoticeResponse(raw)).not.toThrow();
    expect(result.deadlineDate).toBeNull();
    expect(result.caseId).toBeNull();
    expect(result.state).toBeNull();
    expect(result.rawText).toBe(raw);
  });

  it("strips code fences before parsing", () => {
    const inner = JSON.stringify({
      request: "Do the thing.",
      deadlineDate: null,
      caseId: null,
      state: "NE",
      howToRespond: "Call us.",
    });
    const raw = "```json\n" + inner + "\n```";
    const result = parseNoticeResponse(raw);
    expect(result.state).toBe("NE");
    expect(result.request).toBe("Do the thing.");
  });

  it("unwraps a double-encoded JSON string (model returned a quoted string)", () => {
    const inner = JSON.stringify({
      request: "Send proof of work hours.",
      deadlineDate: "2026-12-24",
      caseId: "SAMPLE-4471-23",
      state: "LA",
      howToRespond: "Mail, fax, or bring the form in.",
    });
    const raw = JSON.stringify(inner); // the whole output is a quoted string
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("Send proof of work hours.");
    expect(result.deadlineDate).toBe("2026-12-24");
    expect(result.caseId).toBe("SAMPLE-4471-23");
    expect(result.state).toBe("LA");
  });

  it("unwraps a fenced, double-encoded JSON string", () => {
    const inner = JSON.stringify({
      request: "Send proof.",
      deadlineDate: "2026-12-24",
      caseId: "SAMPLE-4471-23",
      state: "LA",
      howToRespond: "Mail it.",
    });
    const raw = "```json\n" + JSON.stringify(inner) + "\n```";
    const result = parseNoticeResponse(raw);
    expect(result.deadlineDate).toBe("2026-12-24");
    expect(result.caseId).toBe("SAMPLE-4471-23");
  });

  it("sets rawText to original raw string even on bad input", () => {
    const raw = "{}garbage";
    const result = parseNoticeResponse(raw);
    expect(result.rawText).toBe(raw);
  });

  it("handles partial JSON gracefully — missing fields become null", () => {
    const raw = JSON.stringify({ request: "Do something.", state: null });
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("Do something.");
    expect(result.deadlineDate).toBeNull();
    expect(result.caseId).toBeNull();
    expect(result.state).toBeNull();
  });

  it("extracts JSON from surrounding prose", () => {
    const raw =
      'Here is the result: {"request":"File by Friday.","deadlineDate":"2027-03-01","caseId":"999","state":"LA","howToRespond":"Go online.","rawText":""} Done.';
    const result = parseNoticeResponse(raw);
    expect(result.request).toBe("File by Friday.");
    expect(result.deadlineDate).toBe("2027-03-01");
  });
});

describe("explainNotice", () => {
  it("calls analyzeImage with the notice prompt and returns parsed result", async () => {
    const mockRaw = JSON.stringify({
      request: "Submit your hours.",
      deadlineDate: "2027-02-01",
      caseId: "ABC123",
      state: "LA",
      howToRespond: "Use the portal.",
    });

    const mockProvider: AIProvider = {
      analyzeImage: vi.fn().mockResolvedValue(mockRaw),
      extractFacts: vi.fn(),
    };

    const req: AIImageRequest = {
      imageBase64: "base64data",
      prompt: "", // will be overwritten
    };

    const result = await explainNotice(req, mockProvider);
    expect(mockProvider.analyzeImage).toHaveBeenCalledOnce();
    expect(result.caseId).toBe("ABC123");
    expect(result.state).toBe("LA");
  });

  it("throws ExtractionError when provider fails", async () => {
    const mockProvider: AIProvider = {
      analyzeImage: vi.fn().mockRejectedValue(new Error("network error")),
      extractFacts: vi.fn(),
    };
    const req: AIImageRequest = { imageBase64: "x", prompt: "" };
    await expect(explainNotice(req, mockProvider)).rejects.toBeInstanceOf(
      ExtractionError
    );
  });
});

// Feature: notice-engine-medicaid, Property 8: Notice parsing complete shape
describe("Property 8: parseNoticeResponse always yields a complete shape", () => {
  it("never throws and always returns all six keys for any string", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 200 }), (raw) => {
        let result: ReturnType<typeof parseNoticeResponse> | null = null;
        expect(() => {
          result = parseNoticeResponse(raw);
        }).not.toThrow();
        expect(result).not.toBeNull();
        const parsed = result as unknown as Record<string, unknown>;
        const keys = Object.keys(parsed);
        for (const key of [
          "request",
          "deadlineDate",
          "caseId",
          "state",
          "howToRespond",
          "rawText",
        ]) {
          expect(keys).toContain(key);
        }
        // rawText is always the original raw string
        expect(parsed["rawText"]).toBe(raw);
      }),
      { numRuns: 100 }
    );
  });
});
