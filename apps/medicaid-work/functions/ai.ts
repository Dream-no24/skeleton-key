import { CloudflareWorkersAIProvider } from "../../../engine/extractor/workers-ai.js";
import type { AIImageRequest } from "../../../engine/extractor/ai-provider.js";

/**
 * The single Cloudflare Pages Function.
 * Proxies AI calls to the Workers AI binding (env.AI).
 * No API keys in source — model ID comes from context.env.MODEL_ID
 * (set in the Cloudflare dashboard only).
 */

type WorkersAiBinding = { run(model: string, input: unknown): Promise<unknown> };

interface Env {
  AI: WorkersAiBinding;
  MODEL_ID: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

interface AiRequestBody {
  task: string;
  imageBase64: string;
  mimeType: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export const onRequestPost = async (
  context: PagesContext
): Promise<Response> => {
  let body: AiRequestBody;
  try {
    body = (await context.request.json()) as AiRequestBody;
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 500);
  }

  if (
    typeof body.task !== "string" ||
    typeof body.imageBase64 !== "string" ||
    typeof body.mimeType !== "string"
  ) {
    return jsonResponse(
      { error: "task, imageBase64, and mimeType are required strings" },
      500
    );
  }

  if (body.task !== "explain" && body.task !== "facts") {
    return jsonResponse(
      { error: "task must be 'explain' or 'facts'" },
      500
    );
  }

  try {
    const provider = new CloudflareWorkersAIProvider(
      context.env.AI,
      context.env.MODEL_ID
    );

    const req: AIImageRequest = {
      imageBase64: body.imageBase64,
      prompt:
        body.task === "explain"
          ? "Explain this notice in plain language at a 6th-grade reading level. Keep every sentence at 20 words or fewer. Identify what the agency is asking for, the deadline date, the case ID, and the state. Return your answer as a JSON object with keys: request, deadlineDate, caseId, state, howToRespond."
          : "Extract the facts from this document image. Return only a JSON object with these keys, using null for any value you cannot read: workHoursThisMonth, communityServiceHoursThisMonth, workProgramHoursThisMonth, educationEnrolledHalfTime, combinedQualifyingHoursThisMonth, monthlyIncome, isSeasonalWorker, sixMonthAverageMonthlyIncome, caseId, memberName.",
    };

    const text =
      body.task === "explain"
        ? await provider.analyzeImage(req)
        : await provider.extractFacts(req);

    return jsonResponse({ text });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return jsonResponse({ error: message }, 500);
  }
};
