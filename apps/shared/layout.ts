/**
 * Keeps the pinned button area from covering the last content row.
 * Publishes the active screen's button-area height as --actions-h; the CSS adds 16px.
 */
export function watchActionsHeight(): void {
  const root = document.documentElement;
  const update = (): void => {
    const el = document.querySelector<HTMLElement>(".step.active .actions");
    root.style.setProperty("--actions-h", `${el ? el.offsetHeight : 0}px`);
  };
  update();
  window.addEventListener("resize", update);
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(update);
    for (const el of Array.from(document.querySelectorAll(".actions"))) ro.observe(el);
  }
  new MutationObserver(update).observe(document.querySelector("main") ?? document.body, {
    attributes: true, subtree: true, attributeFilter: ["class"],
  });
}
