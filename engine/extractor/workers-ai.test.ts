import { describe, it, expect, vi } from "vitest";
import { CloudflareWorkersAIProvider, stripCodeFences } from "./workers-ai.js";
import type { AIImageRequest } from "./ai-provider.js";

/** Build a mock AI handle that returns the given chat completion content. */
function makeMockHandle(content: string) {
  return {
    run: vi.fn(async (_model: string, _input: unknown) => ({
      choices: [{ message: { content } }],
    })),
  };
}

const TEST_MODEL = "@cf/mistralai/mistral-small-3.1-24b-instruct";

const sampleReq: AIImageRequest = {
  imageBase64: "aGVsbG8=", // base64 "hello"
  prompt: "Explain this notice.",
  mimeType: "image/png",
};

/** The chat input shape every method must send (probe finding, 2026-11-29). */
function expectedInput(req: AIImageRequest) {
  return {
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: req.prompt },
          {
            type: "image_url",
            image_url: { url: `data:${req.mimeType};base64,${req.imageBase64}` },
          },
        ],
      },
    ],
  };
}

describe("CloudflareWorkersAIProvider", () => {
  describe("analyzeImage()", () => {
    it("calls ai.run with the chat messages format and image_url data URL", async () => {
      const handle = makeMockHandle("This is a Medicaid notice.");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      const result = await provider.analyzeImage(sampleReq);

      expect(handle.run).toHaveBeenCalledOnce();
      expect(handle.run).toHaveBeenCalledWith(TEST_MODEL, expectedInput(sampleReq));
      expect(result).toBe("This is a Medicaid notice.");
    });

    it("forwards the prompt from the request", async () => {
      const handle = makeMockHandle("response text");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      await provider.analyzeImage({ ...sampleReq, prompt: "Custom prompt" });

      const input = handle.run.mock.calls[0]?.[1] as ReturnType<typeof expectedInput>;
      expect(input.messages[0]?.content[0]).toEqual({
        type: "text",
        text: "Custom prompt",
      });
    });

    it("reads choices[0].message.content and returns a string", async () => {
      const handle = makeMockHandle("plain text");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.analyzeImage(sampleReq);
      expect(typeof result).toBe("string");
      expect(result).toBe("plain text");
    });

    it("joins array content parts into a single string", async () => {
      const handle = {
        run: vi.fn(async () => ({
          choices: [
            {
              message: {
                content: [
                  { type: "text", text: "Part one. " },
                  { type: "text", text: "Part two." },
                ],
              },
            },
          ],
        })),
      };
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.analyzeImage(sampleReq);
      expect(result).toBe("Part one. Part two.");
    });

    it("strips a code fence wrapping the whole answer", async () => {
      const handle = makeMockHandle(
        '```json\n{"workHoursThisMonth": 90}\n```'
      );
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.analyzeImage(sampleReq);
      expect(result).toBe('{"workHoursThisMonth": 90}');
    });

    it("keeps inner text when no full fence wraps the answer", async () => {
      const handle = makeMockHandle("Use `code` inside this answer.");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.analyzeImage(sampleReq);
      expect(result).toBe("Use `code` inside this answer.");
    });
  });

  describe("extractFacts()", () => {
    it("calls ai.run with the chat messages format and returns the content", async () => {
      const handle = makeMockHandle('{"workHoursThisMonth": 90}');
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);

      const result = await provider.extractFacts(sampleReq);

      expect(handle.run).toHaveBeenCalledOnce();
      expect(handle.run).toHaveBeenCalledWith(TEST_MODEL, expectedInput(sampleReq));
      expect(result).toBe('{"workHoursThisMonth": 90}');
    });

    it("strips fences so the result is parseable JSON", async () => {
      const handle = makeMockHandle("```\n{\"caseId\": \"A-1\"}\n```");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const result = await provider.extractFacts(sampleReq);
      expect(JSON.parse(result)).toEqual({ caseId: "A-1" });
    });

    it("defaults the data URL MIME type to image/jpeg when omitted", async () => {
      const handle = makeMockHandle("ok");
      const provider = new CloudflareWorkersAIProvider(handle, TEST_MODEL);
      const req: AIImageRequest = { imageBase64: "aGVsbG8=", prompt: "p" };
      await provider.extractFacts(req);
      const input = handle.run.mock.calls[0]?.[1] as {
        messages: Array<{ content: Array<{ image_url?: { url: string } }> }>;
      };
      expect(input.messages[0]?.content[1]?.image_url?.url).toBe(
        "data:image/jpeg;base64,aGVsbG8="
      );
    });
  });

  describe("stripCodeFences()", () => {
    it("removes ```json fences", () => {
      expect(stripCodeFences('```json\n{"a":1}\n```')).toBe('{"a":1}');
    });
    it("removes bare ``` fences", () => {
      expect(stripCodeFences("```\nhello\n```")).toBe("hello");
    });
    it("returns unfenced text unchanged (trimmed)", () => {
      expect(stripCodeFences("  hello  ")).toBe("hello");
    });
  });
});
