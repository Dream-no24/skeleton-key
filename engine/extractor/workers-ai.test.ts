import { describe, it, expect, vi } from "vitest";
import { CloudflareWorkersAIProvider } from "./workers-ai.js";
import type { AIImageRequest } from "./ai-provider.js";

/** Build a mock AI handle that returns the given response string. */
function makeMockHandle(response: string) {
  return {
    run: vi.fn(async (_model: string, _input: unknown) => ({ response })),
  };
}

const TEST_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

const sampleReq: AIImageRequest = {
  imageBase64: "aGVsbG8=", // base64 "hello"
  prompt: "Explain this notice.",
};

describe("CloudflareWorkersAIProvider", () => {
  describe("analyzeImage()", () => {
    it("calls ai.run with the model and returns the response string", async () => {
      const handle = makeMockHandle("This is a Medicaid notice.");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      const result = await provider.analyzeImage(sampleReq);

      expect(handle.run).toHaveBeenCalledOnce();
      expect(handle.run).toHaveBeenCalledWith(TEST_MODEL, {
        prompt: sampleReq.prompt,
        image: sampleReq.imageBase64,
      });
      expect(result).toBe("This is a Medicaid notice.");
    });

    it("forwards the prompt from the request", async () => {
      const handle = makeMockHandle("response text");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      await provider.analyzeImage({ ...sampleReq, prompt: "Custom prompt" });

      const callArg = handle.run.mock.calls[0]?.[1] as { prompt: string };
      expect(callArg.prompt).toBe("Custom prompt");
    });

    it("returns a string (not an object)", async () => {
      const handle = makeMockHandle("plain text");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.analyzeImage(sampleReq);
      expect(typeof result).toBe("string");
    });
  });

  describe("extractFacts()", () => {
    it("calls ai.run with the model and returns the response string", async () => {
      const handle = makeMockHandle('{"workHoursThisMonth": 90}');
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      const result = await provider.extractFacts(sampleReq);

      expect(handle.run).toHaveBeenCalledOnce();
      expect(handle.run).toHaveBeenCalledWith(TEST_MODEL, {
        prompt: sampleReq.prompt,
        image: sampleReq.imageBase64,
      });
      expect(result).toBe('{"workHoursThisMonth": 90}');
    });

    it("returns a string (not an object)", async () => {
      const handle = makeMockHandle("facts text");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.extractFacts(sampleReq);
      expect(typeof result).toBe("string");
    });
  });
});
