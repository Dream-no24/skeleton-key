/**
 * Sample_Mode gate for the public demo.
 *
 * When window.__SAMPLE_MODE__ is true, every file input is disabled
 * (bundled samples are used instead), and drag-drop / paste are blocked,
 * so real documents can never be uploaded to the demo.
 */

export interface SampleDoc {
  file: string;
  label: string;
  kind: "notice" | "proof";
  state?: "LA" | "NE";
}

export const SAMPLE_DOCS: SampleDoc[] = [
  { file: "sample-notice-la.png", label: "Notice — Louisiana (sample)", kind: "notice", state: "LA" },
  { file: "sample-notice-ne.png", label: "Notice — Nebraska (sample)", kind: "notice", state: "NE" },
  { file: "sample-paystub-1.png", label: "Pay stub 1 (sample)", kind: "proof" },
  { file: "sample-paystub-2.png", label: "Pay stub 2 (sample)", kind: "proof" },
  { file: "sample-school-enrollment.png", label: "School enrollment letter (sample)", kind: "proof" },
  { file: "sample-volunteer-letter.png", label: "Volunteer letter (sample)", kind: "proof" },
];

/** Is the demo running in Sample_Mode? (window is globalThis in browsers.) */
export function isSampleMode(
  w: { __SAMPLE_MODE__?: boolean } = globalThis as { __SAMPLE_MODE__?: boolean }
): boolean {
  return w.__SAMPLE_MODE__ === true;
}

/** Minimal event shape used by the drop/paste guards (testable without a DOM). */
export interface GuardedEvent {
  preventDefault(): void;
  dataTransfer?: { files?: unknown[] };
  clipboardData?: { files?: unknown[] };
}

/**
 * Build the guard used for drag-drop and paste while Sample_Mode is active.
 * Every incoming event is cancelled — no file ever reaches the page.
 */
export function makeSampleModeGuard(active: () => boolean) {
  return (evt: GuardedEvent): void => {
    if (!active()) return;
    evt.preventDefault();
  };
}

/**
 * Gate one file input for Sample_Mode.
 * - When active: disables the input (the demo never accepts a file) and
 *   blocks drag-drop and paste. The page shows one "do not upload real
 *   documents" line in its info strip.
 * - When inactive: the input stays a normal camera/file picker.
 */
export function gateFileInput(inputEl: HTMLInputElement): void {
  const guard = makeSampleModeGuard(() => isSampleMode());
  inputEl.addEventListener("dragover", guard as EventListener);
  inputEl.addEventListener("drop", guard as EventListener);
  if (typeof document !== "undefined") {
    document.addEventListener("dragover", guard as EventListener, false);
    document.addEventListener("drop", guard as EventListener, false);
    document.addEventListener("paste", guard as EventListener, false);
  }

  if (isSampleMode()) inputEl.disabled = true;
}

/** Fetch a bundled sample document from /samples and wrap it in a File. */
export async function loadSampleFile(doc: SampleDoc): Promise<File> {
  const response = await fetch(`/samples/${doc.file}`);
  if (!response.ok) {
    throw new Error(`Could not load sample ${doc.file} (${response.status})`);
  }
  const blob = await response.blob();
  return new File([blob], doc.file, {
    type: blob.type || "image/png",
  });
}

/** Read a File as base64 (without the data: prefix). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
