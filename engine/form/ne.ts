import { PDFDocument } from "pdf-lib";
import type { Facts } from "../types.js";

/**
 * Nebraska plain-text declaration builder.
 * Full implementation comes in Task 29. This stub creates a blank
 * one-page PDF document.
 */
export async function fillNE(
  facts: Facts,
  declarationDate: Date = new Date()
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage();
  return doc.save();
}

export default fillNE;
