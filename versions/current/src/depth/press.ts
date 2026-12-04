import type { PageMotion } from "../motion-preference";
import type { PressScreen } from "./press-frame";

const shots = {
  strike: { time: 0, hash: "#hero", label: "Strike bay", focus: "workflows" },
  assembly: {
    time: 0.54,
    hash: "#press-workflows",
    label: "Assembly floor",
    focus: "explore-workflows",
  },
  dispatch: {
    time: 1,
    hash: "#press-resources",
    label: "Dispatch",
    focus: "scorecard",
  },
} as const;
type Room = keyof typeof shots;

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
  const byKey = new Map(links.map((link) => [link.dataset.pressKey!, link]));
  const requested = region.dataset.pressAsset;
  const asset =
    requested === "editorial" ||
    requested === "industries" ||
    requested === "services"
      ? requested
      : "foundry";
  const chapter =
    asset === "foundry"
      ? undefined
      : {
          time: Number(region.dataset.pressPosition),
          label: region.dataset.pressName,
        };
  const roomFromHash = (): Room | "chapter" => {
    if (chapter) return "chapter";
    if (location.hash === shots.assembly.hash) return "assembly";
    if (location.hash === shots.dispatch.hash) return "dispatch";
    return region.dataset.pressStart === "dispatch" ? "dispatch" : "strike";
  };

  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  let request: AbortController | undefined;
  let view: PressScreen | undefined;
  let selected = roomFromHash();
  const roomTime = () =>
    selected === "chapter" ? chapter!.time : shots[selected].time;
  let current = 0;
  let animation = 0;
  let pendingFocus: HTMLElement | undefined;
  let handoff: { url: string; position: number } | undefined;
  let lost = false;
  let queued = false;
  let drawing = false;
  let near = false;
  const keyNames = Array.from(byKey.keys());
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
    delete region!.dataset.pressMoving;
    delete region!.dataset.workflows;
    delete region!.dataset.pressRoom;
    pendingFocus = undefined;
    handoff = undefined;
  }

  function restoreReading() {
    const next = handoff?.url;
    const focused = document.activeElement;
    const prior = links.find((link) => link === focused);
    const onStage = prior || focused === status;
    disposeView();
    if (next) {
      location.assign(next);
      return;
    }
    if (!onStage) return;
    const native = prior?.getClientRects().length ? prior : radio;
    native?.focus({ preventScroll: true });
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
        if (!animation && handoff?.position === progress) {
          const next = handoff.url;
          handoff = undefined;
          location.assign(next);
          return;
        }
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
        if (!animation && progress === roomTime()) {
          if (
            links.some(
              (link) =>
                link.dataset.pressControls === selected &&
                !positions[link.dataset.pressKey!],
            )
          ) {
            restoreReading();
            return;
          }
          if (selected === "assembly") region!.dataset.workflows = "";
          else delete region!.dataset.workflows;
          region!.dataset.pressRoom = selected;
          const label =
            selected === "chapter" ? chapter?.label : shots[selected].label;
          if (label && status!.textContent !== label)
            status!.textContent = label;
          const focus = pendingFocus;
          const focused = document.activeElement;
          const leaving = links.some(
            (link) =>
              link === focused && link.dataset.pressControls !== selected,
          );
          pendingFocus = undefined;
          delete region!.dataset.pressSizing;
          delete region!.dataset.pressMoving;
          region!.dataset.pressLive = "";
          if (
            focus &&
            (leaving || focused === document.body || focused === status)
          ) {
            const target = focus.getClientRects().length
              ? focus
              : selected === "chapter"
                ? radio
                : byKey.get(shots[selected].focus);
            target?.focus({ preventScroll: true });
          }
        }
      })
      .catch(() => {
        if (view === screen) restoreReading();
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
    if (!near || contrast.matches || radio!.checked || lost) return;
    const loading = new AbortController();
    request = loading;
    try {
      const { openPressScreen } = await import("./press-screen");
      if (loading.signal.aborted) return;
      const press = await openPressScreen(
        asset,
        portrait.matches,
        loading.signal,
        () => {
          lost = true;
          restoreReading();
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
      settle(roomTime());
    } catch {
      if (request === loading) disposeView();
    }
  }

  function move(position: number, label: string, focus?: HTMLElement) {
    cancelAnimationFrame(animation);
    animation = 0;
    pendingFocus = focus;
    if (preference.matches || document.hidden || current === position) {
      settle(position);
      return;
    }
    const focused = document.activeElement;
    region!.dataset.pressMoving = "";
    status!.textContent = `Moving to ${label.toLowerCase()}`;
    if (focus && links.some((link) => link === focused)) {
      status!.tabIndex = -1;
      status!.focus({ preventScroll: true });
    }
    const from = current;
    const start = performance.now();
    function tick(now: number) {
      const progress = Math.min(
        1,
        (now - start) / (3300 * Math.abs(from - position)),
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

  function travel(destination: Room, focus?: HTMLElement) {
    handoff = undefined;
    selected = destination;
    const { time, label } = shots[destination];
    move(time, label, focus);
  }

  function choose(event: MouseEvent, destination: Room) {
    if (
      !view ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    event.preventDefault();
    const fragment = shots[destination].hash;
    if (location.hash !== fragment) history.pushState(null, "", fragment);
    travel(destination, byKey.get(shots[destination].focus));
  }

  const syncHistory = () => {
    const destination = roomFromHash();
    if (destination !== "chapter" && selected !== destination)
      travel(destination, byKey.get(shots[destination].focus));
  };
  const pause = () => {
    if (animation && (preference.matches || document.hidden)) {
      cancelAnimationFrame(animation);
      animation = 0;
      settle(handoff?.position ?? roomTime());
    }
  };

  const bind = (key: string, target: Room) => {
    byKey
      .get(key)
      ?.addEventListener("click", (event) => choose(event, target), { signal });
  };
  if (!chapter) {
    bind("workflows", "assembly");
    bind("dispatch", "dispatch");
    bind("return", "strike");
    if (region.dataset.pressStart !== "dispatch")
      bind("return-assembly", "assembly");
  }
  for (const link of links) {
    const across = link.dataset.pressTravel;
    if (across !== undefined) {
      link.addEventListener(
        "click",
        (event) => {
          if (
            !view ||
            preference.matches ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey
          )
            return;
          event.preventDefault();
          const position = Number(across);
          handoff = { url: link.href, position };
          move(position, link.textContent?.trim() || "the next room", link);
        },
        { signal },
      );
    }
    const story = link.dataset.pressArticle;
    if (!story) continue;
    link.addEventListener(
      "click",
      (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
          return;
        const details = root.querySelector<HTMLDetailsElement>(
          `#${story} details`,
        );
        if (details) details.open = true;
      },
      { signal },
    );
  }
  radio.hidden = false;
  try {
    radio.checked = sessionStorage.getItem("found42-reading-view") === "true";
  } catch {
    // Reading view still works when storage is unavailable.
  }
  radio.addEventListener(
    "change",
    () => {
      try {
        sessionStorage.setItem("found42-reading-view", String(radio.checked));
      } catch {
        // The current document still honors the switch.
      }
      void rebuild();
    },
    { signal },
  );
  portrait.addEventListener("change", () => void rebuild(), { signal });
  contrast.addEventListener("change", () => void rebuild(), { signal });
  addEventListener("popstate", syncHistory, { signal });
  document.addEventListener("visibilitychange", pause, { signal });
  preference.addEventListener("change", pause);
  const viewport = new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      if (near && !view && !request) void rebuild();
      // Leave the native flow in place if someone has already moved past it.
      if (!near && request && !region.hasAttribute("data-press-live"))
        disposeView();
    },
    { rootMargin: "100px 0px" },
  );
  viewport.observe(region);
  return () => {
    lifecycle.abort();
    preference.removeEventListener("change", pause);
    viewport.disconnect();
    disposeView();
  };
}
