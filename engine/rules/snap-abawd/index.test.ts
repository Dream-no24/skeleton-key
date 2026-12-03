import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import { evaluate, snapAbawdRulePack, SOURCE } from "./index.js";
import type { Facts } from "../../types.js";

const SOURCE_STRING =
  "Food and Nutrition Act §6(o), as amended by P.L. 119-21 §10102; USDA FNS memo 2025-12-22";

const factsArb: fc.Arbitrary<Facts> = fc.record(
  {
    ageYears: fc.integer({ min: 0, max: 110 }),
    workHoursThisMonth: fc.double({ min: 0, max: 400, noNaN: true }),
    workProgramHoursThisMonth: fc.double({ min: 0, max: 400, noNaN: true }),
    isInWorkfare: fc.boolean(),
    isCaretakerOfChildUnder14: fc.boolean(),
    isPregnant: fc.boolean(),
    isUnfitForWork: fc.boolean(),
    isExemptFromSNAPWorkRequirement: fc.boolean(),
    isIndianUrbanIndianOrCaliforniaIndian: fc.boolean(),
    isVeteranWithTotalDisabilityRating: fc.boolean(),
    isFormerFosterYouth: fc.boolean(),
  },
  { requiredKeys: [] }
);

const fixedNow = () => "2026-11-30T00:00:00.000Z";
const adult: Facts = { ageYears: 30 };

describe("snap-abawd evaluate()", () => {
  it("SOURCE is the exact citation string", () => {
    expect(SOURCE).toBe(SOURCE_STRING);
    expect(snapAbawdRulePack.id).toBe("snap-abawd");
  });

  it("MEETS with 80 work hours", () => {
    expect(evaluate({ ...adult, workHoursThisMonth: 80 }, fixedNow).status).toBe("MEETS");
  });

  it("MEETS with 80 work program hours or workfare", () => {
    expect(evaluate({ ...adult, workProgramHoursThisMonth: 80 }).status).toBe("MEETS");
    expect(evaluate({ ...adult, isInWorkfare: true }).status).toBe("MEETS");
  });

  it("NEEDS_MORE below 80 hours and with no facts", () => {
    expect(evaluate({ ...adult, workHoursThisMonth: 79 }).status).toBe("NEEDS_MORE");
    expect(evaluate({}).status).toBe("NEEDS_MORE");
  });

  it("does not add hours across work and work program (source lists each alone)", () => {
    expect(evaluate({ ...adult, workHoursThisMonth: 50, workProgramHoursThisMonth: 50 }).status).toBe(
      "NEEDS_MORE"
    );
  });

  it("each exception gives EXEMPT", () => {
    const flags: Array<keyof Facts> = [
      "isCaretakerOfChildUnder14",
      "isPregnant",
      "isUnfitForWork",
      "isExemptFromSNAPWorkRequirement",
      "isIndianUrbanIndianOrCaliforniaIndian",
    ];
    for (const f of flags) {
      expect(evaluate({ ...adult, [f]: true }).status).toBe("EXEMPT");
    }
  });

  it("ages outside 18-64 are EXEMPT, edges are not", () => {
    expect(evaluate({ ageYears: 17 }).status).toBe("EXEMPT");
    expect(evaluate({ ageYears: 65 }).status).toBe("EXEMPT");
    expect(evaluate({ ageYears: 18 }).status).toBe("NEEDS_MORE");
    expect(evaluate({ ageYears: 64 }).status).toBe("NEEDS_MORE");
  });

  it("veteran and former foster youth are NOT exceptions", () => {
    const d = evaluate({
      ...adult,
      isVeteranWithTotalDisabilityRating: true,
      isFormerFosterYouth: true,
    });
    expect(d.status).toBe("NEEDS_MORE");
  });

  it("uses the injected clock", () => {
    expect(evaluate({}, fixedNow).evaluatedAt).toBe("2026-11-30T00:00:00.000Z");
  });

  it("never throws, returns a valid status, and every reason cites SOURCE (property)", () => {
    fc.assert(
      fc.property(factsArb, (facts) => {
        const d = evaluate(facts, fixedNow);
        expect(["MEETS", "EXEMPT", "NEEDS_MORE"]).toContain(d.status);
        expect(d.reasons.length).toBeGreaterThan(0);
        for (const r of d.reasons) expect(r.source).toBe(SOURCE_STRING);
      })
    );
  });

  it("is pure: same facts give the same decision (property)", () => {
    fc.assert(
      fc.property(factsArb, (facts) => {
        expect(evaluate(facts, fixedNow)).toEqual(evaluate(facts, fixedNow));
      })
    );
  });

  it("veteran / foster-youth flags never change the status (property)", () => {
    fc.assert(
      fc.property(factsArb, fc.boolean(), fc.boolean(), (facts, vet, foster) => {
        const base: Facts = { ...facts };
        delete base.isVeteranWithTotalDisabilityRating;
        delete base.isFormerFosterYouth;
        const withFlags: Facts = {
          ...base,
          isVeteranWithTotalDisabilityRating: vet,
          isFormerFosterYouth: foster,
        };
        expect(evaluate(withFlags, fixedNow).status).toBe(evaluate(base, fixedNow).status);
      })
    );
  });

  it("age outside 18-64 is always EXEMPT; in range with 80+ hours and no exception is MEETS (property)", () => {
    fc.assert(
      fc.property(factsArb, (facts) => {
        const age = facts.ageYears;
        if (age !== undefined && (age < 18 || age > 64)) {
          expect(evaluate(facts, fixedNow).status).toBe("EXEMPT");
        }
        const noExc =
          !facts.isCaretakerOfChildUnder14 &&
          !facts.isPregnant &&
          !facts.isUnfitForWork &&
          !facts.isExemptFromSNAPWorkRequirement &&
          !facts.isIndianUrbanIndianOrCaliforniaIndian;
        const inRange = age === undefined || (age >= 18 && age <= 64);
        const worked =
          (facts.workHoursThisMonth ?? 0) >= 80 ||
          (facts.workProgramHoursThisMonth ?? 0) >= 80 ||
          facts.isInWorkfare === true;
        if (inRange && noExc && worked) {
          expect(evaluate(facts, fixedNow).status).toBe("MEETS");
        }
      })
    );
  });
});
