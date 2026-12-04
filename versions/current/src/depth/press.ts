import type { PageMotion } from "../motion-preference";
import type { PressScreen } from "./press-frame";

export function mountPress(root: HTMLElement, preference: PageMotion) {
  const stage = root.querySelector<HTMLElement>("[data-press-stage]");
  const radio = root.querySelector<HTMLInputElement>("[data-reading-mode]");
  if (!stage || !radio) return () => {};
  const region = stage.closest<HTMLElement>("[data-press]");
  const status = stage.querySelector<HTMLElement>("[role=status]");
  if (!region || !status) return () => {};

  const portrait = matchMedia("(max-width: 700px)");
  const contrast = matchMedia("(forced-colors: active)");
  const links = Array.from(
    region.querySelectorAll<HTMLAnchorElement>("[data-press-key]"),
  );
  const workflow = links.find((link) => link.dataset.pressKey === "workflows");
  const back = links.find((link) => link.dataset.pressKey === "return");
  const explore = links.find(
    (link) => link.dataset.pressKey === "explore-workflows",
  );
  if (!workflow || !back || !explore) return () => {};

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  let request: AbortController | undefined;
  let view: PressScreen | undefined;
  let selected = 0;
  let current = 0;
  let animation = 0;
  let pendingFocus: HTMLElement | undefined;
  let lost = false;
  let queued = false;
  let drawing = false;
  const keyNames = links.map((link) => link.dataset.pressKey!);
  const observer = new ResizeObserver(() => size());

  function disposeView() {
    request?.abort();
    request = undefined;
    observer.disconnect();
    cancelAnimationFrame(animation);
    animation = 0;
    view?.canvas.remove();
    view?.dispose();
    view = undefined;
    delete region!.dataset.pressLive;
    delete region!.dataset.pressSizing;
    delete region!.dataset.workflows;
    pendingFocus = undefined;
  }

  function settle(position: number) {
    if (!view) return;
    current = position;
    paint();
  }

  function paint() {
    const screen = view;
    if (!screen) return;
    if (drawing) {
      queued = true;
      return;
    }
    const { width, height } = stage!.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const progress = current;
    drawing = true;
    void screen
      .render({
        frame: { width, height, ratio: devicePixelRatio },
        progress,
        keys: keyNames,
      })
      .then((positions) => {
        if (view !== screen) return;
        for (const link of links) {
          const position = positions[link.dataset.pressKey!];
          if (!position) continue;
          Object.assign(link.style, {
            left: `${position.left}px`,
            top: `${position.top}px`,
            width: `${position.width}px`,
            height: `${position.height}px`,
          });
        }
        if (!animation && progress === selected) {
          if (progress === 1) region!.dataset.workflows = "";
          else delete region!.dataset.workflows;
          const label =
            progress === 1 ? "Workflows station" : "Opening station";
          if (status!.textContent !== label) status!.textContent = label;
          const focus = pendingFocus;
          pendingFocus = undefined;
          delete region!.dataset.pressSizing;
          region!.dataset.pressLive = "";
          if (focus) {
            const target = focus.getClientRects().length
              ? focus
              : selected
                ? explore!
                : workflow!;
            target.focus({ preventScroll: true });
          }
        }
      })
      .catch(() => {
        if (view === screen) disposeView();
      })
      .finally(() => {
        drawing = false;
        if (queued) {
          queued = false;
          paint();
        }
      });
  }

  function size() {
    if (!view) return;
    const frame = stage!.getBoundingClientRect();
    if (frame.width < 1 || frame.height < 1) return;
    paint();
  }

  async function rebuild() {
    const previousFocus = links.find((link) => link === document.activeElement);
    disposeView();
    if (contrast.matches || radio!.checked || lost) return;
    const loading = new AbortController();
    request = loading;
    try {
      const { openPressScreen } = await import("./press-screen");
      if (loading.signal.aborted) return;
      const press = await openPressScreen(
        portrait.matches,
        loading.signal,
        () => {
          const focus = links.find((link) => link === document.activeElement);
          lost = true;
          disposeView();
          if (focus) {
            if (focus.getClientRects().length)
              focus.focus({ preventScroll: true });
            else radio!.focus({ preventScroll: true });
          }
        },
      );
      if (loading.signal.aborted) {
        press.dispose();
        return;
      }
      view = press;
      stage!.prepend(press.canvas);
      region!.dataset.pressSizing = "";
      pendingFocus = previousFocus;
      observer.observe(stage!);
      settle(selected);
    } catch {
      if (request === loading) disposeView();
    }
  }

  function travel(position: number, focus?: HTMLElement) {
    cancelAnimationFrame(animation);
    animation = 0;
    selected = position;
    pendingFocus = focus;
    if (preference.matches || document.hidden || current === position) {
      settle(position);
      return;
    }
    const from = current;
    const start = performance.now();
    function tick(now: number) {
      const progress = Math.min(
        1,
        (now - start) / (1600 * Math.abs(from - position)),
      );
      current = from + (position - from) * progress ** 2 * (3 - 2 * progress);
      if (progress === 1) {
        animation = 0;
        settle(position);
      } else {
        paint();
        animation = requestAnimationFrame(tick);
      }
    }
    animation = requestAnimationFrame(tick);
  }

  function choose(event: MouseEvent, destination: number, focus: HTMLElement) {
    if (
      !view ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    const fragment = destination === 1 ? "#press-workflows" : "#hero";
    if (location.hash !== fragment) history.pushState(null, "", fragment);
    travel(destination, focus);
  }

  const syncHistory = () => {
    if (location.hash === "#press-workflows") travel(1, explore);
    else if (selected === 1) travel(0, workflow);
  };
  const pause = () => {
    if (animation && (preference.matches || document.hidden)) {
      cancelAnimationFrame(animation);
      animation = 0;
      settle(selected);
    }
  };

  selected = Number(location.hash === "#press-workflows");
  workflow.addEventListener("click", (event) => choose(event, 1, explore), {
    signal,
  });
  back.addEventListener("click", (event) => choose(event, 0, workflow), {
    signal,
  });
  radio.hidden = false;
  radio.addEventListener("change", () => void rebuild(), { signal });
  portrait.addEventListener("change", () => void rebuild(), { signal });
  contrast.addEventListener("change", () => void rebuild(), { signal });
  addEventListener("popstate", syncHistory, { signal });
  document.addEventListener("visibilitychange", pause, { signal });
  preference.addEventListener("change", pause);
  void rebuild();
  return () => {
    lifecycle.abort();
    preference.removeEventListener("change", pause);
    disposeView();
  };
}
