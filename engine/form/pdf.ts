import type { PDFPage } from "pdf-lib";
import type { FieldCoordinate } from "./index.js";

/**
 * Draw a text value at the given coordinate on a PDF page.
 * Silently skips the draw call when `value` is undefined or null.
 */
export function drawText(
  page: PDFPage,
  value: string | undefined,
  coord: FieldCoordinate
): void {
  if (value === undefined || value === null) return;
  page.drawText(value, {
    x: coord.x,
    y: coord.y,
    size: coord.size,
    maxWidth: coord.maxWidth,
  });
}

/**
 * Draw an "X" at the given coordinate to mark a checkbox.
 * Uses a slightly smaller font size for a cleaner checkbox mark.
 */
export function drawCheckbox(page: PDFPage, coord: FieldCoordinate): void {
  page.drawText("X", {
    x: coord.x,
    y: coord.y,
    size: coord.size,
  });
}
