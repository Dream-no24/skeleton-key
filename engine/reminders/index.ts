import type { ICSReminder } from "../types.js";

// ── Date helpers ─────────────────────────────────────────────────────────────

/** Format a Date as YYYYMMDD for use in ICS VALUE=DATE fields. */
function toICSDate(d: Date): string {
  const yyyy = d.getUTCFullYear().toString().padStart(4, "0");
  const mm = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const dd = d.getUTCDate().toString().padStart(2, "0");
  return `${yyyy}${mm}${dd}`;
}

/** Format a Date as YYYY-MM-DD for use in human-readable strings. */
function toISODateStr(d: Date): string {
  const yyyy = d.getUTCFullYear().toString().padStart(4, "0");
  const mm = (d.getUTCMonth() + 1).toString().padStart(2, "0");
  const dd = d.getUTCDate().toString().padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Return the day after d (UTC). */
function nextDay(d: Date): Date {
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1));
  return next;
}

// ── generateReminders() ──────────────────────────────────────────────────────

/**
 * Pure: no Date.now(), no Math.random().
 * Same input always yields the same output.
 * Produces exactly two ICSReminder objects: deadline event + renewal event.
 */
export function generateReminders(
  deadline: Date,
  renewalDate: Date
): ICSReminder[] {
  const deadlineStr = toISODateStr(deadline);
  const renewalStr = toISODateStr(renewalDate);

  const deadlineReminder: ICSReminder = {
    uid: `deadline-${deadlineStr}@notice-to-done.invalid`,
    summary: `Medicaid verification deadline — respond by ${deadlineStr}`,
    dtstart: toICSDate(deadline),
    dtend: toICSDate(nextDay(deadline)),
    description:
      `Your Medicaid verification deadline is ${deadlineStr}. ` +
      `You must respond by this date to keep your coverage.`,
  };

  const renewalReminder: ICSReminder = {
    uid: `renewal-${renewalStr}@notice-to-done.invalid`,
    summary: `Medicaid renewal due — ${renewalStr}`,
    dtstart: toICSDate(renewalDate),
    dtend: toICSDate(nextDay(renewalDate)),
    description:
      `Your Medicaid renewal is due on ${renewalStr}. ` +
      `Start the renewal process early to keep your health coverage.`,
  };

  return [deadlineReminder, renewalReminder];
}

// ── ICS serialization ────────────────────────────────────────────────────────

/**
 * Fold long lines at 75 octets per RFC 5545 §3.1.
 * Continuation lines start with a single space.
 */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(line);
  if (bytes.length <= 75) return line;

  const chunks: string[] = [];
  let offset = 0;
  let first = true;
  const decoder = new TextDecoder("utf-8");

  while (offset < bytes.length) {
    // First chunk: 75 bytes; subsequent chunks: 74 bytes (1 taken by space prefix)
    const limit = first ? 75 : 74;
    first = false;
    // Don't split a multi-byte UTF-8 sequence
    let end = Math.min(offset + limit, bytes.length);
    // Walk back if we'd split a multi-byte sequence
    while (end < bytes.length && (bytes[end]! & 0xc0) === 0x80) end--;
    chunks.push(decoder.decode(bytes.slice(offset, end)));
    offset = end;
  }

  return chunks.join("\r\n ");
}

/** Escape text values per RFC 5545 §3.3.11: backslash, semicolons, commas, newlines. */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
}

/**
 * Serialize one ICSReminder to an RFC 5545 VEVENT block.
 * Uses all-day dates (VALUE=DATE:YYYYMMDD) to avoid timezone complexity.
 */
export function serializeICS(reminder: ICSReminder): string {
  const lines = [
    "BEGIN:VEVENT",
    foldLine(`UID:${reminder.uid}`),
    foldLine(`DTSTART;VALUE=DATE:${reminder.dtstart}`),
    foldLine(`DTEND;VALUE=DATE:${reminder.dtend}`),
    foldLine(`SUMMARY:${escapeText(reminder.summary)}`),
    foldLine(`DESCRIPTION:${escapeText(reminder.description)}`),
    "END:VEVENT",
  ];
  return lines.join("\r\n");
}

/**
 * Wrap one or more serialized VEVENTs in a full VCALENDAR.
 */
export function toICSFile(
  reminders: ICSReminder[],
  prodId = "-//Notice to Done//Medicaid CE//EN"
): string {
  const events = reminders.map((r) => serializeICS(r)).join("\r\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${prodId}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    events,
    "END:VCALENDAR",
  ].join("\r\n");
}

// ── SNAP ABAWD reminders ─────────────────────────────────────────────────────

export const SNAP_PRODID = "-//Notice to Done//SNAP ABAWD//EN";

/**
 * Pure. SNAP reminders: an optional notice deadline, plus a month-end
 * reminder to gather proof of 80 hours. No phone numbers or addresses.
 */
export function generateSnapReminders(
  deadline: Date | null,
  monthEnd: Date
): ICSReminder[] {
  const out: ICSReminder[] = [];
  if (deadline) {
    const d = toISODateStr(deadline);
    out.push({
      uid: `snap-deadline-${d}@notice-to-done.invalid`,
      summary: `SNAP notice deadline — respond by ${d}`,
      dtstart: toICSDate(deadline),
      dtend: toICSDate(nextDay(deadline)),
      description:
        `Your SNAP notice says to respond by ${d}. ` +
        `Contact your state SNAP office if you have questions.`,
    });
  }
  const m = toISODateStr(monthEnd);
  out.push({
    uid: `snap-month-end-${m}@notice-to-done.invalid`,
    summary: `SNAP: save proof of 80 work hours — month ends ${m}`,
    dtstart: toICSDate(monthEnd),
    dtend: toICSDate(nextDay(monthEnd)),
    description:
      `Check that you worked or took part in a program for 80 hours this month. ` +
      `Keep your pay stubs. Contact your state SNAP office if you are unsure.`,
  });
  return out;
}
