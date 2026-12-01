import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Facts } from "../types.js";
import { sanitizeWinAnsiText } from "./pdf.js";

/**
 * Build the Nebraska Medicaid Community Engagement Declaration as a PDF.
 *
 * Creates a new pdf-lib document with a single page containing:
 *   - Header: "Nebraska Medicaid Community Engagement Declaration"
 *   - Enrollee name (facts.memberName, or blank)
 *   - Case ID (facts.caseId, or blank)
 *   - Qualifying activity (from the first MEETS clause reason, or blank)
 *   - Declaration date (declarationDate parameter, for purity)
 *
 * @param facts - The Facts object for the enrollee.
 * @param declarationDate - The date to print on the declaration (default: today).
 */
export async function fillNE(
  facts: Facts,
  declarationDate: Date = new Date()
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([612, 792]); // US Letter
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);

  const margin = 72; // 1 inch
  const pageWidth = 612;
  const contentWidth = pageWidth - margin * 2;
  let y = 720;

  function drawLine(
    text: string,
    x: number,
    yPos: number,
    size: number,
    useBold = false
  ): void {
    page.drawText(text, {
      x,
      y: yPos,
      size,
      font: useBold ? boldFont : font,
      maxWidth: contentWidth,
    });
  }

  // Header
  drawLine("Nebraska Medicaid Community Engagement Declaration", margin, y, 14, true);
  y -= 30;

  // Horizontal rule (simulated with a line of dashes)
  drawLine("-".repeat(60), margin, y, 10);
  y -= 24;

  // Enrollee name
  const name = sanitizeWinAnsiText(facts.memberName ?? "");
  drawLine("Enrollee Name:", margin, y, 11, true);
  drawLine(name || "(not provided)", margin + 140, y, 11);
  y -= 20;

  // Case ID
  const caseId = sanitizeWinAnsiText(facts.caseId ?? "");
  drawLine("Case ID:", margin, y, 11, true);
  drawLine(caseId || "(not provided)", margin + 140, y, 11);
  y -= 20;

  // Declaration date
  const dateStr = formatDate(declarationDate);
  drawLine("Declaration Date:", margin, y, 11, true);
  drawLine(dateStr, margin + 140, y, 11);
  y -= 30;

  // Qualifying activity section
  drawLine("Qualifying Activity:", margin, y, 11, true);
  y -= 18;
  drawLine(
    "(See attached documentation or complete the state verification form.)",
    margin,
    y,
    10
  );
  y -= 30;

  // Declaration text
  const declaration = [
    "I declare that the information above is true and correct to the best of my",
    "knowledge. I understand that providing false information may result in loss",
    "of benefits.",
  ];
  for (const line of declaration) {
    drawLine(line, margin, y, 10);
    y -= 16;
  }

  y -= 30;
  drawLine("Signature: _________________________", margin, y, 11);
  drawLine("Date: " + dateStr, margin + 300, y, 11);
  y -= 30;

  drawLine(
    "This is not an official agency decision. Submit to Nebraska DHHS.",
    margin,
    y,
    9
  );

  return doc.save();
}

function formatDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

export default fillNE;
