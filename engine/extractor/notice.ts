import type { NoticeExplanation } from "../types.js";
import type { AIProvider, AIImageRequest } from "./ai-provider.js";
import { buildNoticePrompt } from "./prompts.js";

/**
 * Typed error thrown when the AI provider fails during notice extraction.
 */
export class ExtractionError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = "ExtractionError";
  }
}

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
 * Coerce a value to a string or null. Never undefined, never a throw.
 */
function coerceStringOrNull(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  if (typeof val === "string") return val.trim() === "" ? null : val;
  return String(val);
}

/**
 * Parse the raw model output into a NoticeExplanation.
 * Strips code fences, finds the first balanced `{...}`, coerces fields.
 * Missing or malformed values become null (never undefined, never a throw).
 * rawText is always the original raw string.
 */
export function parseNoticeResponse(raw: string): NoticeExplanation {
  // rawText is always the original input, regardless of parsing success
  const rawText = raw;

  // Strip code fences (```json ... ``` or ``` ... ```)
  const stripped = raw.replace(/```[a-z]*\n?/gi, "").trim();

  const jsonStr = extractFirstJsonObject(stripped);

  // Default all-null shape
  const defaults: NoticeExplanation = {
    request: "",
    deadlineDate: null,
    caseId: null,
    state: null,
    howToRespond: "",
    rawText,
  };

  if (!jsonStr) return defaults;

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    return defaults;
  }

  if (typeof parsed !== "object" || parsed === null) return defaults;

  const obj = parsed as Record<string, unknown>;

  return {
    request: coerceStringOrNull(obj["request"]) ?? "",
    deadlineDate: coerceStringOrNull(obj["deadlineDate"]),
    caseId: coerceStringOrNull(obj["caseId"]),
    state: coerceStringOrNull(obj["state"]),
    howToRespond: coerceStringOrNull(obj["howToRespond"]) ?? "",
    rawText,
  };
}

/**
 * Analyze a notice image and return a plain-language NoticeExplanation.
 * Throws ExtractionError on provider failure.
 */
export async function explainNotice(
  image: AIImageRequest,
  provider: AIProvider
): Promise<NoticeExplanation> {
  const req: AIImageRequest = {
    ...image,
    prompt: buildNoticePrompt(),
  };
  let raw: string;
  try {
    raw = await provider.analyzeImage(req);
  } catch (err) {
    throw new ExtractionError("Notice extraction failed", err);
  }
  return parseNoticeResponse(raw);
}
