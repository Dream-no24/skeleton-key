import { PDFDocument } from "pdf-lib";
import type { Facts } from "../types.js";
import { UnsupportedFormStateError } from "../types.js";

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
 */
export async function fillForm(
  facts: Facts,
  state: FormState,
  templateBytes?: Uint8Array
): Promise<Uint8Array> {
  if (state !== "LA" && state !== "NE") {
    throw new UnsupportedFormStateError(state);
  }

  let doc: PDFDocument;
  if (templateBytes) {
    doc = await PDFDocument.load(templateBytes);
  } else {
    doc = await PDFDocument.create();
    doc.addPage();
  }

  // Full field-filling delegated to state-specific modules in later tasks.
  // For this stub: return the (possibly loaded) document bytes without overlay.
  return doc.save();
}
