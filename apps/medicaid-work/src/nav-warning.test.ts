import { describe, it, expect, vi } from "vitest";
import { createNavWarning, NAV_WARNING_MESSAGE } from "./nav-warning.js";

describe("createNavWarning", () => {
  it("sets event.returnValue before the download is marked complete", () => {
    const warning = createNavWarning();
    const evt = { preventDefault: vi.fn(), returnValue: "" };
    warning.handler(evt);
    expect(evt.preventDefault).toHaveBeenCalledOnce();
    expect(evt.returnValue).toBe(NAV_WARNING_MESSAGE);
  });

  it("stops warning once the download is marked complete", () => {
    const warning = createNavWarning();
    warning.markDownloaded();
    expect(warning.isDownloaded()).toBe(true);
    const evt = { preventDefault: vi.fn(), returnValue: "" };
    warning.handler(evt);
    expect(evt.preventDefault).not.toHaveBeenCalled();
    expect(evt.returnValue).toBe("");
  });

  it("starts not-downloaded", () => {
    expect(createNavWarning().isDownloaded()).toBe(false);
  });
});
