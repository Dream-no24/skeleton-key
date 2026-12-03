import type { SubmissionRoute } from "../types.js";
import { getRoutesForState, SNAP_GENERIC_ROUTES } from "./data.js";

/**
 * Returns the list of submission routes for the given two-letter state code.
 * Unknown state codes return an empty array (the UI falls back to a state picker).
 * Pure data — no I/O, no network calls.
 */
export function getRoutes(stateCode: string): SubmissionRoute[] {
  return getRoutesForState(stateCode);
}

/** Generic SNAP routes: no invented phone numbers, addresses or URLs. */
export function getSnapRoutes(): SubmissionRoute[] {
  return SNAP_GENERIC_ROUTES.map((r) => ({ ...r }));
}
