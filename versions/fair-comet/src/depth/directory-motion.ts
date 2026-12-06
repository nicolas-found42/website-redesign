export function directoryMotion(
  stage: HTMLElement,
  requestFrame: () => void,
  staticMotion: () => boolean,
) {
  const owner = stage.ownerDocument;
  const navigation = stage.querySelector("[data-world-directory]");
  let progress = 0;
  let animation = 0;
  let focusFrame = 0;
  let focusKey: "directory" | "directory-close" | undefined;
  let activationFocus: Element | null;

  function dismissOnEscape(event: KeyboardEvent) {
    if (event.defaultPrevented || event.key !== "Escape") return;
    if (
      owner.querySelector("dialog[open]") ||
      event
        .composedPath()
        .some((node) => node instanceof HTMLDialogElement && node.open)
    )
      return;
    const activeDirectory = owner.activeElement?.closest(
      "[data-world-directory]",
    );
    if (activeDirectory && activeDirectory !== navigation) return;
    const bounds = stage.getBoundingClientRect();
    if (bounds.bottom <= 0 || bounds.top >= innerHeight) return;
    event.preventDefault();
    move(false, event);
  }

  function move(open: boolean, activation?: Event) {
    const destination = Number(open);
    cancelAnimationFrame(animation);
    cancelAnimationFrame(focusFrame);
    animation = focusFrame = 0;
    const fromKeyboard =
      activation instanceof KeyboardEvent ||
      (activation instanceof MouseEvent && activation.detail === 0);
    focusKey = undefined;
    if (fromKeyboard) {
      activationFocus = owner.activeElement;
      focusKey = open ? "directory-close" : "directory";
    }
    if (open) owner.addEventListener("keydown", dismissOnEscape);
    else owner.removeEventListener("keydown", dismissOnEscape);
    stage.dataset.worldMoving = "";
    if (staticMotion()) {
      progress = destination;
      requestFrame();
      return;
    }
    const start = progress;
    const first = performance.now();
    function step(now: number) {
      const elapsed = staticMotion() ? 1 : Math.min(1, (now - first) / 420);
      progress =
        elapsed === 1 ? destination : start + (destination - start) * elapsed;
      animation = elapsed < 1 ? requestAnimationFrame(step) : 0;
      requestFrame();
    }
    animation = requestAnimationFrame(step);
  }

  return {
    get progress() {
      return progress;
    },
    move,
    presented(value: number) {
      if (value !== progress || animation) return;
      delete stage.dataset.worldMoving;
      if (value === 1) stage.dataset.worldOpen = "";
      else delete stage.dataset.worldOpen;
      const key = focusKey;
      if (!key) return;
      focusKey = undefined;
      const focused = activationFocus;
      // Renderers publish the projected controls in the same frame as this call.
      focusFrame = requestAnimationFrame(() => {
        focusFrame = 0;
        if (owner.querySelector("dialog[open]")) return;
        if (
          owner.activeElement !== owner.body &&
          owner.activeElement !== focused
        )
          return;
        const control = navigation?.querySelector<HTMLElement>(
          `[data-world-key="${key}"][data-world-visible]`,
        );
        if (control?.getClientRects().length)
          control.focus({ preventScroll: true });
      });
    },
    reset() {
      owner.removeEventListener("keydown", dismissOnEscape);
      cancelAnimationFrame(animation);
      cancelAnimationFrame(focusFrame);
      animation = focusFrame = progress = 0;
      focusKey = undefined;
      delete stage.dataset.worldMoving;
      delete stage.dataset.worldOpen;
    },
  };
}
