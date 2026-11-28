import { describe, it, expect, vi } from "vitest";
import { onRequestPost } from "./ai.js";

type WorkersAiBinding = { run(model: string, input: unknown): Promise<unknown> };

interface Env {
  AI: WorkersAiBinding;
  MODEL_ID: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

function makeContext(
  body: unknown,
  aiResponse = "mock response text"
): PagesContext {
  return {
    request: new Request("https://example.com/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env: {
      AI: {
        run: vi.fn(async () => ({ response: aiResponse })),
      },
      MODEL_ID: "@cf/meta/llama-3.2-11b-vision-instruct",
    },
  };
}

describe("onRequestPost (Pages Function)", () => {
  it("routes 'explain' task to analyzeImage and returns { text }", async () => {
    const ctx = makeContext({
      task: "explain",
      imageBase64: "aGVsbG8=",
      mimeType: "image/jpeg",
    });

    const response = await onRequestPost(ctx);
    expect(response.status).toBe(200);

    const data = (await response.json()) as { text?: string };
    expect(typeof data.text).toBe("string");
    expect(data.text).toBe("mock response text");

    expect(ctx.env.AI.run).toHaveBeenCalledOnce();
    expect(ctx.env.AI.run).toHaveBeenCalledWith(
      "@cf/meta/llama-3.2-11b-vision-instruct",
      expect.objectContaining({
        image: "aGVsbG8=",
        prompt: expect.stringContaining("Explain this notice"),
      })
    );
  });

  it("routes 'facts' task to extractFacts and returns { text }", async () => {
    const ctx = makeContext({
      task: "facts",
      imageBase64: "aGVsbG8=",
      mimeType: "image/png",
    });

    const response = await onRequestPost(ctx);
    expect(response.status).toBe(200);

    const data = (await response.json()) as { text?: string };
    expect(typeof data.text).toBe("string");

    expect(ctx.env.AI.run).toHaveBeenCalledOnce();
  });

  it("returns 500 with { error } when AI throws", async () => {
    const ctx = makeContext({
      task: "explain",
      imageBase64: "aGVsbG8=",
      mimeType: "image/jpeg",
    });
    (ctx.env.AI.run as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("AI unavailable")
    );

    const response = await onRequestPost(ctx);
    expect(response.status).toBe(500);

    const data = (await response.json()) as { error?: string };
    expect(data.error).toBe("AI unavailable");
  });

  it("returns 500 for unknown task", async () => {
    const ctx = makeContext({
      task: "unknown",
      imageBase64: "aGVsbG8=",
      mimeType: "image/jpeg",
    });

    const response = await onRequestPost(ctx);
    expect(response.status).toBe(500);

    const data = (await response.json()) as { error?: string };
    expect(typeof data.error).toBe("string");
  });

  it("returns Content-Type: application/json header", async () => {
    const ctx = makeContext({
      task: "explain",
      imageBase64: "aGVsbG8=",
      mimeType: "image/jpeg",
    });

    const response = await onRequestPost(ctx);
    expect(response.headers.get("Content-Type")).toBe("application/json");
  });
});
