const painters = new WeakMap<HTMLCanvasElement, () => void>();

/** WebGL clears its drawing buffer after paint. Repaint only for a handoff. */
export function retainScenePainter(
  canvas: HTMLCanvasElement,
  paint: () => void,
) {
  painters.set(canvas, paint);
}

export function copySceneFrame(room: HTMLElement) {
  const sources = Array.from(room.querySelectorAll("canvas")).filter(
    (canvas) => {
      const rect = canvas.getBoundingClientRect();
      const style = getComputedStyle(canvas);
      return (
        canvas.width > 1 &&
        canvas.height > 1 &&
        rect.width > 1 &&
        rect.height > 1 &&
        rect.bottom > 0 &&
        rect.top < innerHeight &&
        style.visibility === "visible" &&
        style.display !== "none" &&
        style.opacity !== "0"
      );
    },
  );
  if (!sources.length) return;
  const still = document.createElement("canvas");
  still.width = innerWidth;
  still.height = innerHeight;
  const pixels = still.getContext("2d", { willReadFrequently: true });
  if (!pixels) return;
  pixels.fillStyle = "#25353e";
  pixels.fillRect(0, 0, still.width, still.height);
  try {
    for (const canvas of sources) {
      painters.get(canvas)?.();
      const { left, top, width, height } = canvas.getBoundingClientRect();
      pixels.drawImage(canvas, left, top, width, height);
    }
    return still;
  } catch {
    // A lost rendering context can leave a usable authored still.
    return undefined;
  }
}
