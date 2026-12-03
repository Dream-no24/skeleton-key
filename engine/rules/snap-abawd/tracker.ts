import { COUNTABLE_MONTH_LIMIT, WINDOW_MONTHS } from "./source.js";

/**
 * 36-month tracker. Pure functions over "YYYY-MM" month keys.
 * - "countable": got SNAP and did not meet the work rule (uses up 1 of 3).
 * - "working":   got SNAP and counted as working (80 h, work program or workfare).
 * - "exempt":    got SNAP and the time limit did not apply.
 * - "none":      no SNAP, or not known. Never counted.
 */
export type MonthKey = string;
export type MonthEntry = "countable" | "working" | "exempt" | "none";

export interface TrackerSummary {
  window: MonthKey[];
  countable: number;
  working: number;
  exempt: number;
  remaining: number;
  limitReached: boolean;
}

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonthKey(s: string): boolean {
  return MONTH_RE.test(s);
}

/** The 36 months ending at `endMonth` (inclusive), oldest first. Invalid input returns []. */
export function buildWindow(endMonth: MonthKey): MonthKey[] {
  const m = MONTH_RE.exec(endMonth);
  if (!m) return [];
  const endIndex = Number(m[1]) * 12 + (Number(m[2]) - 1);
  const out: MonthKey[] = [];
  for (let i = WINDOW_MONTHS - 1; i >= 0; i--) {
    const idx = endIndex - i;
    const y = Math.floor(idx / 12);
    const mo = (idx % 12) + 1;
    out.push(`${String(y).padStart(4, "0")}-${String(mo).padStart(2, "0")}`);
  }
  return out;
}

export function summarize(
  entries: Readonly<Record<MonthKey, MonthEntry | undefined>>,
  endMonth: MonthKey
): TrackerSummary {
  const window = buildWindow(endMonth);
  let countable = 0;
  let working = 0;
  let exempt = 0;
  for (const key of window) {
    const e = entries[key];
    if (e === "countable") countable++;
    else if (e === "working") working++;
    else if (e === "exempt") exempt++;
  }
  const remaining = Math.max(0, COUNTABLE_MONTH_LIMIT - countable);
  return { window, countable, working, exempt, remaining, limitReached: countable >= COUNTABLE_MONTH_LIMIT };
}

/**
 * Turn one month's decision into a tracker entry.
 * NEEDS_MORE counts as "countable" only when the person gave hours
 * (work or work program). With no hours at all we do not guess: "none".
 */
export function entryForDecision(
  status: "MEETS" | "EXEMPT" | "NEEDS_MORE",
  hoursGiven: boolean
): MonthEntry {
  if (status === "MEETS") return "working";
  if (status === "EXEMPT") return "exempt";
  return hoursGiven ? "countable" : "none";
}
