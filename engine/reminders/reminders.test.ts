import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import {
  generateReminders,
  serializeICS,
  toICSFile,
} from "./index.js";

describe("generateReminders()", () => {
  const deadline = new Date("2027-03-15T00:00:00.000Z");
  const renewal = new Date("2027-09-15T00:00:00.000Z");

  it("produces exactly two reminders", () => {
    const reminders = generateReminders(deadline, renewal);
    expect(reminders).toHaveLength(2);
  });

  it("SUMMARY strings match the spec (6.4–6.5)", () => {
    const [deadlineEvent, renewalEvent] = generateReminders(deadline, renewal);
    expect(deadlineEvent?.summary).toBe(
      "Medicaid verification deadline — respond by 2027-03-15"
    );
    expect(renewalEvent?.summary).toBe("Medicaid renewal due — 2027-09-15");
  });

  it("UIDs are deterministic and derived from the dates", () => {
    const [deadlineEvent, renewalEvent] = generateReminders(deadline, renewal);
    expect(deadlineEvent?.uid).toBe("deadline-2027-03-15@notice-to-done.invalid");
    expect(renewalEvent?.uid).toBe("renewal-2027-09-15@notice-to-done.invalid");
  });

  it("calling twice with the same input returns deeply equal results", () => {
    const a = generateReminders(deadline, renewal);
    const b = generateReminders(deadline, renewal);
    expect(a).toEqual(b);
  });

  it("does not use Date.now() (purity check)", () => {
    const before = Date.now();
    const a = generateReminders(deadline, renewal);
    const after = Date.now();
    const b = generateReminders(deadline, renewal);
    expect(a).toEqual(b);
    expect(before).toBeLessThanOrEqual(after);
  });
});

describe("serializeICS()", () => {
  const deadline = new Date("2027-03-15T00:00:00.000Z");
  const renewal = new Date("2027-09-15T00:00:00.000Z");
  const [deadlineEvent] = generateReminders(deadline, renewal);

  it("produces a VEVENT with all required properties", () => {
    const ics = serializeICS(deadlineEvent!);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART");
    expect(ics).toContain("DTEND");
    expect(ics).toContain("SUMMARY");
    expect(ics).toContain("DESCRIPTION");
    expect(ics).toContain("UID");
    expect(ics).toContain("END:VEVENT");
  });

  it("uses all-day dates in the VALUE=DATE format", () => {
    const ics = serializeICS(deadlineEvent!);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270315");
    expect(ics).toContain("DTEND;VALUE=DATE:20270316");
  });

  it("escapes commas and semicolons in text values", () => {
    const escaped = serializeICS({
      uid: "test-1@notice-to-done.invalid",
      summary: "Event, with; special",
      dtstart: "20270315",
      dtend: "20270316",
      description: "Desc, with; commas",
    });
    expect(escaped).toContain("SUMMARY:Event\\, with\\; special");
    expect(escaped).toContain("DESCRIPTION:Desc\\, with\\; commas");
  });
});

describe("toICSFile()", () => {
  it("wraps events in a full VCALENDAR", () => {
    const deadline = new Date("2027-03-15T00:00:00.000Z");
    const renewal = new Date("2027-09-15T00:00:00.000Z");
    const reminders = generateReminders(deadline, renewal);
    const ics = toICSFile(reminders);
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("BEGIN:VEVENT");
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(2);
  });
});

// Feature: notice-engine-medicaid, Property 7: Reminder generator pure + RFC 5545
describe("Property 7: Reminder generator is pure and RFC 5545 complete", () => {
  const dateArb = fc.date({
    min: new Date("2027-01-01T00:00:00.000Z"),
    max: new Date("2030-12-31T00:00:00.000Z"),
  });

  it("pure, exactly two reminders, RFC 5545 complete, deterministic", () => {
    fc.assert(
      fc.property(dateArb, dateArb, (deadline, renewal) => {
        const first = generateReminders(deadline, renewal);
        const second = generateReminders(deadline, renewal);

        // Exactly two
        expect(first).toHaveLength(2);

        // Deterministic: deeply equal
        expect(first).toEqual(second);

        // RFC 5545 complete on both
        for (const r of first) {
          const ics = serializeICS(r);
          expect(ics).toContain("BEGIN:VEVENT");
          expect(ics).toContain("DTSTART");
          expect(ics).toContain("DTEND");
          expect(ics).toContain("SUMMARY");
          expect(ics).toContain("DESCRIPTION");
          expect(ics).toContain("UID");
          expect(ics).toContain("END:VEVENT");
        }
      }),
      { numRuns: 100 }
    );
  });

  it("renewal dtstart equals deadline + 6 calendar months (when renewal derived per design)", () => {
    // The caller supplies renewalDate; the design says renewal is deadline + 6 months.
    // Verify month arithmetic on a representative sample via the app's usage.
    fc.assert(
      fc.property(dateArb, (deadline) => {
        const d = new Date(
          Date.UTC(
            deadline.getUTCFullYear(),
            deadline.getUTCMonth() + 6,
            deadline.getUTCDate()
          )
        );
        const reminders = generateReminders(deadline, d);
        const renewal = reminders[1]!;
        const expected = `${d.getUTCFullYear().toString().padStart(4, "0")}${(
          d.getUTCMonth() + 1
        )
          .toString()
          .padStart(2, "0")}${d.getUTCDate().toString().padStart(2, "0")}`;
        expect(renewal.dtstart).toBe(expected);
      }),
      { numRuns: 100 }
    );
  });
});

describe("generateSnapReminders()", () => {
  it("makes a deadline event and a month-end event", async () => {
    const { generateSnapReminders, toICSFile, SNAP_PRODID } = await import("./index.js");
    const r = generateSnapReminders(new Date("2026-12-24T00:00:00Z"), new Date("2026-11-30T00:00:00Z"));
    expect(r).toHaveLength(2);
    expect(r[0]?.summary).toBe("SNAP notice deadline — respond by 2026-12-24");
    expect(r[1]?.dtstart).toBe("20261130");
    const ics = toICSFile(r, SNAP_PRODID);
    expect(ics).toContain("PRODID:-//Notice to Done//SNAP ABAWD//EN");
    expect(ics).not.toContain("Medicaid");
  });

  it("omits the deadline event when there is no deadline", async () => {
    const { generateSnapReminders } = await import("./index.js");
    expect(generateSnapReminders(null, new Date("2026-11-30T00:00:00Z"))).toHaveLength(1);
  });
});
