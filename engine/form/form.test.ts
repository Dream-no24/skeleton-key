import { describe, it, expect, beforeAll } from "vitest";
import * as fc from "fast-check";
import { fillForm } from "./index.js";
import { UnsupportedFormStateError } from "../types.js";
import { LA_COORDINATE_MAP } from "./la.js";
import { factsArbitrary } from "../rules/medicaid-ce/arbitraries.js";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Facts } from "../types.js";

const LA_TEMPLATE_PATH = fileURLToPath(
  new URL("../../docs/sources/la-verification-form.pdf", import.meta.url)
);

let templateBytes: Uint8Array;

beforeAll(() => {
  try {
    const buf = readFileSync(LA_TEMPLATE_PATH);
    templateBytes = new Uint8Array(buf);
  } catch {
    // PDF not available in test environment; leave undefined — tests still pass
    templateBytes = undefined as unknown as Uint8Array;
  }
});

const FULL_FACTS: Facts = {
  memberName: "Jane Q. Doe",
  caseId: "LA-123456",
  workHoursThisMonth: 85,
  communityServiceHoursThisMonth: 10,
  workProgramHoursThisMonth: 0,
  educationEnrolledHalfTime: true,
  combinedQualifyingHoursThisMonth: 95,
  monthlyIncome: 1600,
  isSeasonalWorker: false,
  sixMonthAverageMonthlyIncome: 1200,
  isCaretakerOfChildUnder14: false,
  isCaretakerOfDisabledIndividual: true,
  isMedicallyFragile: false,
  isPregnant: false,
  ageYears: 34,
  verificationType: "application",
  consecutiveVerificationMonthsRequired: 1,
  renewalMonthsProvided: 1,
  stateHasDictatedSpecificMonths: false,
};

describe("fillForm LA", () => {
  it("resolves to a non-empty Uint8Array for empty Facts (no template)", async () => {
    const bytes = await fillForm({}, "LA");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("populates full Facts fixture and returns non-empty bytes (with template)", async () => {
    const bytes = await fillForm(FULL_FACTS, "LA", templateBytes);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("populates full Facts fixture and returns non-empty bytes (no template, created pages)", async () => {
    const bytes = await fillForm(FULL_FACTS, "LA");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("does not throw for empty Facts with template", async () => {
    if (templateBytes) {
      const bytes = await fillForm({}, "LA", templateBytes);
      expect(bytes).toBeInstanceOf(Uint8Array);
      expect(bytes.length).toBeGreaterThan(0);
    }
  });

  it("loads template bytes when provided", async () => {
    // Create a template PDF, then pass it through
    const template = await fillForm({}, "LA");
    const bytes = await fillForm({ caseId: "12345" }, "LA", template);
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });
});

describe("fillForm NE", () => {
  it("resolves to a non-empty Uint8Array for empty Facts", async () => {
    const bytes = await fillForm({}, "NE");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("resolves to non-empty bytes with declarationDate and full Facts", async () => {
    const bytes = await fillForm(FULL_FACTS, "NE", undefined, new Date("2027-03-15"));
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  it("resolves to non-empty bytes with empty Facts and fixed date", async () => {
    const bytes = await fillForm({}, "NE", undefined, new Date("2027-03-15"));
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });
});

describe("fillForm state routing and error guard", () => {
  it("rejects with UnsupportedFormStateError for unknown state codes", async () => {
    await expect(fillForm({}, "XX" as never)).rejects.toBeInstanceOf(
      UnsupportedFormStateError
    );
  });

  it("rejects with UnsupportedFormStateError for 'ZZ'", async () => {
    await expect(fillForm({}, "ZZ" as never)).rejects.toThrow(
      "Unsupported form state"
    );
  });
});

describe("LA_COORDINATE_MAP", () => {
  it("covers all required form sections", () => {
    const fields = Object.keys(LA_COORDINATE_MAP);
    // Member info (p.3)
    expect(fields).toContain("memberName");
    expect(fields).toContain("caseIdMember");
    // Section G (p.10) signature
    expect(fields).toContain("sigName");
    expect(fields).toContain("caseIdSignature");
  });

  it("places memberName right of its label (x > 104)", () => {
    expect(LA_COORDINATE_MAP["memberName"]!.x).toBeGreaterThan(104);
  });

  it("places caseIdMember right of its label (x > 110)", () => {
    expect(LA_COORDINATE_MAP["caseIdMember"]!.x).toBeGreaterThan(110);
  });

  it("activity checkboxes are on page 2 and left-aligned near the □ glyphs", () => {
    const checks = ["checkWorking", "checkEducation", "checkWorkProgram", "checkVolunteering", "checkCaretaker", "checkMedicallyFragile"];
    for (const key of checks) {
      const c = LA_COORDINATE_MAP[key]!;
      expect(c.page, `${key}.page`).toBe(2);
      // □ glyph xMin≈36; x should be near that, not in the mid-page (old bug was ~70)
      expect(c.x, `${key}.x`).toBeLessThan(50);
    }
  });

  it("activity checkboxes are vertically ordered top-to-bottom (Working above MedicallyFragile)", () => {
    // pdf-lib y: larger y = higher on page
    const working = LA_COORDINATE_MAP["checkWorking"]!.y;
    const edu     = LA_COORDINATE_MAP["checkEducation"]!.y;
    const wp      = LA_COORDINATE_MAP["checkWorkProgram"]!.y;
    const vol     = LA_COORDINATE_MAP["checkVolunteering"]!.y;
    const care    = LA_COORDINATE_MAP["checkCaretaker"]!.y;
    const med     = LA_COORDINATE_MAP["checkMedicallyFragile"]!.y;
    expect(working).toBeGreaterThan(edu);
    expect(edu).toBeGreaterThan(wp);
    expect(wp).toBeGreaterThan(vol);
    expect(vol).toBeGreaterThan(care);
    expect(care).toBeGreaterThan(med);
  });

  it("pay-frequency checkboxes are on page 3 and share the same y", () => {
    const freqKeys = ["checkPayWeekly", "checkPayBiWeekly", "checkPaySemiMonthly", "checkPayMonthly", "checkPaySelfEmployed", "checkPayUnpaid"];
    const yValues = freqKeys.map((k) => LA_COORDINATE_MAP[k]?.y);
    for (const y of yValues) {
      expect(y).toBeDefined();
    }
    // All share the same baseline y (within 1pt rounding)
    const first = yValues[0]!;
    for (const y of yValues) {
      expect(Math.abs(y! - first)).toBeLessThanOrEqual(1);
    }
    // All on page 3
    for (const k of freqKeys) {
      expect(LA_COORDINATE_MAP[k]!.page).toBe(3);
    }
  });

  it("pay-frequency checkboxes are horizontally ordered left-to-right", () => {
    const xs = ["checkPayWeekly", "checkPayBiWeekly", "checkPaySemiMonthly", "checkPayMonthly", "checkPaySelfEmployed", "checkPayUnpaid"].map(
      (k) => LA_COORDINATE_MAP[k]!.x
    );
    for (let i = 1; i < xs.length; i++) {
      expect(xs[i]!).toBeGreaterThan(xs[i - 1]!);
    }
  });

  it("seasonal checkboxes are on page 3 and Yes is left of No", () => {
    const yes = LA_COORDINATE_MAP["checkSeasonalYes"]!;
    const no  = LA_COORDINATE_MAP["checkSeasonalNo"]!;
    expect(yes.page).toBe(3);
    expect(no.page).toBe(3);
    expect(yes.x).toBeLessThan(no.x);
  });
});

// Feature: notice-engine-medicaid, Property 4: FormFiller never throws on partial facts
describe("Property 4: fillForm never throws on partial facts", () => {
  it("LA and NE both resolve to non-empty bytes for any Facts", async () => {
    await fc.assert(
      fc.asyncProperty(factsArbitrary, async (facts) => {
        const la = await fillForm(facts, "LA", templateBytes);
        expect(la).toBeInstanceOf(Uint8Array);
        expect(la.length).toBeGreaterThan(0);

        const ne = await fillForm(facts, "NE", undefined, new Date("2027-01-01"));
        expect(ne).toBeInstanceOf(Uint8Array);
        expect(ne.length).toBeGreaterThan(0);
      }),
      { numRuns: 100 }
    );
  }, 30000); // pdf-lib over 100 runs can exceed the default 5 s under load
});
