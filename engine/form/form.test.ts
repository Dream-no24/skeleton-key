import { describe, it, expect } from "vitest";
import { fillForm } from "./index.js";

describe("fillForm stub", () => {
  it("resolves to a non-empty Uint8Array for LA", async () => {
    const bytes = await fillForm({}, "LA");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("resolves to a non-empty Uint8Array for NE", async () => {
    const bytes = await fillForm({}, "NE");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("loads template bytes when provided", async () => {
    // Create a template PDF, then pass it through
    const template = await fillForm({}, "LA");
    const bytes = await fillForm({ caseId: "12345" }, "LA", template);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });
});
