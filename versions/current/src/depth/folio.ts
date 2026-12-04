import type { PageMotion } from "../motion-preference";

export function mountFolio(root: HTMLElement, motion: PageMotion) {
  const folio = root.querySelector<HTMLElement>("[data-folio]");
  const title = folio?.querySelector<HTMLElement>("[data-solid-lettering]");
  if (!folio || !title) return () => {};

  const wide = matchMedia("(min-width: 961px)");
  const forced = matchMedia("(forced-colors: active)");
  let pending: AbortController | undefined;
  let dispose: (() => void) | undefined;

  const stop = () => {
    pending?.abort();
    pending = undefined;
    dispose?.();
    dispose = undefined;
  };
  const start = () => {
    stop();
    if (forced.matches) return;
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
  start();
  wide.addEventListener("change", start);
  forced.addEventListener("change", start);
  return () => {
    stop();
    wide.removeEventListener("change", start);
    forced.removeEventListener("change", start);
  };
}
