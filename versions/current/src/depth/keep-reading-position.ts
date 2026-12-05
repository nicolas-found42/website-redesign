import { sceneScrollTop, scrollSceneBy } from "./scene-viewport";

/** Delay a layout promotion while the native inquiry owns the viewport. */
export function waitForInquiry(surface: HTMLElement, signal: AbortSignal) {
  const inquiry = surface
    .closest("#app")
    ?.querySelector<HTMLDialogElement>(".site-dialog[open]");
  if (!inquiry || signal.aborted) return;
  return new Promise<void>((resume) => {
    const ready = () => {
      inquiry.removeEventListener("close", ready);
      signal.removeEventListener("abort", ready);
      resume();
    };
    inquiry.addEventListener("close", ready, { once: true });
    signal.addEventListener("abort", ready, { once: true });
  });
}

/** Keep the section under the reader still while a surface changes the flow. */
export function keepReadingPosition(surface: HTMLElement, change: () => void) {
  const main = surface.closest("#app")?.querySelector("#main");
  const line = innerHeight / 2;
  const section = sceneScrollTop()
    ? Array.from(main?.children ?? []).find((candidate) => {
        const bounds = candidate.getBoundingClientRect();
        return bounds.top < line && bounds.bottom > line;
      })
    : undefined;
  const before = section?.getBoundingClientRect().top;
  change();
  if (section && before !== undefined) {
    const shift = section.getBoundingClientRect().top - before;
    if (Math.abs(shift) > 0.5)
      scrollSceneBy({ top: shift, behavior: "instant" });
  }
}
