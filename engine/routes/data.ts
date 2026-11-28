import type { SubmissionRoute } from "../types.js";

/**
 * Static per-state submission route constants.
 * Pure data — no I/O, no runtime fetching.
 */

export const LA_ROUTES: SubmissionRoute[] = [
  {
    method: "online",
    label: "Submit online",
    detail: "mymedicaid.la.gov",
    url: "https://mymedicaid.la.gov",
    icon: "globe",
  },
  {
    method: "email",
    label: "Email",
    detail: "MyMedicaid@la.gov",
    url: "mailto:MyMedicaid@la.gov",
    icon: "envelope",
  },
  {
    method: "fax",
    label: "Fax",
    detail: "1-877-523-2987",
    url: "tel:18775232987",
    icon: "fax",
  },
  {
    method: "mail",
    label: "Mail",
    detail: "P.O. Box 91283, Baton Rouge LA 70821-9278",
    icon: "mailbox",
  },
  {
    method: "in-person",
    label: "In person at a local office",
    detail: "Find your office at ldh.la.gov",
    url: "https://ldh.la.gov",
    icon: "building",
  },
];

export const NE_ROUTES: SubmissionRoute[] = [
  {
    method: "online",
    label: "Submit online (iServe)",
    detail: "iServe Nebraska portal / QR code",
    icon: "globe",
  },
  {
    method: "mail",
    label: "Mail",
    detail: "Nebraska DHHS, PO Box 95026, Lincoln NE 68509-5026",
    icon: "mailbox",
  },
  {
    method: "phone",
    label: "Phone",
    detail: "1-800-383-9279",
    icon: "phone",
  },
  {
    method: "in-person",
    label: "Local office",
    detail: "Find your local access office at dhhs.ne.gov",
    icon: "building",
  },
];

const ROUTES_BY_STATE: Record<string, SubmissionRoute[]> = {
  LA: LA_ROUTES,
  NE: NE_ROUTES,
};

export function getRoutesForState(stateCode: string): SubmissionRoute[] {
  const routes = ROUTES_BY_STATE[stateCode.toUpperCase()];
  return routes ? routes : [];
}
