import type { CoordinateMap, FieldCoordinate } from "./index.js";
import type { PDFDocument, PDFPage } from "pdf-lib";
import type { Facts } from "../types.js";
import { sanitizeWinAnsiText } from "./pdf.js";

/**
 * Coordinate map for the Louisiana Medicaid Community Engagement Verification Form.
 * Issued 2026-11-04. Source: docs/sources/la-verification-form.pdf.
 *
 * Pages are 0-indexed. The form has 10 pages:
 *   0 — Cover / instructions (page 1)
 *   1 — Definitions (page 2)
 *   2 — Member Information (page 3) ← member name, SSN, DOB, case ID; activity checkboxes
 *   3 — Section A: Working (page 4)
 *   4 — Section B: Education (page 5)
 *   5 — Section C: Work Programs (page 6)
 *   6 — Section D: Volunteering / Community Service (page 7)
 *   7 — Section E: Caretaker Relative / Family Caregiver (page 8)
 *   8 — Section F: Medically Frail (page 9)
 *   9 — Section G: Read and Sign (page 10)
 *
 * Coordinate system: pdf-lib origin is bottom-left. US Letter page = 612 × 792 pts.
 *
 * Derived from pdftotext -bbox-layout word boxes (origin top-left).
 * Conversion: pdf-lib y = 792 − yMax + 3  (baseline of the glyph row).
 * Text fields: x = label_xMax + 6, y = 792 − label_yMax + 3.
 * Checkboxes:  x = (□_xMin + □_xMax)/2 − size/2,
 *              y = 792 − (□_yMin + □_yMax)/2 − size/2  (top-left of "X" glyph).
 * size=10 so half-size=5; centers shift by 5 each axis.
 */
export const LA_COORDINATE_MAP: CoordinateMap = {
  // ── Page 2 (index 2): Member Information ──────────────────────────────────
  // "Member Name:"  label xMax=104.2, yMax=89.1 → text at x=110.2, y=705.9
  memberName:        { page: 2, x: 110, y: 706, size: 10, maxWidth: 380 },
  // "Case ID Number:"  label "Number:" xMax=110.2, yMax=146.7 → text at x=116.2, y=648.3
  caseIdMember:      { page: 2, x: 116, y: 648, size: 10, maxWidth: 200 },

  // ── Page 2 (index 2): Activity checkboxes — □ glyph boxes, pdftotext page 3 ──
  // □ Working    xMin=36.0,yMin=243.8,xMax=48.7,yMax=272.5 → center(42.3,258.2) → pdflib(37,529)
  checkWorking:      { page: 2, x: 37, y: 529, size: 10 },
  // □ Education  xMin=36.0,yMin=286.1,xMax=48.7,yMax=314.8 → center(42.3,300.4) → pdflib(37,487)
  checkEducation:    { page: 2, x: 37, y: 487, size: 10 },
  // □ Work program (Participating)  xMin=36.0,yMin=357.2,xMax=48.7,yMax=385.9 → center(42.3,371.5) → pdflib(37,416)
  checkWorkProgram:  { page: 2, x: 37, y: 416, size: 10 },
  // □ Volunteering  xMin=36.0,yMin=413.9,xMax=48.7,yMax=442.6 → center(42.3,428.2) → pdflib(37,359)
  checkVolunteering: { page: 2, x: 37, y: 359, size: 10 },
  // □ Caretaker  xMin=36.0,yMin=470.6,xMax=48.7,yMax=499.3 → center(42.3,484.9) → pdflib(37,302)
  checkCaretaker:    { page: 2, x: 37, y: 302, size: 10 },
  // □ Medically frail  xMin=36.0,yMin=512.9,xMax=48.7,yMax=541.6 → center(42.3,527.2) → pdflib(37,260)
  checkMedicallyFragile: { page: 2, x: 37, y: 260, size: 10 },

  // ── Page 3 (index 3): Section A — Working ─────────────────────────────────
  // Employer name line  (Employer's Name: label xMax=88.0, yMax=140.4)
  employerName:      { page: 3, x: 94,  y: 655, size: 10, maxWidth: 350 },
  // Work-hours summary (Employer's … pay: label xMax=95.6, yMax=121.5)
  workHoursSummary:  { page: 3, x: 102, y: 674, size: 10, maxWidth: 300 },
  // Pay-frequency checkboxes (pdftotext page 4, □ glyph boxes, all yMin≈348.9,yMax≈377.5)
  // y_center = (348.9+377.5)/2 = 363.2 → pdflib y = 792−363.2−5 = 423.8 ≈ 424
  // □ Weekly      xMin=36.2,xMax=48.9  → x_center=42.6−5=38
  checkPayWeekly:    { page: 3, x: 38,  y: 424, size: 10 },
  // □ Bi-weekly   xMin=93.1,xMax=105.8 → x_center=99.5−5=95
  checkPayBiWeekly:  { page: 3, x: 95,  y: 424, size: 10 },
  // □ Semi-monthly xMin=162.4,xMax=175.0 → x_center=168.7−5=164
  checkPaySemiMonthly: { page: 3, x: 164, y: 424, size: 10 },
  // □ Monthly     xMin=254.4,xMax=267.1 → x_center=260.8−5=256
  checkPayMonthly:   { page: 3, x: 256, y: 424, size: 10 },
  // □ Self-employed xMin=317.7,xMax=330.4 → x_center=324.0−5=319
  checkPaySelfEmployed: { page: 3, x: 319, y: 424, size: 10 },
  // □ Unpaid work xMin=411.6,xMax=424.3 → x_center=418.0−5=413
  checkPayUnpaid:    { page: 3, x: 413, y: 424, size: 10 },
  // Seasonal Yes/No (pdftotext page 4, □ boxes at yMin≈377.7,yMax≈406.3)
  // y_center = (377.7+406.3)/2 = 392.0 → pdflib y = 792−392.0−5 = 395
  // □ Seasonal Yes xMin=161.3,xMax=174.0 → x_center=167.6−5=163
  checkSeasonalYes:  { page: 3, x: 163, y: 395, size: 10 },
  // □ Seasonal No  xMin=198.3,xMax=211.0 → x_center=204.7−5=200
  checkSeasonalNo:   { page: 3, x: 200, y: 395, size: 10 },

  // ── Page 4 (index 4): Section B — Education ───────────────────────────────
  checkHalfTime:     { page: 4, x: 95,  y: 540, size: 10 },
  checkFullTime:     { page: 4, x: 95,  y: 560, size: 10 },
  schoolName:        { page: 4, x: 160, y: 650, size: 10, maxWidth: 380 },

  // ── Page 5 (index 5): Section C — Work Programs ───────────────────────────
  programName:       { page: 5, x: 160, y: 650, size: 10, maxWidth: 380 },
  workProgramHours:  { page: 5, x: 160, y: 580, size: 10, maxWidth: 60 },

  // ── Page 6 (index 6): Section D — Volunteering / Community Service ─────────
  communityServiceHours: { page: 6, x: 160, y: 580, size: 10, maxWidth: 60 },

  // ── Page 7 (index 7): Section E — Caretaker ───────────────────────────────
  caretakerSelfName: { page: 7, x: 180, y: 650, size: 10, maxWidth: 280 },

  // ── Page 8 (index 8): Section F — Medically Frail ─────────────────────────
  medicallyFragileName: { page: 8, x: 160, y: 650, size: 10, maxWidth: 280 },

  // ── Page 9 (index 9): Section G — Signature / Case ID ─────────────────────
  sigName:           { page: 9, x: 200, y: 580, size: 10, maxWidth: 350 },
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
    const sanitized = sanitizeWinAnsiText(value);
    if (sanitized.length === 0) return;
    const coord = LA_COORDINATE_MAP[fieldId];
    if (!coord) return;
    const p = page(coord.page);
    if (!p) return;
    p.drawText(sanitized, {
      x: coord.x,
      y: coord.y,
      size: coord.size,
      ...(coord.maxWidth !== undefined ? { maxWidth: coord.maxWidth } : {}),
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

  // Page 2 (index 2): Member Information
  text("memberName", facts.memberName);
  text("caseIdMember", facts.caseId);

  // Page 2 (index 2): Activity checkboxes — derived from □ glyph positions on the form
  checkbox("checkWorking", facts.workHoursThisMonth !== undefined && facts.workHoursThisMonth > 0);
  checkbox("checkEducation", facts.educationEnrolledHalfTime === true);
  checkbox(
    "checkWorkProgram",
    facts.workProgramHoursThisMonth !== undefined && facts.workProgramHoursThisMonth > 0
  );
  checkbox(
    "checkVolunteering",
    facts.communityServiceHoursThisMonth !== undefined &&
      facts.communityServiceHoursThisMonth > 0
  );
  checkbox(
    "checkCaretaker",
    facts.isCaretakerOfChildUnder14 === true || facts.isCaretakerOfDisabledIndividual === true
  );
  checkbox("checkMedicallyFragile", facts.isMedicallyFragile === true);

  // Section A: Working (page index 3)
  if (facts.workHoursThisMonth !== undefined) {
    text("workHoursSummary", String(facts.workHoursThisMonth) + " hrs/month average");
  }
  checkbox("checkSeasonalYes", facts.isSeasonalWorker === true);
  checkbox("checkSeasonalNo", facts.isSeasonalWorker === false && facts.workHoursThisMonth !== undefined);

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
