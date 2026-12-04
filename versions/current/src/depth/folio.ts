import type { PageMotion } from "../motion-preference";

type FolioWorld = NonNullable<Awaited<ReturnType<typeof import("./folio-world").openFolio>>>;

export type FolioMount = {
  readonly current: FolioWorld | undefined;
  subscribe(listener: () => void): () => void;
  dispose(): void;
};

export function mountFolio(root: HTMLElement, motion: PageMotion): FolioMount | undefined {
  const folio = root.querySelector<HTMLElement>("[data-folio]");
  const title = folio?.querySelector<HTMLElement>("[data-solid-lettering]");
  if (!folio || !title) return;

  const wide = matchMedia("(min-width: 961px)");
  const forced = matchMedia("(forced-colors: active)");
  const listeners = new Set<() => void>();
  let pending: AbortController | undefined;
  let world: FolioWorld | undefined;

  const notify = () => listeners.forEach((listener) => listener());
  const stop = () => {
    pending?.abort();
    pending = undefined;
    if (!world) return;
    const previous = world;
    world = undefined;
    // Detach the studies before closing the renderer they share.
    notify();
    previous.dispose();
  };
  const start = () => {
    stop();
    if (forced.matches) return;
    const request = new AbortController();
    pending = request;
    void import("./folio-world")
      .then(async ({ openFolio }) => {
        if (request.signal.aborted) return;
        const next = await openFolio(folio, title, wide.matches, motion, request.signal, stop);
        if (request.signal.aborted) next?.dispose();
        else if (next) {
          world = next;
          notify();
        }
      })
      .catch(() => {
        // The photographed surfaces and native title remain available.
      });
  };
  start();
  wide.addEventListener("change", start);
  forced.addEventListener("change", start);
  return {
    get current() { return world; },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      stop();
      listeners.clear();
      wide.removeEventListener("change", start);
      forced.removeEventListener("change", start);
    },
  };
}
