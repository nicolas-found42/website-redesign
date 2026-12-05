import { keepReadingPosition, waitForInquiry } from "./keep-reading-position";

const chrome = "#found42-hub-strip, .site-header, .preview-note";
const active = new Map<
  number,
  { control: Element; done: Promise<void>; release: () => void }
>();

export function waitForNativePress(surface: HTMLElement) {
  const inside = Array.from(active.values()).filter(({ control }) =>
    surface.contains(control),
  );
  if (inside.length) return Promise.all(inside.map(({ done }) => done));
}

export function trackNativePress(root: HTMLElement) {
  const listeners = new AbortController();
  const { signal } = listeners;
  let awaitingInquiry = false;

  function releaseChrome() {
    if (
      signal.aborted ||
      awaitingInquiry ||
      !document.body.hasAttribute("data-native-chrome-press") ||
      Array.from(active.values()).some(({ control }) => control.closest(chrome))
    )
      return;
    const waiting = waitForInquiry(root, signal);
    if (waiting) {
      awaitingInquiry = true;
      void waiting.then(() => {
        awaitingInquiry = false;
        releaseChrome();
      });
    } else {
      keepReadingPosition(root, () => {
        delete document.body.dataset.nativeChromePress;
      });
    }
  }

  function release(id: number) {
    active.get(id)?.release();
    active.delete(id);
    releaseChrome();
  }

  function clear() {
    for (const id of active.keys()) release(id);
  }

  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const control = event.target.closest("a, button, input, select, summary");
      if (!control?.closest(`${chrome}, [data-press]:not([data-press-live])`))
        return;
      if (control.closest(chrome)) document.body.dataset.nativeChromePress = "";
      let resolve!: () => void;
      const done = new Promise<void>((finish) => (resolve = finish));
      active.set(event.pointerId, { control, done, release: resolve });
    },
    { signal, capture: true, passive: true },
  );
  for (const event of ["pointerup", "pointercancel"] as const) {
    document.addEventListener(
      event,
      (event) => {
        const gesture = active.get(event.pointerId);
        if (!gesture) return;
        // Native activation dispatches its click after pointerup.
        setTimeout(() => {
          if (active.get(event.pointerId) === gesture) release(event.pointerId);
        }, 0);
      },
      { signal, capture: true, passive: true },
    );
  }
  window.addEventListener("blur", clear, { signal });
  return () => {
    listeners.abort();
    clear();
    delete document.body.dataset.nativeChromePress;
  };
}
