// @vitest-environment jsdom
/**
 * Regression test for the live /ai bug (2026-12):
 *
 *   POST /ai returned {"text": "<JSON string>"} — the model output arrived
 *   as a string (sometimes code-fenced, sometimes itself a quoted JSON
 *   string) — and the notice card rendered "What they ask: —, Deadline:
 *   not stated, Case ID: not stated".
 *
 * The client must route that text through the engine parsers
 * (parseNoticeResponse / parseFactsResponse) so every variant below
 * renders the real values. The exact live response shape is exercised:
 * a JSON body with a single "text" field holding the raw model output.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

const appDir = "apps/medicaid-work/";

/** The explanation object exactly as seen in the live /ai response. */
const LIVE_EXPLANATION = {
  request: "Send proof of your work hours for this month.",
  deadlineDate: "2026-12-24",
  caseId: "SAMPLE-4471-23",
  state: "LA",
  howToRespond: "Mail, fax, or bring the form to your Medicaid office.",
};

/** Facts object for the proof step (84 hours → MEETS). */
const LIVE_FACTS = {
  workHoursThisMonth: 84,
  monthlyIncome: 900,
  caseId: "SAMPLE-4471-23",
  memberName: "Maria Lopez",
  ageYears: 33,
};

/**
 * Every raw shape the model has been observed to return inside text:
 * plain JSON, code-fenced JSON, a quoted (double-encoded) JSON string,
 * and a fenced quoted string.
 */
function explainVariants(): string[] {
  const plain = JSON.stringify(LIVE_EXPLANATION, null, 2);
  return [
    plain, // {"text": "{\n  \"request\": ... }"}  — the exact live body
    "```json\n" + plain + "\n```",
    JSON.stringify(plain), // model returned a quoted JSON string
    "```json\n" + JSON.stringify(plain) + "\n```",
  ];
}

/** Minimal Response-like stub (jsdom has no fetch). */
interface StubResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  blob(): Promise<Blob>;
}

let explainRaw: string | null = null;
let factsRaw: string | null = null;

async function fetchStub(input: unknown): Promise<StubResponse> {
  const url = String(input);
  if (url === "/ai") {
    if (explainRaw !== null) {
      const text = explainRaw;
      explainRaw = null;
      return { ok: true, status: 200, json: async () => ({ text }) } as StubResponse;
    }
    if (factsRaw !== null) {
      const text = factsRaw;
      factsRaw = null;
      return { ok: true, status: 200, json: async () => ({ text }) } as StubResponse;
    }
    throw new Error("unexpected /ai call");
  }
  if (url.startsWith("/samples/")) {
    return {
      ok: true,
      status: 200,
      blob: async () => new Blob(["fake-png"], { type: "image/png" }),
    } as StubResponse;
  }
  throw new Error(`unexpected fetch: ${url}`);
}

const flush = (ms = 150) => new Promise((r) => setTimeout(r, ms));

function $(id: string): HTMLElement {
  return document.getElementById(id) as HTMLElement;
}

function sampleButton(label: string): HTMLButtonElement {
  const btn = Array.from(
    document.querySelectorAll<HTMLButtonElement>("#sample-list button")
  ).find((b) => b.textContent === label);
  if (!btn) throw new Error(`sample button not found: ${label}`);
  return btn;
}

beforeAll(async () => {
  const html = readFileSync(`${appDir}public/index.html`, "utf8");
  const body = html.match(/<body>([\s\S]*)<\/body>/)![1]!;
  document.body.innerHTML = body;
  (window as unknown as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__ = true;
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.alert = vi.fn();
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:mock" }));

  const g = globalThis as unknown as { fetch: unknown };
  g.fetch = fetchStub as unknown;

  await import("./main.js");
});

describe("client parses the /ai text field (live-bug regression)", () => {
  for (let i = 0; i < explainVariants().length; i++) {
    it(`renders notice values for raw text variant ${i + 1}`, async () => {
      explainRaw = explainVariants()[i]!;
      $("try-samples").click();
      sampleButton("Notice — Louisiana (sample)").click();
      await flush();

      const fields = $("notice-fields").textContent ?? "";
      expect(fields).toContain("Send proof of your work hours");
      expect(fields).toContain("2026-12-24");
      expect(fields).toContain("SAMPLE-4471-23");
      expect(fields).not.toContain("not stated");
      expect(fields).not.toContain("What they ask: —");
    });
  }

  it("renders facts values for a double-encoded /ai text field", async () => {
    // Notice first (the state code must be set before the proof step).
    explainRaw = JSON.stringify(LIVE_EXPLANATION);
    $("try-samples").click();
    sampleButton("Notice — Louisiana (sample)").click();
    await flush();

    // Facts: quoted (double-encoded) JSON string inside a code fence.
    factsRaw = "```json\n" + JSON.stringify(JSON.stringify(LIVE_FACTS)) + "\n```";
    $("to-step2").click();
    $("try-samples-proof").click();
    sampleButton("Pay stub 1 (sample)").click();
    await flush();
    expect($("proof-status").textContent).toContain("1 proof document");

    $("check-status").click();
    expect($("decision-chip").textContent).toContain("You meet the rule");
  });
});
