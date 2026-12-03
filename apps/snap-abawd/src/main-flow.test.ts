// @vitest-environment jsdom
/**
 * Full-flow jsdom test for the SNAP app: sample notice, "Use all sample proof"
 * (two pay stubs, 44 + 38 = 82 h), the 36-month tracker, exemption checklist,
 * generic routes and .ics reminders.
 */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";

// Judging runs after the sample deadline: pretend the real clock says 2027-01-20.
const REAL_CLOCK_NOW = new Date("2027-01-20T12:00:00Z");

const NOTICE_TEXT = JSON.stringify({
  request: "Send proof of your work hours for this month.",
  deadlineDate: "2026-12-24",
  caseId: "SAMPLE-1",
  state: null,
  howToRespond: "Contact your SNAP office.",
});
const STUBS = [
  JSON.stringify({ workHoursThisMonth: 44, monthlyIncome: 506 }),
  JSON.stringify({ workHoursThisMonth: 38, monthlyIncome: 437 }),
];

let factsCall = 0;
let failAi = false;
const aiTasks: string[] = [];

interface StubResponse {
  ok: boolean;
  status: number;
  json?(): Promise<unknown>;
  blob?(): Promise<Blob>;
}

async function fetchStub(input: unknown, init?: { body?: string }): Promise<StubResponse> {
  const url = String(input);
  if (url === "/ai") {
    const body = JSON.parse(init?.body ?? "{}") as { task: string };
    aiTasks.push(body.task);
    if (failAi) return { ok: false, status: 500, json: async () => ({ error: "not configured" }) };
    const text = body.task === "explain" ? NOTICE_TEXT : STUBS[factsCall++ % STUBS.length]!;
    return { ok: true, status: 200, json: async () => ({ text }) };
  }
  if (url.startsWith("/samples/")) {
    return { ok: true, status: 200, blob: async () => new Blob(["x"], { type: "image/png" }) };
  }
  throw new Error(`unexpected fetch: ${url}`);
}

const flush = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
const activeStep = (): string => document.querySelector(".step.active")?.id ?? "(none)";

function pick(label: string): void {
  const btn = Array.from(document.querySelectorAll<HTMLButtonElement>("#sample-list button")).find(
    (b) => b.textContent === label
  );
  if (!btn) throw new Error(`sample button not found: ${label}`);
  btn.click();
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: REAL_CLOCK_NOW });
  const html = readFileSync("apps/snap-abawd/public/index.html", "utf8");
  document.body.innerHTML = html.match(/<body>([\s\S]*)<\/body>/)![1]!;
  (window as unknown as { __SAMPLE_MODE__?: boolean }).__SAMPLE_MODE__ = true;
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = function () {};
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:mock" }));
  (globalThis as unknown as { fetch: unknown }).fetch = fetchStub;
  await import("./main.js");
});

describe("page shell", () => {
  it("is noindex and shows the sample and not-official banners", () => {
    const html = readFileSync("apps/snap-abawd/public/index.html", "utf8");
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect($("banner").textContent).toContain("Sample demo");
    expect($("banner").textContent).toContain("not an official decision");
    expect(readFileSync("apps/snap-abawd/public/_headers", "utf8")).toContain("X-Robots-Tag: noindex");
  });

  it("has four steps with a 'Step N of 4' chip and a progress bar", () => {
    expect(document.querySelectorAll(".step")).toHaveLength(4);
    expect($("step1").querySelector(".chip")?.textContent).toBe("Step 1 of 4");
    expect($("step2").querySelector(".chip")?.textContent).toBe("Step 2 of 4");
    expect($("progress").getAttribute("role")).toBe("progressbar");
  });

  it("shows one 'do not upload real documents' line and disables file inputs in sample mode", () => {
    expect($("banner").textContent).toContain("do not upload real documents");
    expect((document.body.textContent ?? "").match(/o not upload real documents/gi)).toHaveLength(1);
    expect(document.querySelector("select")).toBeNull();
    expect((document.getElementById("proof-file") as HTMLInputElement).disabled).toBe(true);
  });
});

describe("sample flow", () => {
  it("defaults to November 2026 even when the system date is 2027-01-20", () => {
    expect($("target-month").dataset.value).toBe("2026-11");
    expect($("target-month-text").textContent).toBe("November 2026");
  });

  it("reads the sample notice", async () => {
    $("notice-sample-row").click();
    await flush();
    expect($("notice-fields").textContent).toContain("2026-12-24");
    // System date is 2027-01-20, but samples use the demo clock (2026-12-03).
    expect(new Date().getUTCFullYear()).toBe(2027);
    expect($("countdown").textContent).toBe("21 days left to answer.");
    expect($("countdown-demo-date").textContent).toBe("Demo date: Dec 3, 2026");
    expect(aiTasks).toContain("explain");
  });

  it("'Use all sample proof' reads both stubs and sums to 82 hours", async () => {
    $("to-step2").click();
    expect(activeStep()).toBe("step2");
    $("use-all-samples").click();
    await flush(200);
    expect($("proof-totals").textContent).toBe("82 h");
    expect($("target-month").dataset.value).toBe("2026-11");
    expect($("target-month-text").textContent).toBe("November 2026");
  });

  it("month picker uses en-US labels and prev/next arrows", () => {
    $("month-prev").click();
    expect($("target-month-text").textContent).toBe("October 2026");
    $("month-next").click();
    expect($("target-month-text").textContent).toBe("November 2026");
    expect(document.querySelector('input[type="month"]')).toBeNull();
  });

  it("decides MEETS with the law cited and fills the tracker", async () => {
    $("check-status").click();
    await flush();
    expect(activeStep()).toBe("step3");
    expect($("decision-chip").textContent).toContain("November counts as working");
    expect($("decision-reasons").textContent).toContain(
      "Food and Nutrition Act §6(o), as amended by P.L. 119-21 §10102; USDA FNS memo 2025-12-22"
    );
    // deciding reasons only: no "not provided" filler on a MEETS result
    expect($("decision-reasons").textContent).not.toMatch(/not provided/i);
    expect($("sum-working").textContent).toBe("1");
    expect($("sum-countable").textContent).toBe("0");
    expect($("sum-remaining").textContent).toBe("3");
    expect(document.querySelectorAll("#month-grid button")).toHaveLength(36);
  });

  it("tapping older months to 'countable' lowers months remaining; limit shows a plain note", () => {
    const cell = (m: string) => document.querySelector<HTMLButtonElement>(`#month-grid button[data-month="${m}"]`)!;
    for (const m of ["2026-08", "2026-09", "2026-10"]) cell(m).click();
    expect($("sum-countable").textContent).toBe("3");
    expect($("sum-remaining").textContent).toBe("0");
    expect($("tracker-long").textContent).toContain("used all 3");
    // current month is set by the rule pack, not by tapping
    expect(cell("2026-11").disabled).toBe(true);
    cell("2026-10").click(); // countable -> working
    expect($("sum-countable").textContent).toBe("2");
    expect($("sum-working").textContent).toBe("2");
  });

  it("exemption checklist re-decides the month as EXEMPT", () => {
    const cb = document.querySelector<HTMLInputElement>('#exemption-list input[data-facts-key="isPregnant"]')!;
    cb.checked = true;
    cb.dispatchEvent(new Event("change"));
    expect($("decision-chip").textContent).toContain("time limit does not apply");
    expect($("sum-working").textContent).toBe("1");
    cb.checked = false;
    cb.dispatchEvent(new Event("change"));
    expect($("decision-chip").textContent).toContain("November counts as working");
  });

  it("send step shows generic routes (no phone numbers) and reminders", () => {
    $("to-step4").click();
    expect(activeStep()).toBe("step4");
    const text = $("routes").textContent ?? "";
    expect(text).toContain("Contact your state SNAP office");
    expect(text).not.toMatch(/\d{3}/);
    expect($("ics-month-end").classList.contains("hidden")).toBe(false);
    expect($("ics-deadline").classList.contains("hidden")).toBe(false);
  });
});

describe("failures", () => {
  it("shows the saved reading and a note when /ai fails for a sample", async () => {
    failAi = true;
    $("try-samples-proof").click();
    pick("Pay stub 1 (sample)");
    await flush();
    expect($("error-banner").classList.contains("hidden")).toBe(true);
    expect($("proof-status").textContent).toContain(
      "Live reader busy, showing a saved reading of this sample."
    );
    failAi = false;
  });
});
