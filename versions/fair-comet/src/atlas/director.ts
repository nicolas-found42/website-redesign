import { restoreSceneActions } from "@shared/scene-action-dock";
import type { MotionPreference } from "../motion-preference";
import { inquiryTopicFor, setInquiryTopic } from "../homepage/inquiry";
import { pageMeta } from "../pages";
import { routeFromPath, sitePath } from "../paths";
import { directoryMotion } from "../depth/directory-motion";
import { directoryNavigation } from "../depth/press-markup";
import { scenePreview } from "../depth/scene-preview";
import {
  floorAnchors,
  serviceBay,
  foundryShots,
  placementOf,
  stationSpecs,
  type Placement,
  type StationId,
} from "./layout";
import { planFlight } from "./flight";
import { copyPose, makePose, type Pose } from "./pose";
import { createWorld, type World } from "./world";
import type { Station } from "./station";
import { mountProjectedControls } from "./projected-controls";
import {
  dockRoom,
  prepareReadingFace,
  projectRoomFaces,
  type DockedRoom,
} from "./room-faces";

const roomContents =
  "[data-press], [data-reading-hall], #companies, #services, #testimonials";
const roomLabels: Record<string, string> = {
  hero: "Opening press",
  "opening-brief": "Opening brief",
  companies: "Teams we have worked with",
  audiences: "Audience workbench",
  services: "Service floor",
  testimonials: "Testimonials",
  "founder-resources": "Founder and resources",
  "training-catalog": "Training catalog",
  "industry-archive": "Industry archive",
  "about-archive": "About archive",
  "resource-rack": "Resource rack",
  scorecard: "AI Readiness Scorecard",
  engagements: "What working with us looks like",
  registration: "Registration",
  essays: "Essay excerpts",
  contact: "Consultation room",
  departure: "Departure",
};

interface Destination {
  route: string;
  fragment: string;
  inquiry?: string;
}

const known = new Set(Object.keys(pageMeta));

export interface AtlasOptions {
  render: (route: string) => string;
}

export function mountAtlas(
  root: HTMLElement,
  motion: MotionPreference,
  options: AtlasOptions,
) {
  const main = root.querySelector<HTMLElement>("#main")!;
  root.dataset.immersive = "";
  root.dataset.atlas = "";
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const preview = scenePreview(motion);
  const portrait = matchMedia("(max-width: 700px)");

  // Shell: the live region, the room-to-room steps and the one site directory.
  const status = document.createElement("p");
  status.className = "atlas-status";
  status.setAttribute("role", "status");
  const steps = document.createElement("nav");
  steps.className = "atlas-steps";
  steps.setAttribute("aria-label", "Move through the workshop");
  steps.innerHTML = `<button type="button" data-step="-1"></button><button type="button" data-step="1"></button>`;
  const back = steps.querySelector<HTMLButtonElement>('[data-step="-1"]')!;
  const next = steps.querySelector<HTMLButtonElement>('[data-step="1"]')!;
  const holder = document.createElement("div");
  holder.innerHTML = directoryNavigation();
  const directoryNav = holder.firstElementChild as HTMLElement;
  root.append(status, steps, directoryNav);
  const controls = mountProjectedControls(
    root,
    steps,
    [back, next],
    directoryNav,
    signal,
    requestDraw,
  );

  let world: World | undefined;
  let route = routeFromPath(location.pathname);
  let rooms: HTMLElement[] = [];
  let active: DockedRoom | undefined;
  const current = makePose();
  let haze = 0;
  let moving = false;
  let queued = false;
  let travelToken = 0;
  let pendingAddress: string | undefined;
  let rail: Placement | undefined;
  let scorecard: HTMLElement | undefined;
  let heroCopy: Record<string, string> | undefined;
  let opened = false;
  let rebuilding = 0;

  const copyFrom = (scope: ParentNode) => {
    const copy: Record<string, string> = {};
    for (const node of scope.querySelectorAll<HTMLElement>("[data-press-copy]"))
      copy[node.dataset.pressCopy!] = node.textContent?.trim() ?? "";
    return Object.keys(copy).length ? copy : undefined;
  };

  function homeCopy() {
    if (heroCopy) return heroCopy;
    const template = document.createElement("template");
    template.innerHTML = options.render("");
    heroCopy = copyFrom(
      template.content.querySelector("#hero") ?? template.content,
    );
    return heroCopy;
  }

  const shutter = directoryMotion(
    root,
    requestDraw,
    () => motion.matches || document.hidden,
  );

  // ───────────────────────── rooms ─────────────────────────
  function labelOf(room: HTMLElement) {
    return (
      roomLabels[room.id] ||
      room.dataset.pressName ||
      room.getAttribute("aria-label") ||
      room.querySelector("h1, h2")?.textContent?.trim() ||
      "Next room"
    );
  }

  function collect() {
    rooms = Array.from(main.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.matches(roomContents),
    );
    const departure = root.querySelector<HTMLElement>(
      ":scope > footer[data-press]",
    );
    if (departure) rooms.push(departure);
    for (const [index, room] of rooms.entries()) {
      room.dataset.sceneRoom = "";
      if (!room.id)
        room.id = room.dataset.pressName
          ? room.dataset.pressName.toLowerCase().replace(/[^a-z0-9]+/g, "-")
          : index === 0
            ? "opening"
            : `room-${index + 1}`;
      room.hidden = true;
      room.inert = true;
      delete room.dataset.atlas;
      prepareReadingFace(room, labelOf(room));
    }
    active = undefined;
  }

  function describeStations() {
    if (!world) return;
    void world.describe("foundry", homeCopy());
    void world.describe("briefing", homeCopy());
    const contact = rooms.find((room) => room.id === "contact");
    void world.describe(
      "consultation",
      contact ? copyFrom(contact) : undefined,
    );
  }

  function swapRoute(next: string) {
    if (route === "resources")
      scorecard = main.querySelector<HTMLElement>("#scorecard") ?? undefined;
    const template = document.createElement("template");
    template.innerHTML = options.render(next);
    const fresh = template.content.querySelector("#main");
    if (!fresh) return;
    if (next === "resources" && scorecard)
      fresh.querySelector("#scorecard")?.replaceWith(scorecard);
    route = next;
    main.replaceChildren(...Array.from(fresh.children));
    const footer = root.querySelector(":scope > footer");
    const freshFooter = template.content.querySelector("footer");
    if (footer && freshFooter) footer.replaceWith(freshFooter);
    const meta = pageMeta[next];
    if (meta) {
      document.title = meta.title;
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute("content", meta.description);
    }
    collect();
    describeStations();
    root.dispatchEvent(new Event("foundryroutechange"));
    root.dispatchEvent(new Event("editorialroomchange"));
  }

  /** Foundry keys that move the camera within the machine rather than leave it. */
  const foundryKeyShot: Record<string, string> = {
    workflows: foundryShots.assembly.hash,
    "return-assembly": foundryShots.assembly.hash,
    return: foundryShots.strike.hash,
    dispatch: foundryShots.dispatch.hash,
  };

  // ───────────────────────── addresses ─────────────────────────
  function destinationOf(url: URL): Destination | undefined {
    if (url.origin !== location.origin) return;
    if (!url.pathname.startsWith(sitePath())) return;
    const path = routeFromPath(url.pathname);
    if (path !== "" && !known.has(path)) return;
    let fragment = url.hash.slice(1);
    try {
      fragment = decodeURIComponent(fragment);
    } catch {
      /* keep the raw fragment */
    }
    return { route: path, fragment };
  }

  function targetOf(fragment: string) {
    const first = rooms[0];
    if (!fragment) return { room: first };
    const hero = rooms.find((room) => room.id === "hero");
    if (hero && ["press-workflows", "press-resources"].includes(fragment))
      return { room: hero };
    const element = document.getElementById(fragment);
    if (!element) return { room: first };
    const room = element.closest<HTMLElement>("[data-scene-room]") ?? first;
    return { room, anchor: element === room ? undefined : element };
  }

  // ───────────────────────── the world ─────────────────────────
  function resizeWorld(view: World) {
    const { width, height } = root.getBoundingClientRect();
    view.resize(
      Math.max(1, Math.round(width)),
      Math.max(1, Math.round(height)),
      devicePixelRatio,
    );
  }

  function requestDraw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      frame();
    });
  }

  function frame() {
    if (signal.aborted || !world || (!opened && !active)) return;
    const directoryOpen = shutter.progress > 0;
    const face = world.draw(
      {
        pose: current,
        haze,
        directory: shutter.progress,
        ...controls.measure(active?.room, !moving && !directoryOpen),
      },
      active?.readingFace
        ? {
            station: active.placement.station,
            clearance: steps.getBoundingClientRect().height,
          }
        : undefined,
    );
    if (active) {
      projectRoomFaces(world, active, face, directoryOpen);
      if (!moving) {
        controls.present(world, active, directoryOpen);
        shutter.presented(shutter.progress);
      }
    }
    if (!opened) {
      opened = true;
      root.dataset.sceneLive = "";
      world.canvas.dataset.sceneReady = "";
      preview.reveal();
    }
  }

  async function placementPose(view: World, placement: Placement, out: Pose) {
    const station = await view.ensure(placement.station);
    station.pose(placement.time, view.aspect(), out);
    return station;
  }

  // ───────────────────────── travel ─────────────────────────
  function reveal(
    room: HTMLElement,
    placement: Placement,
    anchor?: HTMLElement,
    focus = false,
    inquiry?: string,
  ) {
    const docked = dockRoom(room, placement);
    active = docked;
    const { readingFace } = docked;
    room.hidden = false;
    room.inert = false;
    room.dataset.atlas = "docked";
    // Review mode only pins feedback to rooms that are showing.
    room.dataset.sceneReady = "";
    root.dataset.atlasRoom = room.id;
    if (room.id === "essays" && anchor?.matches("article")) {
      const essay = anchor.querySelector("details");
      if (essay) essay.open = true;
    }
    syncSteps();
    syncServices(room, placement);
    if (room.id === "contact") setInquiryTopic(room, inquiry);
    status.textContent = labelOf(room);
    // Commit the projection before measuring a deep link or moving focus.
    frame();
    if (readingFace) {
      readingFace.scrollTop = 0;
      if (anchor && readingFace.contains(anchor))
        anchor.scrollIntoView({ block: "start", behavior: "instant" });
    }
    if (focus) {
      const heading =
        anchor?.querySelector<HTMLElement>("h1, h2, h3") ??
        room.querySelector<HTMLElement>("h1, h2, h3") ??
        room;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    return docked;
  }

  function syncServices(room: HTMLElement, placement: Placement) {
    if (room.id !== "services") return;
    const bay = serviceBay(placement.time);
    room
      .querySelectorAll<HTMLElement>("[data-floor-select]")
      .forEach((button, index) =>
        button.setAttribute("aria-pressed", String(index === bay)),
      );
    room
      .querySelectorAll<HTMLElement>("[data-service-article]")
      .forEach((article, index) => {
        article.hidden = index !== bay;
      });
  }

  function syncSteps() {
    const index = active ? rooms.indexOf(active.room) : -1;
    const before = rooms[index - 1];
    const after = rooms[index + 1];
    back.hidden = !before;
    next.hidden = !after;
    back.textContent = before ? `↑ ${labelOf(before)}` : "";
    next.textContent = after ? `${labelOf(after)} ↓` : "";
    back.dataset.target = before?.id ?? "";
    next.dataset.target = after?.id ?? "";
  }

  function leave() {
    if (!active) return;
    const left = active.room;
    left.inert = true;
    left.hidden = true;
    delete left.dataset.atlas;
    delete left.dataset.sceneReady;
    active = undefined;
    controls.clear();
    shutter.reset();
  }

  async function travel(
    destination: Destination,
    push: boolean,
    focus: boolean,
    reviewTarget?: HTMLElement,
  ) {
    const view = world;
    if (!view) return;
    const token = ++travelToken;
    const address = urlFor(destination);
    pendingAddress = address;
    if (push) history.pushState({ inquiry: destination.inquiry }, "", address);
    status.textContent = "Travelling";
    leave();
    if (destination.route !== route) swapRoute(destination.route);
    const { room, anchor } = targetOf(destination.fragment);
    if (!room) return;
    const placement = placementOf(room, destination.fragment);
    const target = makePose();
    let station: Station;
    try {
      station = await placementPose(view, placement, target);
    } catch {
      if (token === travelToken) failed();
      return;
    }
    if (token !== travelToken) return;
    if (room.querySelector(":scope > [data-console-face]"))
      view.prepareConsole(
        placement.station,
        target,
        steps.getBoundingClientRect().height,
      );
    const land = () => {
      if (token !== travelToken) return;
      pendingAddress = undefined;
      copyPose(current, target);
      rail = placement;
      view.followRail(placement.time);
      haze = 0;
      moving = false;
      delete root.dataset.atlasMoving;
      reveal(
        room,
        placement,
        reviewTarget ?? anchor,
        focus,
        destination.inquiry,
      );
    };
    const originTime =
      rail?.station === placement.station ? rail.time : undefined;
    if (
      motion.matches ||
      document.hidden ||
      !opened ||
      originTime === placement.time
    ) {
      land();
      return;
    }

    moving = true;
    root.dataset.atlasMoving = "";
    const start = performance.now();
    let duration: number;
    let advance: (progress: number) => void;
    if (originTime === undefined) {
      rail = undefined;
      const flight = planFlight(current, target);
      duration = flight.duration * 1000;
      advance = (progress) => {
        haze = flight.at(progress, current).haze;
      };
    } else {
      const gateTravel =
        placement.station === "foundry"
          ? Math.abs(
              Math.max(0, originTime - 0.54) -
                Math.max(0, placement.time - 0.54),
            )
          : 0;
      duration = Math.max(
        600,
        3300 * (Math.abs(originTime - placement.time) + gateTravel),
      );
      advance = (progress) => {
        const eased = progress * progress * (3 - 2 * progress);
        const time = originTime + (placement.time - originTime) * eased;
        station.pose(time, view.aspect(), current);
        rail = { station: placement.station, time };
        view.followRail(time);
        haze = 0;
      };
    }
    const animate = (now: number) => {
      if (token !== travelToken) return;
      if (motion.matches || document.hidden) {
        land();
        return;
      }
      const progress = Math.min(1, (now - start) / duration);
      advance(progress);
      view.draw({
        pose: current,
        haze,
        directory: shutter.progress,
      });
      if (progress < 1) requestAnimationFrame(animate);
      else land();
    };
    requestAnimationFrame(animate);
  }

  function urlFor({ route: next, fragment }: Destination) {
    return `${sitePath(next ? `${next}/` : "")}${fragment ? `#${fragment}` : ""}`;
  }

  function failed() {
    if (signal.aborted) return;
    dispose();
    window.dispatchEvent(new Event("found42entryunavailable"));
  }

  function go(url: URL, push: boolean, focus = true, inquiry?: string) {
    // A link with query parameters can open or exit review mode. Its document
    // must load normally. An address already open still has a room to show.
    if (push && url.search) return false;
    const destination = destinationOf(url);
    if (!destination) return false;
    if (destination.fragment === "contact") destination.inquiry = inquiry;
    if (pendingAddress === urlFor(destination)) return true;
    void travel(
      destination,
      push && (url.href !== location.href || Boolean(inquiry)),
      focus,
    );
    return true;
  }

  // ───────────────────────── input ─────────────────────────
  root.addEventListener(
    "click",
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      if (!(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLButtonElement>(
        "button[data-world-key]",
      );
      if (button) {
        shutter.move(button.dataset.worldKey === "directory", event);
        return;
      }
      const choice = event.target.closest<HTMLElement>("[data-floor-select]");
      if (choice && active?.room.id === "services") {
        const index = Array.from(
          active.room.querySelectorAll("[data-floor-select]"),
        ).indexOf(choice);
        go(
          new URL(`${location.pathname}#${floorAnchors[index]}`, location.href),
          true,
          false,
        );
        return;
      }
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      // Keys on the foundry's own press slide the camera along its one shot
      // instead of leaving it, exactly as the machine's levers do.
      const shot = link.dataset.pressKey
        ? foundryKeyShot[link.dataset.pressKey]
        : undefined;
      const onFoundry =
        route === "" &&
        active?.room.hasAttribute("data-press") &&
        !active.room.dataset.pressAsset;
      const target =
        shot && onFoundry
          ? new URL(`${location.pathname}#${shot}`, location.href)
          : new URL(link.href);
      if (go(target, true, true, inquiryTopicFor(link))) {
        event.preventDefault();
        if (shutter.progress) shutter.move(false);
      }
    },
    { signal },
  );

  function step(direction: number) {
    if (moving || !active) return false;
    const target = rooms[rooms.indexOf(active.room) + direction];
    return Boolean(
      target &&
      go(
        new URL(`${location.pathname}#${target.id}`, location.href),
        true,
        true,
      ),
    );
  }
  steps.addEventListener(
    "click",
    (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>(
        "button[data-step]",
      );
      if (button) step(Number(button.dataset.step));
    },
    { signal },
  );

  function canLeaveReadingRoom(direction: number) {
    if (!active) return false;
    const { readingFace } = active;
    if (!readingFace) return true;
    return direction < 0
      ? readingFace.scrollTop <= 0
      : readingFace.scrollTop + readingFace.clientHeight >=
          readingFace.scrollHeight - 2;
  }

  function ignoreRoomGesture(event: Event) {
    return (
      moving ||
      !active ||
      Boolean(shutter.progress) ||
      root.hasAttribute("data-world-moving") ||
      Boolean(document.querySelector("dialog[open]")) ||
      (event.target instanceof Element &&
        Boolean(event.target.closest("[data-scene-action-dock]")))
    );
  }

  let wheelUntil = 0;
  root.addEventListener(
    "wheel",
    (event) => {
      if (event.ctrlKey || ignoreRoomGesture(event)) return;
      const direction = Math.sign(event.deltaY);
      if (Math.abs(event.deltaY) <= 30 || !canLeaveReadingRoom(direction))
        return;
      if (performance.now() >= wheelUntil && step(direction))
        wheelUntil = performance.now() + 1100;
    },
    { signal, passive: true },
  );
  let touchStart:
    | {
        id: number;
        y: number;
        room: HTMLElement;
        previous: boolean;
        next: boolean;
      }
    | undefined;
  root.addEventListener(
    "touchstart",
    (event) => {
      touchStart = undefined;
      if (!active || event.touches.length !== 1 || ignoreRoomGesture(event))
        return;
      const touch = event.touches[0];
      touchStart = {
        id: touch.identifier,
        y: touch.clientY,
        room: active.room,
        previous: canLeaveReadingRoom(-1),
        next: canLeaveReadingRoom(1),
      };
    },
    {
      signal,
      passive: true,
    },
  );
  root.addEventListener(
    "touchend",
    (event) => {
      const start = touchStart;
      touchStart = undefined;
      if (!start || start.room !== active?.room || ignoreRoomGesture(event))
        return;
      const touch = Array.from(event.changedTouches).find(
        (point) => point.identifier === start.id,
      );
      if (!touch) return;
      const delta = start.y - touch.clientY;
      if (delta > 90 && start.next) step(1);
      else if (delta < -90 && start.previous) step(-1);
    },
    { signal, passive: true },
  );
  root.addEventListener(
    "keydown",
    (event) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        ignoreRoomGesture(event)
      )
        return;
      if (
        !(event.target instanceof Element) ||
        event.target.closest("input, textarea, select, dialog")
      )
        return;
      const direction =
        event.key === "PageDown" ? 1 : event.key === "PageUp" ? -1 : 0;
      if (!direction) return;
      if (!canLeaveReadingRoom(direction)) {
        // The fixed room controls do not make the scene the browser's
        // keyboard scroll target. Keep a little of the last page in view.
        const readingFace = active?.readingFace;
        readingFace?.scrollBy({
          top: direction * readingFace.clientHeight * 0.9,
          behavior: "instant",
        });
        event.preventDefault();
      } else if (step(direction)) event.preventDefault();
    },
    { signal },
  );

  function fromAddress() {
    go(new URL(location.href), false, false, currentInquiry());
  }

  function currentInquiry() {
    const state: unknown = history.state;
    if (
      state &&
      typeof state === "object" &&
      "inquiry" in state &&
      typeof state.inquiry === "string"
    )
      return state.inquiry;
  }
  root.addEventListener(
    "found42reviewreveal",
    (event) => {
      if (
        !(event instanceof CustomEvent) ||
        !(event.detail instanceof HTMLElement)
      )
        return;
      const target = event.detail;
      const room = target.closest<HTMLElement>("[data-scene-room]");
      if (!room || !rooms.includes(room)) return;
      const article = target.closest<HTMLElement>("[data-service-article]");
      const fragment = article?.id || room.id;
      void travel({ route, fragment }, false, false, target);
    },
    { signal },
  );
  addEventListener("popstate", fromAddress, { signal });
  addEventListener("hashchange", fromAddress, { signal });

  const resize = new ResizeObserver(() => {
    const view = world;
    if (!view) return;
    resizeWorld(view);
    requestDraw();
    const placement = active?.placement;
    if (!placement || moving) return;
    const updated = makePose();
    void placementPose(view, placement, updated).then(() => {
      if (moving || active?.placement !== placement || signal.aborted) return;
      copyPose(current, updated);
      requestDraw();
    });
  });
  resize.observe(root);

  // ───────────────────────── boot ─────────────────────────
  async function boot() {
    const previousRoom = active?.room;
    const previousScroll = active?.readingFace?.scrollTop;
    if (previousRoom) restoreSceneActions(previousRoom);
    const previousFocus = document.activeElement;
    const generation = ++rebuilding;
    const token = ++travelToken;
    pendingAddress = undefined;
    moving = false;
    delete root.dataset.atlasMoving;
    shutter.reset();
    controls.clear();
    collect();
    world?.dispose();
    world = undefined;
    try {
      const incoming = await createWorld(
        document.body,
        portrait.matches,
        signal,
      );
      if (generation !== rebuilding || signal.aborted) {
        incoming.dispose();
        return;
      }
      world = incoming;
      document.body.prepend(incoming.canvas);
      resizeWorld(incoming);
      incoming.canvas.addEventListener("webglcontextlost", failed, { signal });
    } catch {
      if (generation === rebuilding && !signal.aborted) failed();
      return;
    }
    describeStations();
    const url = new URL(location.href);
    const destination = destinationOf(url) ?? { route, fragment: "" };
    opened = false;
    const { room, anchor } = targetOf(destination.fragment);
    const placement = placementOf(room, destination.fragment);
    const pose = makePose();
    try {
      await placementPose(world, placement, pose);
    } catch {
      if (token === travelToken) failed();
      return;
    }
    if (token !== travelToken) return;
    copyPose(current, pose);
    rail = placement;
    world.followRail(placement.time);
    haze = 0;
    const { readingFace } = reveal(
      room,
      placement,
      anchor,
      false,
      currentInquiry(),
    );
    if (room === previousRoom && readingFace && previousScroll !== undefined)
      readingFace.scrollTop = previousScroll;
    if (
      room === previousRoom &&
      previousFocus instanceof HTMLElement &&
      room.contains(previousFocus)
    ) {
      requestAnimationFrame(() => {
        if (
          token === travelToken &&
          !signal.aborted &&
          active?.room === room &&
          document.activeElement === document.body
        )
          previousFocus.focus({ preventScroll: true });
      });
    }
    void warm(placement.station);
  }

  /** Brings the rest of the world in while the first room is on screen. */
  async function warm(first: StationId) {
    const order = [...stationSpecs.keys()].filter((id) => id !== first);
    const current = world;
    for (const id of order) {
      await new Promise<void>((resolve) =>
        "requestIdleCallback" in window
          ? requestIdleCallback(() => resolve(), { timeout: 1500 })
          : setTimeout(resolve, 250),
      );
      if (signal.aborted || world !== current) return;
      await world?.ensure(id).catch(() => undefined);
    }
  }

  portrait.addEventListener(
    "change",
    () => {
      void boot();
    },
    { signal },
  );

  void boot();
  syncSteps();

  function dispose() {
    if (signal.aborted) return;
    lifecycle.abort();
    travelToken++;
    resize.disconnect();
    preview.dispose();
    shutter.reset();
    world?.dispose();
    world = undefined;
    status.remove();
    steps.remove();
    directoryNav.remove();
    delete root.dataset.immersive;
    delete root.dataset.atlas;
    delete root.dataset.sceneLive;
  }

  return dispose;
}
