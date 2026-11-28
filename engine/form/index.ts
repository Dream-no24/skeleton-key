import { PDFDocument } from "pdf-lib";
import type { Facts } from "../types.js";
import { UnsupportedFormStateError } from "../types.js";
import { fillLA } from "./la.js";
import { fillNE } from "./ne.js";

export type FormState = "LA" | "NE";

export interface FieldCoordinate {
  page: number; // 0-based page index
  x: number;
  y: number;
  size: number; // font size in points
  maxWidth?: number; // optional clipping width for long strings
}

export type CoordinateMap = { [fieldId: string]: FieldCoordinate };

/**
 * Fill the official state form with the provided facts.
 * Returns the filled PDF bytes as a Uint8Array.
 * Never throws for missing Facts fields — undefined fields are silently skipped.
 * Throws UnsupportedFormStateError for state codes other than "LA" or "NE".
 */
export async function fillForm(
  facts: Facts,
  state: FormState | string,
  templateBytes?: Uint8Array,
  declarationDate?: Date
): Promise<Uint8Array> {
  if (state !== "LA" && state !== "NE") {
    throw new UnsupportedFormStateError(state);
  }

  if (state === "NE") {
    return fillNE(facts, declarationDate ?? new Date());
  }

  // LA path
  let doc: PDFDocument;
  if (templateBytes) {
    doc = await PDFDocument.load(templateBytes);
  } else {
    doc = await PDFDocument.create();
    // Create 10 pages matching the LA form structure
    for (let i = 0; i < 10; i++) {
      doc.addPage();
    }
  }

  fillLA(doc, facts);
  return doc.save();
}
