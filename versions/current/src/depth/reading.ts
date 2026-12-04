/** Native reading, graphics failure, and forced colors share the same path. */
export function mountReadingSurface(
  root: HTMLElement,
  panels: Iterable<HTMLElement>,
  open: (signal: AbortSignal) => Promise<void>,
) {
  const contrast = matchMedia("(forced-colors: active)");
  const reading = root.querySelector<HTMLInputElement>("[data-reading-mode]");
  let active: AbortController | undefined;
  const visible = new Set<Element>();
  const sync = () => {
    if (contrast.matches || reading?.checked) {
      active?.abort();
      active = undefined;
      return;
    }
    if (active || !visible.size) return;
    const request = new AbortController();
    active = request;
    void open(request.signal).catch(() => {
      // The ordinary headings and controls own the document on a failed start.
    });
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sync();
  });
  for (const panel of panels) observer.observe(panel);
  contrast.addEventListener("change", sync);
  reading?.addEventListener("change", sync);
  return () => {
    observer.disconnect();
    contrast.removeEventListener("change", sync);
    reading?.removeEventListener("change", sync);
    active?.abort();
  };
}
