/** Keep a renderer resident while the room that owns it is active. */
export function mountModeledSurface(
  panels: Iterable<HTMLElement>,
  open: (signal: AbortSignal) => Promise<void>,
) {
  const surfaces = [...panels];
  let active: AbortController | undefined;
  const visible = new Set<Element>();
  const sync = () => {
    if (surfaces.every((panel) => panel.closest("[data-scene-room][hidden]"))) {
      active?.abort();
      active = undefined;
      return;
    }
    if (active || !visible.size) return;
    const request = new AbortController();
    active = request;
    void open(request.signal).catch(() => {
      // The scene viewport retains its loading state on a failed start.
    });
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
    sync();
  });
  for (const panel of surfaces) observer.observe(panel);
  return () => {
    observer.disconnect();
    active?.abort();
  };
}
