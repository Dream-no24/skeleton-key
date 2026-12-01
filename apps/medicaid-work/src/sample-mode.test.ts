import { describe, it, expect, vi } from "vitest";
import {
  SAMPLE_DOCS,
  isSampleMode,
  makeSampleModeGuard,
  gateFileInput,
} from "./sample-mode.js";
import type { SampleDoc } from "./sample-mode.js";

describe("isSampleMode", () => {
  it("is true only when the flag is set", () => {
    expect(isSampleMode({ __SAMPLE_MODE__: true })).toBe(true);
    expect(isSampleMode({})).toBe(false);
    expect(isSampleMode({ __SAMPLE_MODE__: false })).toBe(false);
  });
});

describe("makeSampleModeGuard", () => {
  it("blocks a DataTransfer drop with a non-sample file when active", () => {
    const guard = makeSampleModeGuard(() => true);
    const fakeFile = { name: "real-notice.jpg", size: 5000 };
    const evt = {
      preventDefault: vi.fn(),
      dataTransfer: { files: [fakeFile] },
    };
    guard(evt);
    expect(evt.preventDefault).toHaveBeenCalledOnce();
  });

  it("also blocks paste events when active", () => {
    const guard = makeSampleModeGuard(() => true);
    const evt = {
      preventDefault: vi.fn(),
      clipboardData: { files: [{}] },
    };
    guard(evt);
    expect(evt.preventDefault).toHaveBeenCalledOnce();
  });

  it("does nothing when Sample_Mode is off", () => {
    const guard = makeSampleModeGuard(() => false);
    const evt = { preventDefault: vi.fn(), dataTransfer: { files: [{}] } };
    guard(evt);
    expect(evt.preventDefault).not.toHaveBeenCalled();
  });
});

/** Minimal fake input element sufficient for gateFileInput. */
function fakeInput() {
  const listeners: Record<string, Array<(e: unknown) => void>> = {};
  const siblings: unknown[] = [];
  return {
    style: {} as Record<string, string>,
    disabled: false,
    addEventListener(type: string, fn: (e: unknown) => void) {
      (listeners[type] ??= []).push(fn);
    },
    dispatch(type: string, e: unknown) {
      for (const fn of listeners[type] ?? []) fn(e);
    },
    insertAdjacentElement(_pos: string, el: unknown) {
      siblings.push(el);
      return el as Element;
    },
    siblings,
  };
}

function fakeHost() {
  const created: unknown[] = [];
  return {
    createElement() {
      const el = {
        className: "",
        value: "",
        textContent: "",
        children: [] as unknown[],
        addEventListener: vi.fn(),
        appendChild(child: unknown) {
          (this as { children: unknown[] }).children.push(child);
          return child;
        },
        insertAdjacentElement: vi.fn(),
      };
      created.push(el);
      return el;
    },
    createTextNode(text: string) {
      return { text };
    },
    getElementById: () => null,
    created,
  };
}

describe("gateFileInput", () => {
  const doc: SampleDoc = SAMPLE_DOCS[0]!;

  it("blocks drops on the input while Sample_Mode is active", () => {
    const input = fakeInput();
    // Force sample mode for this test (kept active during the dispatch too).
    (globalThis as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__ = true;
    try {
      gateFileInput(input as unknown as HTMLInputElement, () => {}, fakeHost() as never);

      const evt = { preventDefault: vi.fn(), dataTransfer: { files: [{ name: "x.png" }] } };
      input.dispatch("drop", evt);
      expect(evt.preventDefault).toHaveBeenCalledOnce();

      const dragEvt = { preventDefault: vi.fn(), dataTransfer: { files: [] } };
      input.dispatch("dragover", dragEvt);
      expect(dragEvt.preventDefault).toHaveBeenCalledOnce();
    } finally {
      delete (globalThis as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__;
    }
  });

  it("disables the input and inserts the sample select + warning label", () => {
    const input = fakeInput();
    const host = fakeHost();
    (globalThis as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__ = true;
    try {
      gateFileInput(input as unknown as HTMLInputElement, () => {}, host as never);
    } finally {
      delete (globalThis as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__;
    }
    expect(input.disabled).toBe(true);
    expect(input.style.display).toBe("none");
    // the warning label was inserted right after the input
    expect(input.siblings.length).toBe(1);
    // the select (last created element) holds a placeholder + one option per sample doc
    const select = host.created.find(
      (el) => (el as { className: string }).className === "sample-select"
    ) as unknown as { children: unknown[]; className: string } | undefined;
    expect(select!.className).toBe("sample-select");
    expect(select!.children.length).toBe(1 + SAMPLE_DOCS.length);
  });

  it("leaves the input untouched when Sample_Mode is off", () => {
    const input = fakeInput();
    gateFileInput(input as unknown as HTMLInputElement, () => {}, fakeHost() as never);
    expect(input.disabled).toBe(false);
    expect(input.siblings.length).toBe(0);
  });

  it("every sample doc has a file name and a kind", () => {
    for (const d of SAMPLE_DOCS) {
      expect(d.file).toMatch(/^sample-.*\.png$/);
      expect(["notice", "proof"]).toContain(d.kind);
    }
    expect(doc).toBeDefined();
  });
});
