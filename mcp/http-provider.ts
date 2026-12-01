import type { AIProvider, AIImageRequest } from "../engine/extractor/ai-provider.js";

/**
 * AIProvider that talks to the app's own /api/ai Pages Function endpoint.
 * Used by the MCP server when the host sets NTD_AI_HTTP_URL (the URL of the
 * deployed Notice to Done app's AI route). No API keys — the endpoint applies
 * its own Workers AI binding.
 */
export class HttpAIProvider implements AIProvider {
  constructor(private readonly endpoint: string) {}

  private async call(req: AIImageRequest, task: "explain" | "facts"): Promise<string> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        task,
        imageBase64: req.imageBase64,
        mimeType: req.mimeType ?? "image/jpeg",
      }),
    });
    if (!response.ok) {
      throw new Error(`AI endpoint returned ${response.status}`);
    }
    const data = (await response.json()) as { text?: string; error?: string };
    if (typeof data.text !== "string") {
      throw new Error(data.error ?? "AI endpoint returned no text");
    }
    return data.text;
  }

  async analyzeImage(req: AIImageRequest): Promise<string> {
    return this.call(req, "explain");
  }

  async extractFacts(req: AIImageRequest): Promise<string> {
    return this.call(req, "facts");
  }
}

/** Build the provider from the host environment, or undefined when unset. */
export function providerFromEnv(env: Record<string, string | undefined>): AIProvider | undefined {
  const url = env["NTD_AI_HTTP_URL"];
  if (!url) return undefined;
  return new HttpAIProvider(url);
}
