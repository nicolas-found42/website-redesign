import type { PageMotion } from "../motion-preference";

export function mountFolio(root: HTMLElement, motion: PageMotion) {
  const folio = root.querySelector<HTMLElement>("[data-folio]");
  const title = folio?.querySelector<HTMLElement>("[data-solid-lettering]");
  if (!folio || !title) return () => {};

  const wide = matchMedia("(min-width: 961px)");
  const forced = matchMedia("(forced-colors: active)");
  let pending: AbortController | undefined;
  let dispose: (() => void) | undefined;
  let near = false;
  let idle = 0;
  let afterDelay = 0;

  const stop = () => {
    if (idle) cancelIdleCallback(idle);
    idle = 0;
    clearTimeout(afterDelay);
    pending?.abort();
    pending = undefined;
    dispose?.();
    dispose = undefined;
  };
  const start = () => {
    stop();
    if (!near || forced.matches) return;
    const request = new AbortController();
    pending = request;
    void import("./folio-world")
      .then(async ({ openFolio }) => {
        if (request.signal.aborted) return;
        const close = await openFolio(
          folio,
          title,
          wide.matches,
          motion,
          request.signal,
          stop,
        );
        if (request.signal.aborted) close?.();
        else dispose = close;
      })
      .catch(() => {
        // The visually identical CSS surfaces and native title remain available.
      });
  };
  const queue = () => {
    stop();
    if (!near || forced.matches) return;
    if (typeof requestIdleCallback === "function")
      idle = requestIdleCallback(start, { timeout: 750 });
    else afterDelay = window.setTimeout(start, 150);
  };
  const observer = new IntersectionObserver(([entry]) => {
    const next = entry.isIntersecting;
    if (next === near) return;
    near = next;
    if (near && !dispose && !pending) queue();
    else if (!near && !dispose) stop();
  });
  observer.observe(folio);
  wide.addEventListener("change", queue);
  forced.addEventListener("change", queue);
  return () => {
    stop();
    observer.disconnect();
    wide.removeEventListener("change", queue);
    forced.removeEventListener("change", queue);
  };
}
