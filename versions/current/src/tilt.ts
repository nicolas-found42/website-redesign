import type { MotionPreference } from "./motion-preference";

/**
 * Pointer tilt for cards.
 *
 * A container marked `data-tilt` lends its cards a small perspective lean
 * toward the cursor — the same eased lean the flagship drawings use, applied
 * through `--tilt-x`/`--tilt-y` so the stylesheet owns every transform. The
 * cards themselves are never lifted out of the page's flow, keyboard focus
 * never moves, and without a fine pointer or with motion reduced nothing is
 * wired at all.
 */

/** Degrees at the edge of a card, small enough to stay calm. */
const MAX_TILT = 3.5;
const EASE = 0.12;

type TiltController = {
  container: HTMLElement;
  card: HTMLElement | null;
  target: { x: number; y: number };
  current: { x: number; y: number };
  frame: number;
};

export function mountTilt(
  root: ParentNode,
  motionPreference: MotionPreference,
): () => void {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  if (!fine.matches || motionPreference.matches) return () => {};

  const controllers: TiltController[] = [];

  const containers = [...root.querySelectorAll<HTMLElement>("[data-tilt]")];

  const cardOf = (target: EventTarget | null) =>
    target instanceof Element
      ? target.closest<HTMLElement>(`[data-tilt] > article`)
      : null;

  const tick = (controller: TiltController) => {
    controller.frame = 0;
    const { card, target, current } = controller;
    if (!card) return;
    // A card asked to rest snaps exactly to rest once the ease is spent,
    // instead of asymptotically carrying a fraction of a degree forever.
    if (
      target.x === 0 &&
      target.y === 0 &&
      Math.abs(current.x) < 0.05 &&
      Math.abs(current.y) < 0.05
    ) {
      current.x = 0;
      current.y = 0;
      card.style.setProperty("--tilt-x", "0deg");
      card.style.setProperty("--tilt-y", "0deg");
      return;
    }
    current.x += (target.x - current.x) * EASE;
    current.y += (target.y - current.y) * EASE;
    card.style.setProperty("--tilt-x", `${current.x.toFixed(3)}deg`);
    card.style.setProperty("--tilt-y", `${current.y.toFixed(3)}deg`);
    if (
      Math.abs(target.x - current.x) > 0.02 ||
      Math.abs(target.y - current.y) > 0.02
    )
      controller.frame = requestAnimationFrame(() => tick(controller));
  };

  const cleanups: (() => void)[] = containers.map((container) => {
    const controller: TiltController = {
      container,
      card: null,
      target: { x: 0, y: 0 },
      current: { x: 0, y: 0 },
      frame: 0,
    };
    controllers.push(controller);

    const onMove = (event: PointerEvent) => {
      // Capability is re-read per event, matching the drawings' pointer
      // depth: a session that pairs a mouse after loading under touch
      // still answers, and a touch-only session never leans.
      if (!fine.matches) return;
      const card = cardOf(event.target);
      if (card !== controller.card) {
        // The card the pointer left goes back to rest at once; the CSS's
        // 200ms transform transition does the easing, so no stale lean
        // survives while a different card leans.
        controller.card?.style.setProperty("--tilt-x", "0deg");
        controller.card?.style.setProperty("--tilt-y", "0deg");
        controller.card = card;
        controller.current.x = 0;
        controller.current.y = 0;
        controller.target.x = 0;
        controller.target.y = 0;
      }
      if (!card) return;
      const box = card.getBoundingClientRect();
      controller.target.x =
        ((event.clientX - box.left) / box.width - 0.5) * MAX_TILT * 2;
      controller.target.y =
        ((event.clientY - box.top) / box.height - 0.5) * MAX_TILT * -2;
      if (!controller.frame)
        controller.frame = requestAnimationFrame(() => tick(controller));
    };
    const onLeave = () => {
      // The pointer is gone: rest the card immediately and let the CSS
      // transition do the visible easing. The JS ease only serves tracking,
      // so resting never depends on frame timing.
      controller.target.x = 0;
      controller.target.y = 0;
      if (controller.frame) cancelAnimationFrame(controller.frame);
      controller.frame = 0;
      controller.current.x = 0;
      controller.current.y = 0;
      controller.card?.style.setProperty("--tilt-x", "0deg");
      controller.card?.style.setProperty("--tilt-y", "0deg");
      controller.card = null;
    };
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerleave", onLeave);
    return () => {
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerleave", onLeave);
    };
  });

  const onPreference = () => {
    if (!motionPreference.matches) return;
    controllers.forEach((controller) => {
      if (controller.frame) cancelAnimationFrame(controller.frame);
      controller.frame = 0;
      controller.card?.style.setProperty("--tilt-x", "0deg");
      controller.card?.style.setProperty("--tilt-y", "0deg");
      controller.card = null;
    });
  };
  motionPreference.addEventListener("change", onPreference);

  return () => {
    onPreference();
    motionPreference.removeEventListener("change", onPreference);
    cleanups.forEach((cleanup) => cleanup());
  };
}
