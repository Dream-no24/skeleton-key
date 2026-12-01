// @vitest-environment jsdom
/**
 * Full-flow jsdom test for the sample-documents path.
 *
 * Covers the deployed bug: clicking "Try with sample documents" must open the
 * sample sheet, and picking samples must drive all 5 steps — notice explain
 * via POST /ai, facts for both pay stubs via POST /ai, evaluate, the filled LA
 * form (template PDF served from the app), routes, and .ics reminders.
 * Also covers: a failing /ai call shows a clear on-page error.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

const appDir = "apps/medicaid-work/";

const NOTICE_TEXT = JSON.stringify({
  request: "Send proof of your work hours for this month.",
  deadlineDate: "2027-01-15",
  caseId: "LA-100234",
  state: "LA",
  howToRespond: "Mail, fax, or bring the form to your Medicaid office.",
});

const PAYSTUB_TEXTS = [
  JSON.stringify({
    workHoursThisMonth: 44,
    monthlyIncome: 900,
    memberName: "Maria Lopez",
    ageYears: 33,
  }),
  JSON.stringify({
    workHoursThisMonth: 40,
    monthlyIncome: 850,
  }),
];

function templateArrayBuffer(): ArrayBuffer {
  const buf = readFileSync(`${appDir}../../docs/sources/la-verification-form.pdf`);
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(buf);
  return ab;
}

/** Minimal Response-like stub (jsdom has no fetch). */
interface StubResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  blob(): Promise<Blob>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

let aiMode: "ok" | "fail" = "ok";
let aiCalls: Array<{ task: string; imageBase64: string; mimeType: string }> = [];
let factsCall = 0;

function aiResponse(): StubResponse {
  const last = aiCalls[aiCalls.length - 1]!;
  if (last.task === "explain") {
    return { ok: true, status: 200, json: async () => ({ text: NOTICE_TEXT }) } as StubResponse;
  }
  const text = PAYSTUB_TEXTS[Math.min(factsCall++, PAYSTUB_TEXTS.length - 1)]!;
  return { ok: true, status: 200, json: async () => ({ text }) } as StubResponse;
}

async function fetchStub(
  input: unknown,
  init?: { body?: string }
): Promise<StubResponse> {
  const url = String(input);
  if (url === "/ai") {
    aiCalls.push(JSON.parse(init?.body ?? "{}"));
    if (aiMode === "fail") {
      return {
        ok: false,
        status: 500,
        json: async () => ({ error: "The AI binding is not configured." }),
      } as StubResponse;
    }
    return aiResponse();
  }
  if (url.startsWith("/samples/")) {
    return {
      ok: true,
      status: 200,
      blob: async () => new Blob(["fake-png"], { type: "image/png" }),
    } as StubResponse;
  }
  if (url === "/forms/la-verification-form.pdf") {
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => templateArrayBuffer(),
    } as StubResponse;
  }
  throw new Error(`unexpected fetch: ${url}`);
}

const flush = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function $(id: string): HTMLElement {
  return document.getElementById(id) as HTMLElement;
}

function activeStep(): string {
  const el = document.querySelector<HTMLElement>(".step.active");
  return el ? el.id : "(none)";
}

function sampleButton(label: string): HTMLButtonElement {
  const btn = Array.from(
    document.querySelectorAll<HTMLButtonElement>("#sample-list button")
  ).find((b) => b.textContent === label);
  if (!btn) throw new Error(`sample button not found: ${label}`);
  return btn;
}

beforeAll(async () => {
  // Load the real page body (public/index.html) into jsdom.
  const html = readFileSync(`${appDir}public/index.html`, "utf8");
  const body = html.match(/<body>([\s\S]*)<\/body>/)![1]!;
  document.body.innerHTML = body;

  // Public demo flag (normally set by the inline script in index.html).
  (window as unknown as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__ = true;

  // Browser APIs jsdom does not implement.
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.alert = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:mock" }));

  const g = globalThis as unknown as { fetch: unknown };
  g.fetch = fetchStub as unknown;

  // The module runs init() on import and wires every click handler.
  await import("./main.js");
});

describe("sample flow wiring (deployed-bug regression)", () => {
  it("clicking 'Try with sample documents' opens the sample sheet", () => {
    $("try-samples").click();
    expect($("samplesheet").classList.contains("open")).toBe(true);
    const docs = document.querySelectorAll("#sample-list button");
    expect(docs.length).toBe(2); // LA + NE notices
  });

  it("shows a clear on-page error when the /ai call fails", async () => {
    aiMode = "fail";
    $("try-samples").click();
    sampleButton("Notice — Louisiana (sample)").click();
    await flush();
    const banner = $("error-banner");
    expect(banner.classList.contains("hidden")).toBe(false);
    expect(banner.textContent).toContain("AI binding is not configured");
    expect(activeStep()).toBe("step1"); // no step change on failure
    aiMode = "ok";
    factsCall = 0;
  });

  it("runs the full 5-step flow from the bundled samples", async () => {
    // Step 1: notice explain via /ai.
    $("try-samples").click();
    sampleButton("Notice — Louisiana (sample)").click();
    await flush();
    expect(aiCalls[aiCalls.length - 1]!.task).toBe("explain");
    expect($("notice-result").classList.contains("hidden")).toBe(false);
    expect($("notice-fields").textContent).toContain("LA-100234");
    expect($("countdown").style.display).toBe("block");

    // Step 2: both pay stubs via /ai.
    $("to-step2").click();
    expect(activeStep()).toBe("step2");
    $("try-samples-proof").click();
    sampleButton("Pay stub 1 (sample)").click();
    await flush();
    expect(aiCalls[aiCalls.length - 1]!.task).toBe("facts");
    $("try-samples-proof").click();
    sampleButton("Pay stub 2 (sample)").click();
    await flush();
    expect($("proof-status").textContent).toContain("2 proof documents");

    // Step 3: evaluate (44 + 40 = 84 hours → MEETS) + LA routes.
    $("check-status").click();
    expect(activeStep()).toBe("step3");
    expect($("decision-chip").textContent).toContain("MEETS");
    expect($("routes").children.length).toBeGreaterThan(0);

    // Step 4: LA form filled on the served template + .ics reminders.
    $("to-step4").click();
    await flush(400);
    expect(activeStep()).toBe("step4");
    expect($("form-status").textContent).toContain("ready");
    expect($("form-status").textContent).toContain("state's own form");
    expect($("download-form").getAttribute("href")).toBe("blob:mock");
    expect($("ics-deadline").getAttribute("href")).toBe("blob:mock");
    expect($("ics-renewal").getAttribute("href")).toBe("blob:mock");

    // Step 5: send routes.
    $("to-step5").click();
    expect(activeStep()).toBe("step5");
    expect($("routes-final").children.length).toBeGreaterThan(0);
    expect($("ics-deadline-2").getAttribute("href")).toBe("blob:mock");
  });
});
