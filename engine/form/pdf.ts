import type { PDFPage } from "pdf-lib";
import type { FieldCoordinate } from "./index.js";

/**
 * Reduce a string to characters the standard WinAnsi font can encode.
 * Control characters and non-Latin text are dropped (or turned into
 * spaces) so form filling never throws on odd input.
 */
export function sanitizeWinAnsiText(value: string): string {
  let out = "";
  for (const ch of value) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 0x20 && cp <= 0x7e) out += ch;
    else if (cp === 0xa0) out += " ";
    // WinAnsi also covers Latin-1 range; keep 0xa1–0xff
    else if (cp >= 0xa1 && cp <= 0xff) out += ch;
  }
  return out;
}

/**
 * Draw a text value at the given coordinate on a PDF page.
 * Silently skips the draw call when `value` is undefined or null,
 * or when sanitizing leaves nothing printable.
 */
export function drawText(
  page: PDFPage,
  value: string | undefined,
  coord: FieldCoordinate
): void {
  if (value === undefined || value === null) return;
  const text = sanitizeWinAnsiText(value);
  if (text.length === 0) return;
  page.drawText(text, {
    x: coord.x,
    y: coord.y,
    size: coord.size,
    ...(coord.maxWidth !== undefined ? { maxWidth: coord.maxWidth } : {}),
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
