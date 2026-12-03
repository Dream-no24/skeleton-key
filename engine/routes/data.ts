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
  // Source: dhhs.ne.gov/Pages/WorkRequirements.aspx and dhhs.ne.gov/Pages/Medicaid-Contact-Us.aspx (checked 2026-11-29)
  {
    method: "online",
    label: "Submit online (iServe) or scan the QR code on your notice",
    detail: "iserve.nebraska.gov",
    url: "https://iserve.nebraska.gov/",
    icon: "globe",
  },
  {
    method: "email",
    label: "Email",
    detail: "DHHS.ANDICenter@nebraska.gov",
    icon: "envelope",
  },
  {
    method: "fax",
    label: "Fax",
    detail: "(402) 742-2351",
    icon: "fax",
  },
  {
    method: "mail",
    label: "Mail",
    detail: "Medicaid, Nebraska DHHS Document Imaging Center, P.O. Box 2992, Omaha, NE 68103-2992",
    icon: "mailbox",
  },
  {
    method: "phone",
    label: "Phone (Medicaid Eligibility Customer Service)",
    detail: "(855) 632-7633, Mon-Fri 8am-5pm",
    icon: "phone",
  },
  {
    method: "in-person",
    label: "Local DHHS office",
    detail: "accessnebraska.ne.gov/Pages/Public-Assistance-Offices.aspx",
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

/**
 * Generic SNAP routes. No state-specific contact data is stored for SNAP, so
 * nothing here is a phone number, address or URL. The notice itself lists them.
 */
export const SNAP_GENERIC_ROUTES: SubmissionRoute[] = [
  {
    method: "in-person",
    label: "Contact your state SNAP office",
    detail: "Use the contact details printed on your notice.",
    icon: "building",
  },
  {
    method: "online",
    label: "Use your state's SNAP website or portal",
    detail: "Your notice may list the website.",
    icon: "globe",
  },
  {
    method: "mail",
    label: "Mail it to the address on your notice",
    detail: "Keep a copy for yourself.",
    icon: "mailbox",
  },
];
