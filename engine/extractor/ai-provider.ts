/**
 * AIProvider adapter interface.
 * All AI calls go through this interface so the underlying model can be
 * changed without touching app or rule code.
 */

export interface AIMessagePart {
  type: "text";
  text: string;
}

export interface AIImageRequest {
  /** Base64-encoded image bytes (JPEG/PNG). */
  imageBase64: string;
  /** Fully-rendered prompt, produced by engine/extractor/prompts.ts. */
  prompt: string;
  /** MIME type of the image; defaults to image/jpeg when building the data URL. */
  mimeType?: string;
  /** Optional max output tokens; provider applies its own default. */
  maxTokens?: number;
}

export interface AIProvider {
  /**
   * Analyze an image with a text prompt and return the model's text output.
   * Implementations MUST NOT parse, validate, or reinterpret the model's
   * answer — they return raw text. Parsing is the Extractor's job.
   */
  analyzeImage(req: AIImageRequest): Promise<string>;

  /**
   * Ask the model to extract structured fields from a document image.
   * Returns the raw text; the Extractor parses it into Facts. The provider
   * never returns a Decision and never sets Facts fields itself.
   */
  extractFacts(req: AIImageRequest): Promise<string>;
}
