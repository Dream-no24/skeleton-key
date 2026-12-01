import type { AIProvider, AIImageRequest } from "./ai-provider.js";

/**
 * Type alias for the Cloudflare Workers AI binding handle.
 * Using a named type alias instead of inline `any` keeps the class fully typed.
 */
type WorkersAIHandle = {
  run(model: string, input: unknown): Promise<unknown>;
};

/** Shape of a chat completion returned by Workers AI text models. */
interface ChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}

/**
 * Strip a code fence that wraps the ENTIRE response (```json\n...\n```).
 * Inner fences or unfenced text are returned untouched.
 */
export function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = /^```[a-zA-Z0-9]*\s*\n([\s\S]*?)\n?```$/.exec(trimmed);
  return match ? (match[1] ?? "").trim() : trimmed;
}

/** Read choices[0].message.content as a string, handling array content parts. */
function readContent(result: unknown): string {
  const response = result as ChatCompletionResponse;
  const content = response?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("");
  }
  return "";
}

/**
 * Cloudflare Workers AI implementation of AIProvider.
 * The constructor receives the AI binding handle (injected by the Pages Function)
 * and the model ID (read from an environment variable — never hardcoded).
 *
 * Per docs/ai-model-probe.md: models are called with the chat `messages` format
 * carrying an `image_url` data URL (not `{prompt, image}`), and responses arrive
 * as `choices[0].message.content`, often wrapped in ``` fences that must be
 * stripped before JSON.parse.
 */
export class CloudflareWorkersAIProvider implements AIProvider {
  constructor(
    private readonly ai: WorkersAIHandle,
    private readonly model: string
  ) {}

  private async runChat(req: AIImageRequest): Promise<string> {
    const dataUrl = `data:${req.mimeType ?? "image/jpeg"};base64,${req.imageBase64}`;
    const result = await this.ai.run(this.model, {
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: req.prompt },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      ...(req.maxTokens !== undefined ? { max_tokens: req.maxTokens } : {}),
    });
    return stripCodeFences(readContent(result));
  }

  async analyzeImage(req: AIImageRequest): Promise<string> {
    return this.runChat(req);
  }

  async extractFacts(req: AIImageRequest): Promise<string> {
    return this.runChat(req);
  }
}
