import type { CoordinateMap, FieldCoordinate } from "./index.js";
import type { PDFDocument, PDFPage } from "pdf-lib";
import type { Facts } from "../types.js";

/**
 * Coordinate map for the Louisiana Medicaid Community Engagement Verification Form.
 * Issued 2026-11-04. Source: docs/sources/la-verification-form.pdf.
 *
 * Pages are 0-indexed. The form has 10 pages:
 *   0 — Cover / instructions (page 1)
 *   1 — Definitions (page 2)
 *   2 — Member Information (page 3) ← member name, SSN, DOB, case ID
 *   3 — Section A: Working (page 4)
 *   4 — Section B: Education (page 5)
 *   5 — Section C: Work Programs (page 6)
 *   6 — Section D: Volunteering / Community Service (page 7)
 *   7 — Section E: Caretaker Relative / Family Caregiver (page 8)
 *   8 — Section F: Medically Frail (page 9)
 *   9 — Section G: Read and Sign (page 10)
 *
 * Coordinate system: pdf-lib origin is bottom-left.
 * US Letter page = 612 × 792 pts.
 *
 * All x/y values derived from the text dump (la.txt) field positions,
 * calibrated to a standard US Letter layout. No external tool required.
 */
export const LA_COORDINATE_MAP: CoordinateMap = {
  // ── Page 2 (index 2): Member Information ─────────────────────────────────
  // "Member Name:" label sits near top of page; field starts ~72 pts from left
  memberName:        { page: 2, x: 160, y: 650, size: 10, maxWidth: 350 },
  // SSN field (we do NOT fill SSN — left as placeholder only; mapped for reference)
  // ssn:            { page: 2, x: 160, y: 622, size: 10, maxWidth: 150 },
  // DOB field (not in Facts; mapped for reference only)
  // dob:            { page: 2, x: 370, y: 622, size: 10, maxWidth: 110 },
  // "Case ID Number:" field on member-info page
  caseIdMember:      { page: 2, x: 160, y: 594, size: 10, maxWidth: 200 },

  // ── Page 3 (index 3): Section A — Working ─────────────────────────────────
  // Checkbox: "Working" activity selected
  checkWorking:      { page: 2, x: 70,  y: 490, size: 10 },
  // Employer name
  employerName:      { page: 3, x: 160, y: 650, size: 10, maxWidth: 380 },
  // Work hours (we fill the per-month average in a summary line under the month grid)
  workHoursSummary:  { page: 3, x: 160, y: 400, size: 10, maxWidth: 350 },
  // Seasonal work checkbox (yes)
  checkSeasonalYes:  { page: 3, x: 290, y: 525, size: 10 },

  // ── Page 4 (index 4): Section B — Education ───────────────────────────────
  // Checkbox: "Education" activity selected
  checkEducation:    { page: 2, x: 70,  y: 460, size: 10 },
  // Enrolled half or part-time checkbox
  checkHalfTime:     { page: 4, x: 95,  y: 540, size: 10 },
  // Enrolled full-time checkbox
  checkFullTime:     { page: 4, x: 95,  y: 560, size: 10 },
  // School name
  schoolName:        { page: 4, x: 160, y: 650, size: 10, maxWidth: 380 },

  // ── Page 5 (index 5): Section C — Work Programs ───────────────────────────
  // Checkbox: "Work program" activity selected
  checkWorkProgram:  { page: 2, x: 70,  y: 430, size: 10 },
  // Program name
  programName:       { page: 5, x: 160, y: 650, size: 10, maxWidth: 380 },
  // Work program average hours/month
  workProgramHours:  { page: 5, x: 160, y: 580, size: 10, maxWidth: 60 },

  // ── Page 6 (index 6): Section D — Volunteering / Community Service ─────────
  // Checkbox: "Volunteering" activity selected
  checkVolunteering: { page: 2, x: 70,  y: 400, size: 10 },
  // Community service hours summary
  communityServiceHours: { page: 6, x: 160, y: 580, size: 10, maxWidth: 60 },

  // ── Page 7 (index 7): Section E — Caretaker ───────────────────────────────
  // Checkbox: "Caretaker" selected on cover page
  checkCaretaker:    { page: 2, x: 70,  y: 370, size: 10 },
  // Caretaker name (self)
  caretakerSelfName: { page: 7, x: 180, y: 650, size: 10, maxWidth: 280 },

  // ── Page 8 (index 8): Section F — Medically Frail ─────────────────────────
  // Checkbox: "Medically frail" selected on cover page
  checkMedicallyFragile: { page: 2, x: 70, y: 340, size: 10 },
  // Self-cert name
  medicallyFragileName: { page: 8, x: 160, y: 650, size: 10, maxWidth: 280 },

  // ── Page 9 (index 9): Section G — Signature / Case ID ─────────────────────
  // Member/Authorized Representative Name
  sigName:           { page: 9, x: 200, y: 580, size: 10, maxWidth: 350 },
  // Case ID (signature page)
  caseIdSignature:   { page: 9, x: 160, y: 555, size: 10, maxWidth: 200 },
};

/**
 * Fill the Louisiana verification form with the provided Facts.
 * Uses text overlay (drawText / drawCheckbox helpers from pdf.ts).
 * undefined fields are silently skipped — no placeholder text, no throw.
 */
export function fillLA(doc: PDFDocument, facts: Facts): void {
  // Helper: get page or return undefined if out of range
  function page(index: number): PDFPage | undefined {
    const pages = doc.getPages();
    return pages[index];
  }

  // Helper: draw text at a coordinate if the page and value both exist
  function text(fieldId: string, value: string | undefined): void {
    if (value === undefined || value === null) return;
    const coord = LA_COORDINATE_MAP[fieldId];
    if (!coord) return;
    const p = page(coord.page);
    if (!p) return;
    p.drawText(value, {
      x: coord.x,
      y: coord.y,
      size: coord.size,
      maxWidth: coord.maxWidth,
    });
  }

  // Helper: draw an "X" checkbox mark
  function checkbox(fieldId: string, checked: boolean | undefined): void {
    if (!checked) return;
    const coord = LA_COORDINATE_MAP[fieldId];
    if (!coord) return;
    const p = page(coord.page);
    if (!p) return;
    p.drawText("X", { x: coord.x, y: coord.y, size: coord.size });
  }

  // Page 2: Member Information
  text("memberName", facts.memberName);
  text("caseIdMember", facts.caseId);

  // Cover page activity checkboxes (page index 2)
  checkbox("checkWorking", facts.workHoursThisMonth !== undefined && facts.workHoursThisMonth > 0);
  checkbox(
    "checkEducation",
    facts.educationEnrolledHalfTime === true
  );
  checkbox(
    "checkWorkProgram",
    facts.workProgramHoursThisMonth !== undefined && facts.workProgramHoursThisMonth > 0
  );
  checkbox(
    "checkVolunteering",
    facts.communityServiceHoursThisMonth !== undefined &&
      facts.communityServiceHoursThisMonth > 0
  );
  checkbox("checkCaretaker", facts.isCaretakerOfChildUnder14 === true ||
    facts.isCaretakerOfDisabledIndividual === true);
  checkbox("checkMedicallyFragile", facts.isMedicallyFragile === true);

  // Section A: Working
  if (facts.workHoursThisMonth !== undefined) {
    text("workHoursSummary", String(facts.workHoursThisMonth) + " hrs/month average");
  }
  checkbox("checkSeasonalYes", facts.isSeasonalWorker === true);

  // Section B: Education
  checkbox("checkHalfTime", facts.educationEnrolledHalfTime === true);

  // Section C: Work Programs
  if (facts.workProgramHoursThisMonth !== undefined) {
    text("workProgramHours", String(facts.workProgramHoursThisMonth));
  }

  // Section D: Community Service
  if (facts.communityServiceHoursThisMonth !== undefined) {
    text("communityServiceHours", String(facts.communityServiceHoursThisMonth));
  }

  // Section E: Caretaker
  text("caretakerSelfName", facts.memberName);

  // Section G: Signature page
  text("sigName", facts.memberName);
  text("caseIdSignature", facts.caseId);
}
