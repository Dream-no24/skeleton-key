/** Pure helpers for the SNAP app UI (no DOM), kept separate so they are easy to test. */
import type { Decision, ClauseResult } from "../../../engine/types.js";
import type { MonthEntry, MonthKey } from "../../../engine/rules/snap-abawd/index.js";

export const NEXT_ENTRY: Record<MonthEntry, MonthEntry> = {
  none: "countable",
  countable: "working",
  working: "exempt",
  exempt: "none",
};

export const ENTRY_WORDS: Record<MonthEntry, string> = {
  none: "no SNAP",
  countable: "SNAP, not working (countable)",
  working: "counted as working",
  exempt: "exempt",
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const MONTH_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Full English month name for a "YYYY-MM" key (falls back to the key). */
export function monthFullName(key: MonthKey): string {
  const m = Number(key.split("-")[1]);
  return MONTH_FULL[m - 1] ?? key;
}

export function monthLabel(key: MonthKey): { name: string; year: string } {
  const [y = "", m = "1"] = key.split("-");
  return { name: MONTH_NAMES[Number(m) - 1] ?? m, year: y.slice(2) };
}

/** Last day of a "YYYY-MM" month as a UTC date. */
export function monthEndDate(key: MonthKey): Date {
  const [y = "1970", m = "1"] = key.split("-");
  return new Date(Date.UTC(Number(y), Number(m), 0));
}

export function currentMonthKey(d: Date): MonthKey {
  return `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Only the clauses that explain the status; "not provided" filler is hidden. */
export function decidingReasons(decision: Decision): ClauseResult[] {
  if (decision.status === "MEETS") return decision.reasons.filter((r) => r.status === "MEETS");
  if (decision.status === "EXEMPT") return decision.reasons.filter((r) => r.status === "EXEMPT");
  const notProvided = /not provided|not stated|do not know/i;
  const actionable = decision.reasons.filter(
    (r) => r.status === "NEEDS_MORE" && !notProvided.test(r.reason)
  );
  const filler = decision.reasons.filter(
    (r) => r.status === "NEEDS_MORE" && notProvided.test(r.reason)
  );
  return [...actionable, ...filler].slice(0, 3);
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
