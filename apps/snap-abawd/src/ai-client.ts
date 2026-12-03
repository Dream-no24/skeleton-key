/**
 * Client for this app's own /ai Pages Function, with a 20 s timeout and a
 * saved-reading fallback for bundled sample documents only.
 */

import { getCachedSampleText } from "./sample-cache.js";
import type { AiTask } from "./sample-cache.js";

export const AI_TIMEOUT_MS = 20_000;
export const SAVED_READING_NOTE =
  "Live reader busy, showing a saved reading of this sample.";

export interface AiResult {
  text: string;
  /** True when the text is a recorded reading of a bundled sample. */
  fromCache: boolean;
}

export interface AiRequest {
  task: AiTask;
  imageBase64: string;
  mimeType: string;
  /** File name of the bundled sample, when the input is one. */
  sampleFile?: string;
}

/** Live call. Throws an Error with a friendly message on any failure. */
async function fetchLive(
  req: AiRequest,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response: Response;
    try {
      // The only network call: this app's own Cloudflare Pages Function at /ai.
      response = await fetchImpl("/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: req.task,
          imageBase64: req.imageBase64,
          mimeType: req.mimeType,
        }),
        signal: controller.signal,
      });
    } catch {
      throw new Error(
        controller.signal.aborted
          ? "The reading service took too long. Please wait a moment and try again."
          : "We could not reach the reading service. Check your internet, then try again."
      );
    }
    let data: { text?: string; error?: string };
    try {
      data = (await response.json()) as { text?: string; error?: string };
    } catch {
      throw new Error(
        controller.signal.aborted
          ? "The reading service took too long. Please wait a moment and try again."
          : "The reading service did not answer. Please wait a moment and try again."
      );
    }
    if (!response.ok || typeof data.text !== "string") {
      throw new Error(
        data.error
          ? `The reading service said: ${data.error}`
          : "The reading service did not answer. Please try again."
      );
    }
    return data.text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask /ai. For a bundled sample, any failure falls back to the recorded text.
 * Real user files keep the friendly error.
 */
export async function requestAi(
  req: AiRequest,
  fetchImpl: typeof fetch = fetch,
  timeoutMs: number = AI_TIMEOUT_MS
): Promise<AiResult> {
  try {
    return { text: await fetchLive(req, fetchImpl, timeoutMs), fromCache: false };
  } catch (err) {
    const cached = req.sampleFile
      ? getCachedSampleText(req.sampleFile, req.task)
      : undefined;
    if (cached !== undefined) return { text: cached, fromCache: true };
    throw err;
  }
}
