import type { AIProvider, AIImageRequest } from "./ai-provider.js";

/**
 * Type alias for the Cloudflare Workers AI binding handle.
 * Using a named type alias instead of inline `any` keeps the class fully typed.
 */
type WorkersAIHandle = {
  run(model: string, input: unknown): Promise<unknown>;
};

/**
 * Cloudflare Workers AI implementation of AIProvider.
 * The constructor receives the AI binding handle (injected by the Pages Function)
 * and the model ID (read from an environment variable — never hardcoded).
 */
export class CloudflareWorkersAIProvider implements AIProvider {
  constructor(
    private readonly ai: WorkersAIHandle,
    private readonly model: string
  ) {}

  async analyzeImage(req: AIImageRequest): Promise<string> {
    const result = await this.ai.run(this.model, {
      prompt: req.prompt,
      image: req.imageBase64,
    });
    return (result as { response: string }).response;
  }

  async extractFacts(req: AIImageRequest): Promise<string> {
    const result = await this.ai.run(this.model, {
      prompt: req.prompt,
      image: req.imageBase64,
    });
    return (result as { response: string }).response;
  }
}
