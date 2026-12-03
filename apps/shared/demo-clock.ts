/**
 * Fixed demo clock. Bundled sample documents are dated for early December
 * 2026, so the sample flow pretends "today" is this date. Real photos use the
 * real clock.
 */
export const DEMO_TODAY_ISO = "2026-12-03";
export const DEMO_DATE_LINE = "Demo date: Dec 3, 2026";

/** The clock for one flow: the fixed demo date for samples, else the real time. */
export function clockNow(useDemo: boolean): Date {
  return useDemo ? new Date(`${DEMO_TODAY_ISO}T00:00:00Z`) : new Date();
}

/** Whole days from `now` until a YYYY-MM-DD deadline (rounded up). NaN if unparsable. */
export function daysUntil(deadline: string, now: Date): number {
  return Math.ceil((new Date(deadline).getTime() - now.getTime()) / 86_400_000);
}

/** Show or clear the small demo-date line under the days-left banner. */
export function renderDemoLine(banner: HTMLElement, useDemo: boolean): void {
  const id = `${banner.id}-demo-date`;
  let line = document.getElementById(id);
  if (!useDemo) {
    line?.remove();
    return;
  }
  if (!line) {
    line = document.createElement("p");
    line.id = id;
    line.className = "p small demo-date";
    banner.insertAdjacentElement("afterend", line);
  }
  line.textContent = DEMO_DATE_LINE;
}
