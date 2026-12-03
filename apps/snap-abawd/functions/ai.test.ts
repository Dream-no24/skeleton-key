import { describe, it, expect, vi } from "vitest";
import { onRequestPost } from "./ai.js";

function ctx(body: unknown, content = "mock text") {
  const run = vi.fn(async (_m: string, _i: unknown) => ({ choices: [{ message: { content } }] }));
  return {
    run,
    context: {
      request: new Request("https://example.com/ai", { method: "POST", body: JSON.stringify(body) }),
      env: { AI: { run }, MODEL_ID: "test-model" },
    },
  };
}

describe("snap /ai Pages Function", () => {
  it("explain returns { text } and uses the SNAP notice prompt", async () => {
    const { context, run } = ctx({ task: "explain", imageBase64: "aGk=", mimeType: "image/png" });
    const res = await onRequestPost(context);
    expect(res.status).toBe(200);
    expect(((await res.json()) as { text: string }).text).toBe("mock text");
    expect(JSON.stringify(run.mock.calls[0])).toContain("SNAP");
  });

  it("facts returns { text }", async () => {
    const { context } = ctx({ task: "facts", imageBase64: "aGk=", mimeType: "image/png" });
    const res = await onRequestPost(context);
    expect(res.status).toBe(200);
  });

  it("rejects an unknown task and bad JSON", async () => {
    const bad = await onRequestPost(ctx({ task: "x", imageBase64: "a", mimeType: "b" }).context);
    expect(bad.status).toBe(500);
    const res = await onRequestPost({
      request: new Request("https://example.com/ai", { method: "POST", body: "{nope" }),
      env: { AI: { run: async () => ({}) }, MODEL_ID: "m" },
    });
    expect(res.status).toBe(500);
  });
});
