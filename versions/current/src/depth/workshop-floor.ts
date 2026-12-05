import { directoryMotion } from "./directory-motion";
import type { MotionPreference } from "../motion-preference";
import type { PressScreen } from "./press-frame";
import { openPressScreen } from "./press-screen";

const stops = [0.14, 0.54, 0.97];
const serviceAnchors = [
  "#service-training",
  "#service-automation",
  "#service-product",
];

export function mountWorkshopFloor(
  section: HTMLElement,
  preference: MotionPreference,
  setLive: (live: boolean) => void,
) {
  const stage = section.querySelector<HTMLElement>("[data-workshop-floor]")!;
  const choices = Array.from(
    stage.querySelectorAll<HTMLButtonElement>("[data-floor-select]"),
  );
  const directory = stage.querySelector<HTMLElement>("[data-world-directory]");
  const directoryControls = Array.from(
    directory?.querySelectorAll<HTMLElement>("[data-world-key]") ?? [],
  );
  const directoryKeys = directoryControls.map(
    (control) => control.dataset.worldKey!,
  );
  const contacts = Array.from(
    stage.querySelectorAll<HTMLAnchorElement>("[data-floor-contact]"),
  );
  const portrait = matchMedia("(max-width: 700px)");
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const shutter = directoryMotion(
    stage,
    queue,
    () => preference.matches || document.hidden,
  );
  let request: AbortController | undefined;
  let view: PressScreen | undefined;
  let target = 0;
  let selectionDuringOpen = false;
  let current = stops[0];
  let pendingFrame = 0;
  let movement = 0;
  let drawing = false;
  let dirty = false;
  let revision = 0;
  let lastFrame = "";

  function disposeView() {
    revision++;
    request?.abort();
    request = undefined;
    view?.dispose();
    view?.canvas.remove();
    view = undefined;
    lastFrame = "";
    drawing = false;
    dirty = false;
    cancelAnimationFrame(pendingFrame);
    cancelAnimationFrame(movement);
    pendingFrame = movement = 0;
    const wasLive = section.hasAttribute("data-floor-live");
    delete section.dataset.floorLive;
    if (wasLive && !signal.aborted) setLive(false);
    delete stage.dataset.floorRoom;
    delete stage.dataset.floorSizing;
    delete stage.dataset.floorMoving;
    delete stage.dataset.worldMounted;
    shutter.reset();
    for (const control of directoryControls)
      delete control.dataset.worldVisible;
  }

  function frame() {
    pendingFrame = 0;
    const active = view;
    if (!active) return;
    if (drawing) {
      dirty = true;
      return;
    }

    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = devicePixelRatio;
    const time = current;
    const expanded = shutter.progress;
    const travel = revision;
    const room = target;
    const settled = time === stops[room] && !movement;
    const detail = `${width} ${height} ${ratio} ${time} ${expanded}`;
    if (lastFrame === detail) return;
    lastFrame = detail;
    const roomKeys = choices.map((_, index) => `service-bay-${room}-${index}`);
    const contact = contacts[room];
    const roomTargets = settled
      ? [...roomKeys, contact.dataset.floorContact!]
      : [];
    const keys = [...roomTargets, ...directoryKeys];
    drawing = true;
    void active
      .render({
        frame: { width, height, ratio },
        progress: time,
        keys,
        directory: expanded,
      })
      .then((positions) => {
        if (
          view !== active ||
          travel !== revision ||
          expanded !== shutter.progress
        )
          return;
        const actual = stage.getBoundingClientRect();
        if (
          actual.width !== width ||
          actual.height !== height ||
          ratio !== devicePixelRatio
        ) {
          dirty = true;
          return;
        }
        if (positions[expanded ? "directory-close" : "directory"]) {
          stage.dataset.worldMounted = "";
          shutter.presented(expanded);
        }
        for (const control of directoryControls) {
          const hit = positions[control.dataset.worldKey!];
          if (!hit) {
            delete control.dataset.worldVisible;
            continue;
          }
          control.style.setProperty("--world-key-left", `${hit.left}px`);
          control.style.setProperty("--world-key-top", `${hit.top}px`);
          control.style.setProperty("--world-key-width", `${hit.width}px`);
          control.style.setProperty("--world-key-height", `${hit.height}px`);
          control.dataset.worldVisible = "";
        }
        if (!settled) return;
        const controls = [...choices, contact];
        for (const [index, control] of controls.entries()) {
          const hit = positions[keys[index]];
          if (!hit) throw new Error("A workshop key is outside the frame.");
          const left = Math.min(
            Math.max(0, hit.left),
            Math.max(0, width - hit.width),
          );
          const top = Math.min(
            Math.max(0, hit.top),
            Math.max(0, height - hit.height),
          );
          control.style.setProperty("--floor-x", `${left}px`);
          control.style.setProperty("--floor-y", `${top}px`);
          control.style.setProperty("--floor-width", `${hit.width}px`);
          control.style.setProperty("--floor-height", `${hit.height}px`);
        }
        choices.forEach((choice, index) =>
          choice.setAttribute("aria-pressed", String(room === index)),
        );
        const arriving = !section.hasAttribute("data-floor-live");
        stage.dataset.floorRoom = String(room);
        delete stage.dataset.floorMoving;
        section.dataset.floorLive = "";
        if (arriving) setLive(true);
        if (
          arriving &&
          (selectionDuringOpen || serviceAnchors.includes(location.hash))
        ) {
          selectionDuringOpen = false;
          section.scrollIntoView({ block: "start", behavior: "instant" });
        }
      })
      .catch(() => {
        if (view === active) disposeView();
      })
      .finally(() => {
        if (view !== active) return;
        drawing = false;
        if (
          dirty ||
          time !== current ||
          travel !== revision ||
          expanded !== shutter.progress
        ) {
          dirty = false;
          queue();
        }
      });
  }

  function queue() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(frame);
  }

  function select(index: number) {
    if (target === index && (movement || current === stops[index])) return;
    target = index;
    const goal = stops[index];
    const start = current;
    ++revision;
    lastFrame = "";
    cancelAnimationFrame(movement);
    if (start === goal || preference.matches) {
      movement = 0;
      current = goal;
      queue();
      return;
    }
    stage.dataset.floorMoving = "";
    const first = performance.now();
    const duration = 820 + Math.abs(goal - start) * 400;
    const travel = (now: number) => {
      const progress = Math.min((now - first) / duration, 1);
      const eased = progress * progress * (3 - 2 * progress);
      current = progress === 1 ? goal : start + (goal - start) * eased;
      movement = progress < 1 ? requestAnimationFrame(travel) : 0;
      queue();
    };
    movement = requestAnimationFrame(travel);
  }

  async function open() {
    if (
      request ||
      signal.aborted ||
      matchMedia("(forced-colors: active)").matches
    )
      return;
    const opening = new AbortController();
    request = opening;
    stage.dataset.floorSizing = "";
    try {
      const screen = await openPressScreen(
        "service-floor",
        portrait.matches,
        opening.signal,
        disposeView,
      );
      if (request !== opening) {
        screen.dispose();
        return;
      }
      view = screen;
      stage.prepend(screen.canvas);
      current = stops[target];
      queue();
    } catch {
      if (request === opening) disposeView();
    }
  }

  function atAnchor(event?: Event) {
    const anchored = serviceAnchors.indexOf(location.hash);
    const state: unknown = history.state;
    const saved =
      state && typeof state === "object" && "workshopBay" in state
        ? state.workshopBay
        : undefined;
    const destination =
      anchored >= 0
        ? anchored
        : location.hash === "#services"
          ? 0
          : Number.isInteger(saved) &&
              Number(saved) >= 0 &&
              Number(saved) < stops.length
            ? Number(saved)
            : -1;
    if (destination < 0 || (target === destination && event)) return;
    if (view) {
      select(destination);
      if (event?.type !== "popstate")
        section.scrollIntoView({ block: "start", behavior: "instant" });
    } else target = destination;
  }

  // A visitor can use the initial service controls before the model is ready.
  section.addEventListener(
    "click",
    (event) => {
      if (
        section.hasAttribute("data-floor-live") ||
        !(event.target instanceof Element)
      )
        return;
      const choice = event.target.closest<HTMLButtonElement>(
        "button[data-service]",
      );
      const index = Number(choice?.dataset.service);
      if (!Number.isInteger(index) || !stops[index]) return;
      selectionDuringOpen = true;
      target = index;
      current = stops[index];
      revision++;
      queue();
    },
    { signal },
  );
  choices.forEach((choice, index) =>
    choice.addEventListener(
      "click",
      () => {
        if (target !== index) {
          history.replaceState({ ...history.state, workshopBay: target }, "");
          history.pushState(
            { ...history.state, workshopBay: index },
            "",
            serviceAnchors[index],
          );
        }
        select(index);
      },
      { signal },
    ),
  );
  directory?.addEventListener(
    "click",
    (event) => {
      if (!(event.target instanceof HTMLElement)) return;
      const action = event.target.closest<HTMLButtonElement>(
        "button[data-world-key]",
      );
      if (!action || !view) return;
      shutter.move(action.dataset.worldKey === "directory");
    },
    { signal },
  );
  addEventListener("hashchange", atAnchor, { signal });
  addEventListener("popstate", atAnchor, { signal });
  atAnchor();
  const size = new ResizeObserver(queue);
  size.observe(stage);
  let near = false;
  const observer = new IntersectionObserver(
    ([entry]) => {
      near = entry.isIntersecting;
      if (near) void open();
    },
    { rootMargin: "100px 0px" },
  );
  observer.observe(section);
  portrait.addEventListener(
    "change",
    () => {
      disposeView();
      if (near) void open();
    },
    { signal },
  );
  return () => {
    lifecycle.abort();
    observer.disconnect();
    size.disconnect();
    disposeView();
  };
}
