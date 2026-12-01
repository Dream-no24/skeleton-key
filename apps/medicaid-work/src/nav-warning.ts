/**
 * Navigation warning for Step 4 (form download).
 *
 * If the user tries to leave without downloading the filled PDF, the
 * beforeunload handler sets event.returnValue so the browser shows
 * "Your filled form will not be saved — download it first".
 */

export interface NavWarning {
  /** Attach this to window as the "beforeunload" listener. */
  handler(evt: { preventDefault(): void; returnValue?: unknown }): void;
  /** Call when the PDF download link is used. */
  markDownloaded(): void;
  /** True once the user has downloaded the filled form. */
  isDownloaded(): boolean;
}

export const NAV_WARNING_MESSAGE =
  "Your filled form will not be saved — download it first";

export function createNavWarning(): NavWarning {
  let downloaded = false;
  return {
    handler(evt) {
      if (downloaded) return;
      evt.preventDefault();
      // Legacy browsers require a string returnValue; modern ones just need it set.
      evt.returnValue = NAV_WARNING_MESSAGE;
    },
    markDownloaded() {
      downloaded = true;
    },
    isDownloaded() {
      return downloaded;
    },
  };
}
