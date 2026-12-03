import { describe, expect, it } from "vitest";
import { requestAi, AI_TIMEOUT_MS } from "./ai-client.js";
import { getCachedSampleText } from "./sample-cache.js";

const base = { task: "explain" as const, imageBase64: "AAAA", mimeType: "image/png" };
const sample = { ...base, sampleFile: "sample-notice-la.png" };

const json = (status: number, body: unknown): typeof fetch =>
  (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

const hangUntilAbort: typeof fetch = ((_url: unknown, init?: RequestInit) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () =>
      reject(new DOMException("aborted", "AbortError"))
    );
  })) as typeof fetch;

describe("requestAi", () => {
  it("uses a 20 s timeout", () => {
    expect(AI_TIMEOUT_MS).toBe(20_000);
  });

  it("returns live text without fallback on success", async () => {
    const r = await requestAi(sample, json(200, { text: "live" }));
    expect(r).toEqual({ text: "live", fromCache: false });
  });

  it("falls back to the saved reading on 429 for a sample", async () => {
    const r = await requestAi(sample, json(429, { error: "quota" }));
    expect(r.fromCache).toBe(true);
    expect(r.text).toBe(getCachedSampleText("sample-notice-la.png", "explain"));
  });

  it("falls back on a network error for a sample", async () => {
    const r = await requestAi(sample, (async () => {
      throw new TypeError("network");
    }) as typeof fetch);
    expect(r.fromCache).toBe(true);
  });

  it("falls back on bad JSON for a sample", async () => {
    const r = await requestAi(
      sample,
      (async () => new Response("<html>", { status: 200 })) as typeof fetch
    );
    expect(r.fromCache).toBe(true);
  });

  it("falls back on timeout for a sample", async () => {
    const r = await requestAi(sample, hangUntilAbort, 20);
    expect(r.fromCache).toBe(true);
  });

  it("does not fall back for a non-sample file (429)", async () => {
    await expect(requestAi(base, json(429, {}))).rejects.toThrow(
      /reading service/
    );
  });

  it("does not fall back for a non-sample file (network error)", async () => {
    await expect(
      requestAi(base, (async () => {
        throw new TypeError("network");
      }) as typeof fetch)
    ).rejects.toThrow(/could not reach/);
  });

  it("gives a friendly error on timeout for a non-sample file", async () => {
    await expect(requestAi(base, hangUntilAbort, 20)).rejects.toThrow(/took too long/);
  });
});
