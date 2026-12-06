import {
  dockSceneActions,
  restoreSceneActions,
} from "@shared/scene-action-dock";
import { connectFoundryRoutes } from "./foundry-route";
import { directoryMotion } from "./directory-motion";
import type { PageMotion } from "../motion-preference";
import type { PressScreen } from "./press-frame";
import { connectEditorialRooms } from "./editorial-route";
import { keepReadingPosition, waitForInquiry } from "./keep-reading-position";
import { sceneScrollTop, scrollScene } from "./scene-viewport";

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

export function mountPress(
  root: HTMLElement,
  preference: PageMotion,
  stage = root.querySelector<HTMLElement>("[data-press-stage]"),
) {
  if (!stage) return () => {};
  const region = stage.closest<HTMLElement>("[data-press]");
  const status = stage.querySelector<HTMLElement>("[role=status]");
  const directory = stage.querySelector<HTMLElement>("[data-world-directory]");
  const directoryControls = Array.from(
    directory?.querySelectorAll<HTMLElement>("[data-world-key]") ?? [],
  );
  const directoryKeys = directoryControls.map(
    (control) => control.dataset.worldKey!,
  );
  if (!region || !status) return () => {};
  const shutter = directoryMotion(
    region,
    paint,
    () => preference.matches || document.hidden,
  );

  const portrait = matchMedia("(max-width: 700px)");
  let links = Array.from(
    region.querySelectorAll<HTMLAnchorElement>("[data-press-key]"),
  );
  let byKey = new Map(links.map((link) => [link.dataset.pressKey!, link]));
  const requested = region.dataset.pressAsset;
  const asset =
    requested === "editorial" ||
    requested === "industries" ||
    requested === "services" ||
    requested === "departure" ||
    requested === "briefing" ||
    requested === "consultation"
      ? requested
      : "foundry";
  let chapter =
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

  const foundry =
    asset === "foundry" ? connectFoundryRoutes(root, region) : undefined;
  const editorial =
    asset === "editorial" ? connectEditorialRooms(root, region) : undefined;
  const hero = asset === "briefing" ? root.querySelector("#hero") : null;
  const copySource = hero ?? region;
  const lettering = Object.fromEntries(
    Array.from(
      copySource?.querySelectorAll<HTMLElement>("[data-press-copy]") ?? [],
    ).map((source) => [
      source.dataset.pressCopy!,
      source.textContent?.trim() ?? "",
    ]),
  );
  const copy = Object.keys(lettering).length ? lettering : undefined;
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
  let latestFrame: { width: number; height: number; ratio: number } | undefined;
  let near = false;
  let keyNames = Array.from(byKey.keys());
  let editorialArrival = false;
  let rebuildVersion = 0;
  let routeArrival: { url: URL; push: boolean } | undefined;
  let historyFrame = 0;
  const observer = new ResizeObserver(() => size());

  function disposeView() {
    restoreSceneActions(region!);
    request?.abort();
    request = undefined;
    observer.disconnect();
    cancelAnimationFrame(animation);
    animation = 0;
    view?.canvas.remove();
    view?.dispose();
    view = undefined;
    latestFrame = undefined;
    if (
      region!.hasAttribute("data-press-live") ||
      region!.hasAttribute("data-press-sizing")
    )
      keepReadingPosition(region!, () => {
        delete region!.dataset.pressLive;
        delete region!.dataset.worldMounted;
        delete region!.dataset.pressSizing;
      });
    shutter.reset();
    for (const control of directoryControls)
      delete control.dataset.worldVisible;
    delete region!.dataset.pressMoving;
    delete region!.dataset.workflows;
    delete region!.dataset.pressRoom;
    pendingFocus = undefined;
    handoff = undefined;
  }

  function restoreOpening(failed = false) {
    const next = handoff?.url;
    const arrived = editorialArrival;
    const nativeArrival = routeArrival;
    routeArrival = undefined;
    editorialArrival = false;
    const focused = document.activeElement;
    const prior = links.find((link) => link === focused);
    const onStage = prior || focused === status;
    disposeView();
    if (failed) region!.dataset.pressFailed = "";
    if (asset === "briefing") region!.dataset.pressUnavailable = "";
    if (arrived) editorial?.land();
    if (nativeArrival) foundry?.land(nativeArrival.url, nativeArrival.push);
    if (next) {
      location.assign(next);
      return;
    }
    if (!onStage) return;
    if (prior?.getClientRects().length) {
      prior.focus({ preventScroll: true });
      return;
    }
    const heading = region!.querySelector("h1");
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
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
    const frameKeys = keyNames;
    const expanded = shutter.progress;
    const frame = { width, height, ratio: devicePixelRatio };
    latestFrame = frame;
    drawing = true;
    const painting = request?.signal ?? signal;
    void screen
      .render({
        frame,
        progress,
        keys: [...frameKeys, ...directoryKeys],
        directory: expanded,
      })
      .then(async (positions) => {
        if (view === screen && !region!.hasAttribute("data-press-live")) {
          const waiting = waitForInquiry(region!, painting);
          if (waiting) await waiting;
        }
        // A reply for the outgoing room has its own set of physical keys.
        if (
          view !== screen ||
          frameKeys !== keyNames ||
          expanded !== shutter.progress
        )
          return;
        if (!animation && handoff?.position === progress) {
          const next = handoff.url;
          handoff = undefined;
          location.assign(next);
          return;
        }
        for (const link of links) {
          const position = positions[link.dataset.pressKey!];
          if (!position) continue;
          link.style.setProperty("--press-key-left", `${position.left}px`);
          link.style.setProperty("--press-key-top", `${position.top}px`);
          link.style.setProperty("--press-key-width", `${position.width}px`);
          link.style.setProperty("--press-key-height", `${position.height}px`);
        }
        const operable = positions[expanded ? "directory-close" : "directory"];
        if (operable) shutter.presented(expanded);
        for (const control of directoryControls) {
          const position = positions[control.dataset.worldKey!];
          if (!position) {
            delete control.dataset.worldVisible;
            continue;
          }
          control.style.setProperty("--world-key-left", `${position.left}px`);
          control.style.setProperty("--world-key-top", `${position.top}px`);
          control.style.setProperty("--world-key-width", `${position.width}px`);
          control.style.setProperty(
            "--world-key-height",
            `${position.height}px`,
          );
          control.dataset.worldVisible = "";
        }
        if (!animation && progress === roomTime()) {
          if (
            links.some(
              (link) =>
                link.dataset.pressControls === selected &&
                !positions[link.dataset.pressKey!],
            )
          ) {
            restoreOpening(true);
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
          pendingFocus = undefined;
          delete region!.dataset.pressMoving;
          if (
            !region!.hasAttribute("data-press-live") ||
            (operable && !region!.hasAttribute("data-world-mounted"))
          )
            keepReadingPosition(region!, () => {
              if (operable) region!.dataset.worldMounted = "";
              delete region!.dataset.pressSizing;
              region!.dataset.pressLive = "";
            });
          if (selected !== "chapter")
            dockSceneActions(region!, links, "current", height);
          if (editorialArrival) {
            editorialArrival = false;
            editorial?.land();
          }
          if (routeArrival) {
            const arrived = routeArrival;
            routeArrival = undefined;
            foundry?.land(arrived.url, arrived.push);
          }
          const focused = document.activeElement;
          const leaving = links.some(
            (link) =>
              link === focused && link.dataset.pressControls !== selected,
          );
          if (
            focus &&
            (leaving || focused === document.body || focused === status)
          ) {
            const target = focus.getClientRects().length
              ? focus
              : selected === "chapter"
                ? region!.querySelector<HTMLAnchorElement>(
                    '[data-press-controls="chapter"]',
                  )
                : byKey.get(shots[selected].focus);
            if (target) {
              if (!region!.inert) target.focus({ preventScroll: true });
              else
                requestAnimationFrame(() => {
                  if (
                    !signal.aborted &&
                    !region!.inert &&
                    target.isConnected &&
                    (document.activeElement === focused ||
                      document.activeElement === document.body)
                  )
                    target.focus({ preventScroll: true });
                });
            }
          }
        }
      })
      .catch(() => {
        if (view === screen) restoreOpening(true);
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
    if (
      latestFrame?.width === frame.width &&
      latestFrame.height === frame.height &&
      latestFrame.ratio === devicePixelRatio
    )
      return;
    paint();
  }

  async function rebuild() {
    const version = ++rebuildVersion;
    const waiting = waitForInquiry(region!, signal);
    if (waiting) await waiting;
    if (version !== rebuildVersion || signal.aborted) return;
    const focused = document.activeElement;
    const dockFocused =
      focused?.matches("[data-scene-action-toggle]") &&
      region!.contains(focused);
    const previousFocus =
      links.find((link) => link === focused) ??
      (dockFocused && selected !== "chapter"
        ? byKey.get(shots[selected].focus)
        : undefined);
    disposeView();
    if (!near || lost) return;
    delete region!.dataset.pressUnavailable;
    delete region!.dataset.pressFailed;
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
          restoreOpening(true);
        },
        copy,
      );
      const attaching = waitForInquiry(region!, loading.signal);
      if (attaching) await attaching;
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
      if (request === loading) {
        region!.dataset.pressFailed = "";
        if (asset === "briefing") region!.dataset.pressUnavailable = "";
        disposeView();
      }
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
    const afterAssembly = (time: number) =>
      Math.max(0, time - shots.assembly.time);
    const gateTravel =
      asset === "foundry"
        ? Math.abs(afterAssembly(from) - afterAssembly(position))
        : 0;
    const duration = 3300 * (Math.abs(from - position) + gateTravel);
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / duration);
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

  function choose(
    event: MouseEvent,
    destination: Room,
    source?: HTMLAnchorElement,
  ) {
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
    if (location.hash !== fragment) {
      if (foundry)
        history.replaceState(
          {
            foundryScroll: sceneScrollTop(),
            foundryKey: source?.dataset.pressKey,
          },
          "",
        );
      history.pushState({}, "", fragment);
    }
    travel(destination, byKey.get(shots[destination].focus));
  }

  const enterEditorialRoom = (url: URL, push: boolean) => {
    if (!editorial?.swap(url, push)) return false;
    chapter = {
      time: Number(region.dataset.pressPosition),
      label: region.dataset.pressName,
    };
    links = Array.from(
      region.querySelectorAll<HTMLAnchorElement>("[data-press-key]"),
    );
    byKey = new Map(links.map((link) => [link.dataset.pressKey!, link]));
    keyNames = Array.from(byKey.keys());
    if (view) {
      editorialArrival = true;
      if (shutter.progress) shutter.move(false);
      if (!url.hash) scrollScene({ top: 0, behavior: "instant" });
      move(chapter.time, chapter.label ?? "the next room", links[0]);
    } else editorial.land();
    return true;
  };
  const enterFoundryRoute = (url: URL, push: boolean, key?: string) => {
    if (!foundry?.swap(url, push, key)) return false;
    links = Array.from(
      region.querySelectorAll<HTMLAnchorElement>("[data-press-key]"),
    );
    byKey = new Map(links.map((link) => [link.dataset.pressKey!, link]));
    keyNames = Array.from(byKey.keys());
    selected = roomFromHash();
    if (view && selected !== "chapter") {
      routeArrival = { url, push };
      if (shutter.progress) shutter.move(false);
      scrollScene({ top: 0, behavior: "instant" });
      const shot = shots[selected];
      move(shot.time, shot.label, byKey.get(shot.focus));
    } else foundry?.land(url, push);
    return true;
  };

  const syncHistory = () => {
    cancelAnimationFrame(historyFrame);
    const url = new URL(location.href);
    if (enterFoundryRoute(url, false)) return;
    if (routeArrival) routeArrival = { url, push: false };

    if (enterEditorialRoom(url, false)) return;
    const destination = roomFromHash();
    if (destination !== "chapter" && selected !== destination)
      travel(destination, byKey.get(shots[destination].focus));
    else if (!routeArrival && foundry?.hasDocumentAnchor(url))
      historyFrame = requestAnimationFrame(() => {
        // Native history can restore the scroll position from a frame before
        // the route's anchored content had been mounted.
        if (location.href === url.href && !routeArrival && !signal.aborted)
          foundry.land(url, false);
      });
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
  if (!chapter && !foundry) {
    bind("workflows", "assembly");
    bind("dispatch", "dispatch");
    bind("return", "strike");
    if (region.dataset.pressStart !== "dispatch")
      bind("return-assembly", "assembly");
  }
  directory?.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      const action = event.target.closest<HTMLButtonElement>(
        "button[data-world-key]",
      );
      if (!action || !view) return;
      shutter.move(action.dataset.worldKey === "directory", event);
    },
    { signal },
  );
  root.addEventListener(
    "click",
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        !(event.target instanceof Element) ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const path =
        (editorial || foundry) && view
          ? "[data-press-key], #navigation a, .brand, [data-world-directory] a"
          : "[data-press-key]";
      const link = event.target.closest<HTMLAnchorElement>(path);
      if (
        !link ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      const story = link.dataset.pressArticle;
      if (story) {
        const details = root.querySelector<HTMLDetailsElement>(
          `#${story} details`,
        );
        if (details) details.open = true;
      }
      if (foundry && view) {
        const key = link.dataset.pressKey;
        if (enterFoundryRoute(new URL(link.href), true, key)) {
          event.preventDefault();
          return;
        }
        const pageIsHome = region.dataset.pressStart !== "dispatch";
        if (pageIsHome && (key === "workflows" || key === "return-assembly"))
          return choose(event, "assembly", link);
        if (pageIsHome && key === "return")
          return choose(event, "strike", link);
      }
      const across = link.dataset.pressTravel;
      if (!view) return;
      const url = new URL(link.href);
      if (
        (across !== undefined ||
          link.closest("#navigation, [data-world-directory]")) &&
        enterEditorialRoom(url, true)
      ) {
        event.preventDefault();
        return;
      }
      if (across === undefined || preference.matches) return;
      event.preventDefault();
      const position = Number(across);
      handoff = { url: link.href, position };
      move(position, link.textContent?.trim() || "the next room", link);
    },
    { signal },
  );
  portrait.addEventListener(
    "change",
    () => {
      if (handoff || editorialArrival || routeArrival) restoreOpening();
      void rebuild();
    },
    { signal },
  );
  addEventListener("popstate", syncHistory, { signal });
  addEventListener("hashchange", syncHistory, { signal });
  addEventListener(
    "pagehide",
    (event) => {
      if (!event.persisted) disposeView();
    },
    { signal },
  );
  document.addEventListener("visibilitychange", pause, { signal });
  region.addEventListener("found42sceneleave", disposeView, { signal });
  region.addEventListener(
    "found42sceneprepare",
    () => {
      near = true;
      if (!view && !request) void rebuild();
    },
    { signal },
  );
  preference.addEventListener("change", pause);
  const viewport = new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      if (near && !view && !request) void rebuild();
      if (!near && region.hidden && (view || request)) disposeView();
    },
    { rootMargin: "100px 0px" },
  );
  viewport.observe(region);
  return () => {
    lifecycle.abort();
    cancelAnimationFrame(historyFrame);
    preference.removeEventListener("change", pause);
    viewport.disconnect();
    disposeView();
  };
}
