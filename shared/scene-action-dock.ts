interface Dock {
  element: HTMLElement;
  controls: Map<HTMLElement, Comment>;
}

const docks = new WeakMap<HTMLElement, Dock>();
let compact: MediaQueryList | undefined;
// Below this clearance, the projected 44px targets in the press crowd one
// another or fixed chrome. The one disclosure leads to the same native links.
const minimumPhysicalHeight = 180;

/** Restore the authored links when there is room for the model's labels. */
export function restoreSceneActions(room: HTMLElement) {
  const dock = docks.get(room);
  if (!dock) return;
  const focused = document.activeElement;
  const wasToggle =
    focused === dock.element.querySelector("[data-scene-action-toggle]");
  for (const [control, marker] of dock.controls) marker.replaceWith(control);
  dock.element.remove();
  docks.delete(room);
  const next = wasToggle
    ? [...dock.controls.keys()].find(
        (control) =>
          !control.closest("[inert]") &&
          control.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          }),
      )
    : focused instanceof HTMLElement && dock.controls.has(focused)
      ? focused
      : undefined;
  next?.focus({ preventScroll: true });
}

/**
 * Keep one focus stop per key. The compact disclosure moves those same links
 * from the model's hit areas into a readable grid until it closes.
 */
export function dockSceneActions(
  room: HTMLElement,
  controls: readonly HTMLElement[],
  surface: "current" | "fair-comet",
  availableHeight: number,
) {
  compact ??= matchMedia("(max-width: 36rem), (max-height: 28rem)");
  const textOnly = availableHeight < minimumPhysicalHeight;
  if (!compact.matches && !textOnly) {
    restoreSceneActions(room);
    return;
  }
  let dock = docks.get(room);
  if (dock && !room.contains(dock.element)) {
    restoreSceneActions(room);
    dock = undefined;
  }
  if (!dock) {
    const element = document.createElement("nav");
    element.dataset.sceneActionDock = surface;
    element.setAttribute("aria-label", "Scene actions");
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.dataset.sceneActionToggle = "";
    toggle.textContent = "Show scene actions";
    toggle.setAttribute("aria-expanded", "false");
    const expand = (open: boolean) => {
      if (
        !open &&
        element.hasAttribute("data-scene-actions-only") &&
        element.contains(document.activeElement)
      )
        toggle.focus({ preventScroll: true });
      element.toggleAttribute("data-scene-action-expanded", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Hide scene actions" : "Show scene actions";
    };
    toggle.addEventListener("click", () =>
      expand(toggle.getAttribute("aria-expanded") !== "true"),
    );
    element.addEventListener("keydown", (event) => {
      if (
        event.key !== "Escape" ||
        !element.hasAttribute("data-scene-action-expanded")
      )
        return;
      event.stopPropagation();
      expand(false);
      toggle.focus();
    });
    element.addEventListener("click", (event) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-press-key]"))
        expand(false);
    });
    element.append(toggle);
    room.append(element);
    dock = { element, controls: new Map() };
    docks.set(room, dock);
  }
  const focused = document.activeElement;
  for (const control of controls) {
    if (!room.contains(control) || dock.controls.has(control)) continue;
    const marker = document.createComment("scene action");
    control.before(marker);
    dock.controls.set(control, marker);
    dock.element.append(control);
  }
  dock.element.toggleAttribute("data-scene-actions-only", textOnly);
  if (focused instanceof HTMLElement && dock.controls.has(focused)) {
    if (textOnly && !dock.element.hasAttribute("data-scene-action-expanded")) {
      dock.element
        .querySelector<HTMLButtonElement>("[data-scene-action-toggle]")
        ?.focus({ preventScroll: true });
    } else if (focused !== document.activeElement)
      focused.focus({ preventScroll: true });
  }
}
