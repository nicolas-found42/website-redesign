/** Keep a renderer resident while the room that owns it is active. */
export function mountModeledSurface(
  panels: Iterable<HTMLElement>,
  open: (signal: AbortSignal) => Promise<void>,
) {
  const rooms = new Set<HTMLElement>();
  for (const panel of panels) {
    const room = panel.closest<HTMLElement>("[data-scene-room]");
    if (room) rooms.add(room);
  }
  let active: AbortController | undefined;
  const sync = () => {
    if ([...rooms].every((room) => room.hidden)) {
      active?.abort();
      active = undefined;
      return;
    }
    if (active) return;
    const request = new AbortController();
    active = request;
    void open(request.signal).catch(() => {
      // The scene viewport keeps a modeled frame visible on a failed start.
    });
  };
  const observer = new MutationObserver(sync);
  for (const room of rooms) {
    observer.observe(room, { attributes: true, attributeFilter: ["hidden"] });
    room.addEventListener("found42sceneleave", sync);
  }
  sync();
  return () => {
    observer.disconnect();
    for (const room of rooms)
      room.removeEventListener("found42sceneleave", sync);
    active?.abort();
  };
}
