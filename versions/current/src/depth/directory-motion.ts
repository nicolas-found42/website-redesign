export function directoryMotion(
  stage: HTMLElement,
  requestFrame: () => void,
  staticMotion: () => boolean,
) {
  let progress = 0;
  let animation = 0;

  return {
    get progress() {
      return progress;
    },
    move(open: boolean) {
      const destination = Number(open);
      cancelAnimationFrame(animation);
      stage.dataset.worldMoving = "";
      stage.dataset.worldOpen = "";
      if (staticMotion()) {
        progress = destination;
        requestFrame();
        return;
      }
      const start = progress;
      const first = performance.now();
      function step(now: number) {
        const elapsed = Math.min(1, (now - first) / 420);
        progress = start + (destination - start) * elapsed;
        animation = elapsed < 1 ? requestAnimationFrame(step) : 0;
        requestFrame();
      }
      animation = requestAnimationFrame(step);
    },
    presented(value: number) {
      if (value !== progress || animation) return;
      delete stage.dataset.worldMoving;
      if (value === 1) stage.dataset.worldOpen = "";
      else delete stage.dataset.worldOpen;
    },
    reset() {
      cancelAnimationFrame(animation);
      animation = progress = 0;
      delete stage.dataset.worldMoving;
      delete stage.dataset.worldOpen;
    },
  };
}
