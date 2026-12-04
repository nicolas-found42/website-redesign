import type { PageMotion } from "../motion-preference";

export function mountFolio(root: HTMLElement, motion: PageMotion) {
  const folio = root.querySelector<HTMLElement>("[data-folio]");
  const title = folio?.querySelector<HTMLElement>("[data-solid-lettering]");
  const caption = folio?.querySelector<HTMLElement>(".exhibit-caption");
  if (!folio || !title || !caption) return () => {};

  const wide = matchMedia("(min-width: 961px)");
  const forced = matchMedia("(forced-colors: active)");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "folio-live-toggle";
  toggle.textContent = "Live folio";
  caption.append(toggle);
  let pending: AbortController | undefined;
  let dispose: (() => void) | undefined;
  let engaged = false;

  const stop = () => {
    pending?.abort();
    pending = undefined;
    dispose?.();
    dispose = undefined;
  };
  const reset = () => {
    stop();
    engaged = false;
    toggle.setAttribute("aria-pressed", "false");
    toggle.removeAttribute("aria-busy");
  };
  const start = () => {
    stop();
    if (!engaged || forced.matches) return;
    const request = new AbortController();
    pending = request;
    toggle.setAttribute("aria-busy", "true");
    void import("./folio-world")
      .then(async ({ openFolio }) => {
        if (request.signal.aborted) return;
        const close = await openFolio(
          folio,
          title,
          wide.matches,
          motion,
          request.signal,
          reset,
        );
        if (request.signal.aborted) close?.();
        else {
          pending = undefined;
          dispose = close;
          toggle.removeAttribute("aria-busy");
        }
      })
      .catch(() => {
        if (!request.signal.aborted) reset();
      });
  };
  const flip = () => {
    if (engaged) return reset();
    engaged = true;
    toggle.setAttribute("aria-pressed", "true");
    start();
  };
  const syncContrast = () => {
    toggle.hidden = forced.matches;
    if (forced.matches) reset();
  };
  reset();
  syncContrast();
  toggle.addEventListener("click", flip);
  wide.addEventListener("change", start);
  forced.addEventListener("change", syncContrast);
  return () => {
    reset();
    toggle.remove();
    toggle.removeEventListener("click", flip);
    wide.removeEventListener("change", start);
    forced.removeEventListener("change", syncContrast);
  };
}
