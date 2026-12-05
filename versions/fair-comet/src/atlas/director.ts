import type { MotionPreference } from "../motion-preference";
import { pageMeta } from "../pages";
import { routeFromPath, sitePath } from "../paths";
import { directoryMotion } from "../depth/directory-motion";
import { directoryNavigation } from "../depth/press-markup";
import { scenePreview } from "../depth/scene-preview";
import {
  floorAnchors,
  floorStops,
  foundryShots,
  placementOf,
  stationSpecs,
  type Placement,
  type StationId,
} from "./layout";
import { planFlight } from "./flight";
import {
  copyPose,
  createWorld,
  makePose,
  type Pose,
  type World,
} from "./world";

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
  steps.setAttribute("aria-label", "Move through the rooms");
  steps.innerHTML = `<button type="button" data-step="-1"></button><button type="button" data-step="1"></button>`;
  const back = steps.querySelector<HTMLButtonElement>('[data-step="-1"]')!;
  const next = steps.querySelector<HTMLButtonElement>('[data-step="1"]')!;
  const holder = document.createElement("div");
  holder.innerHTML = directoryNavigation();
  const directoryNav = holder.firstElementChild as HTMLElement;
  root.append(status, steps, directoryNav);
  const directoryLinks = Array.from(
    directoryNav.querySelectorAll<HTMLElement>("[data-world-key]"),
  );

  let world: World | undefined;
  let route = routeFromPath(location.pathname);
  let rooms: HTMLElement[] = [];
  let active: HTMLElement | undefined;
  let activePlacement: Placement | undefined;
  let activeShot = "";
  const current = makePose();
  let haze = 0;
  let moving = false;
  let queued = false;
  let travelToken = 0;
  let width = 0;
  let height = 0;
  let ratio = 1;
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
    if (url.origin !== location.origin || url.search) return;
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
  function measure() {
    const box = root.getBoundingClientRect();
    width = Math.max(1, Math.round(box.width));
    height = Math.max(1, Math.round(box.height));
    ratio = devicePixelRatio;
    world?.resize(width, height, ratio);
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
    if (!world || !width) return;
    world.draw({
      pose: current,
      haze,
      directory: shutter.progress,
      width,
      height,
      ratio,
    });
    if (!moving) presentKeys();
    if (!opened) {
      opened = true;
      root.dataset.sceneLive = "";
      world.canvas.dataset.sceneReady = "";
      preview.reveal();
    }
  }

  function shotOf(room: HTMLElement, placement: Placement) {
    if (room.dataset.pressAsset) return "chapter";
    if (placement.station !== "foundry") return "";
    return placement.time >= 0.99
      ? "dispatch"
      : placement.time >= 0.5
        ? "assembly"
        : "strike";
  }

  /** Puts each page control over the 3D part it is physically attached to. */
  function presentKeys() {
    if (!world) return;
    const station = activePlacement?.station;
    for (const link of directoryLinks) {
      const box = world.locate(station ?? "foundry", link.dataset.worldKey!);
      place(link, box, "world");
    }
    if (!active || !station) return;
    root.dataset.worldMounted = "";
    if (active.hasAttribute("data-press")) {
      for (const link of active.querySelectorAll<HTMLElement>(
        "[data-press-key]",
      )) {
        const controls = link.dataset.pressControls;
        const showing =
          !controls || controls === "chapter" || controls === activeShot;
        place(
          link,
          showing ? world.locate(station, link.dataset.pressKey!) : undefined,
          "press",
        );
      }
    } else if (active.id === "services") {
      const bay = Math.max(
        0,
        floorStops.indexOf(activePlacement!.time as never),
      );
      const buttons = Array.from(
        active.querySelectorAll<HTMLElement>("[data-floor-select]"),
      );
      buttons.forEach((button, index) =>
        place(
          button,
          world!.locate(station, `service-bay-${bay}-${index}`),
          "press",
        ),
      );
      for (const contact of active.querySelectorAll<HTMLElement>(
        "[data-floor-contact]",
      ))
        place(
          contact,
          Number(contact.dataset.floorFor) === bay
            ? world.locate(station, contact.dataset.floorContact!)
            : undefined,
          "press",
        );
    }
  }

  function place(
    link: HTMLElement,
    box: ReturnType<World["locate"]>,
    kind: "press" | "world",
  ) {
    const prefix = kind === "press" ? "press" : "world";
    if (!box || (shutter.progress > 0 && kind === "press")) {
      link.removeAttribute("data-key-live");
      return;
    }
    link.style.setProperty(`--${prefix}-key-left`, `${box.left}px`);
    link.style.setProperty(`--${prefix}-key-top`, `${box.top}px`);
    link.style.setProperty(`--${prefix}-key-width`, `${box.width}px`);
    link.style.setProperty(`--${prefix}-key-height`, `${box.height}px`);
    link.dataset.keyLive = "";
    if (kind === "world") link.dataset.worldVisible = "";
  }

  function clearKeys() {
    for (const link of root.querySelectorAll("[data-key-live]")) {
      link.removeAttribute("data-key-live");
      link.removeAttribute("data-world-visible");
    }
  }

  async function placementPose(placement: Placement, out: Pose) {
    const station = await world!.ensure(placement.station);
    return station.pose(placement.time, world!.aspect(), out);
  }

  // ───────────────────────── travel ─────────────────────────
  function reveal(
    room: HTMLElement,
    placement: Placement,
    anchor?: HTMLElement,
    focus = false,
  ) {
    active = room;
    activePlacement = placement;
    activeShot = shotOf(room, placement);
    room.hidden = false;
    room.inert = false;
    room.dataset.atlas = "docked";
    // Review mode only pins feedback to rooms that are showing.
    room.dataset.sceneReady = "";
    root.dataset.atlasRoom = room.id;
    root.scrollTop = 0;
    if (anchor?.getClientRects().length)
      root.scrollTo({
        top: root.scrollTop + anchor.getBoundingClientRect().top - 24,
      });
    if (anchor?.matches(".essay-list > article")) {
      const essay = anchor.querySelector("details");
      if (essay) essay.open = true;
    }
    syncSteps();
    syncServices(room, placement);
    status.textContent = labelOf(room);
    if (focus) {
      const heading =
        anchor?.querySelector<HTMLElement>("h1, h2, h3") ??
        room.querySelector<HTMLElement>("h1, h2, h3") ??
        room;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    requestDraw();
  }

  function syncServices(room: HTMLElement, placement: Placement) {
    if (room.id !== "services") return;
    const bay = Math.max(0, floorStops.indexOf(placement.time as never));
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
    const index = active ? rooms.indexOf(active) : -1;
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
    const left = active;
    left.inert = true;
    left.dataset.atlas = "leaving";
    delete left.dataset.sceneReady;
    active = undefined;
    clearKeys();
    shutter.reset();
    const done = () => {
      if (left.dataset.atlas === "leaving") left.hidden = true;
    };
    if (motion.matches) done();
    else setTimeout(done, 200);
  }

  async function travel(
    destination: Destination,
    push: boolean,
    focus: boolean,
  ) {
    if (!world) return;
    const token = ++travelToken;
    if (push) history.pushState({}, "", urlFor(destination));
    status.textContent = "Travelling";
    leave();
    if (destination.route !== route) swapRoute(destination.route);
    const { room, anchor } = targetOf(destination.fragment);
    if (!room) return;
    const placement = placementOf(room, destination.fragment);
    let target: Pose;
    try {
      target = await placementPose(placement, makePose());
    } catch {
      return failed();
    }
    if (token !== travelToken) return;
    const from = copyPose(makePose(), current);
    const sameStation = fromStation === placement.station;
    const originTime = fromTime;
    fromStation = placement.station;
    fromTime = placement.time;
    if (motion.matches || document.hidden || !opened) {
      copyPose(current, target);
      haze = 0;
      reveal(room, placement, anchor, focus);
      return;
    }
    moving = true;
    root.dataset.atlasMoving = "";
    const station = world.station(placement.station)!;
    const start = performance.now();
    if (sameStation && originTime !== placement.time) {
      const gateTravel =
        placement.station === "foundry"
          ? Math.abs(
              Math.max(0, originTime - 0.54) -
                Math.max(0, placement.time - 0.54),
            )
          : 0;
      const duration = Math.max(
        600,
        3300 * (Math.abs(originTime - placement.time) + gateTravel),
      );
      const step = (now: number) => {
        if (token !== travelToken) return;
        const u = Math.min(1, (now - start) / duration);
        const t =
          originTime + (placement.time - originTime) * (u * u * (3 - 2 * u));
        station.pose(t, world!.aspect(), current);
        world!.followRail(t);
        haze = 0;
        world!.draw({
          pose: current,
          haze,
          directory: shutter.progress,
          width,
          height,
          ratio,
        });
        if (u < 1) requestAnimationFrame(step);
        else land();
      };
      requestAnimationFrame(step);
    } else if (sameStation) {
      land();
    } else {
      // Rooms outside the flight's start and end keep the pose they last had.
      const flight = planFlight(from, target);
      const step = (now: number) => {
        if (token !== travelToken) return;
        const u = Math.min(1, (now - start) / (flight.duration * 1000));
        const out = flight.at(u, current);
        haze = out.haze;
        world!.draw({
          pose: current,
          haze,
          directory: shutter.progress,
          width,
          height,
          ratio,
        });
        if (u < 1) requestAnimationFrame(step);
        else land();
      };
      requestAnimationFrame(step);
    }
    function land() {
      if (token !== travelToken) return;
      copyPose(current, target);
      haze = 0;
      moving = false;
      delete root.dataset.atlasMoving;
      reveal(room, placement, anchor, focus);
    }
  }

  let fromStation: StationId | undefined;
  let fromTime = 0;

  function urlFor({ route: next, fragment }: Destination) {
    return `${sitePath(next ? `${next}/` : "")}${fragment ? `#${fragment}` : ""}`;
  }

  function failed() {
    window.dispatchEvent(new Event("found42entryunavailable"));
  }

  function go(url: URL, push: boolean, focus = true) {
    const destination = destinationOf(url);
    if (!destination) return false;
    void travel(destination, push && url.href !== location.href, focus);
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
      if (choice && active?.id === "services") {
        const index = Array.from(
          active.querySelectorAll("[data-floor-select]"),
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
        (link.target && link.target !== "_self") ||
        link.hasAttribute("data-dialog")
      )
        return;
      // Keys on the foundry's own press slide the camera along its one shot
      // instead of leaving it, exactly as the machine's levers do.
      const shot = link.dataset.pressKey
        ? foundryKeyShot[link.dataset.pressKey]
        : undefined;
      const onFoundry =
        route === "" &&
        active?.hasAttribute("data-press") &&
        !active.dataset.pressAsset;
      const target =
        shot && onFoundry
          ? new URL(`${location.pathname}#${shot}`, location.href)
          : new URL(link.href);
      if (go(target, true)) {
        event.preventDefault();
        if (shutter.progress) shutter.move(false);
      }
    },
    { signal },
  );

  function step(direction: number) {
    if (moving || !active) return;
    const target = rooms[rooms.indexOf(active) + direction];
    if (target)
      go(
        new URL(`${location.pathname}#${target.id}`, location.href),
        true,
        true,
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
  let wheelUntil = 0;
  root.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        moving ||
        !active ||
        document.querySelector("dialog[open]")
      )
        return;
      const docked =
        !active.hasAttribute("data-press") && active.id !== "services";
      const room = root;
      const atEnd = room.scrollTop + room.clientHeight >= room.scrollHeight - 2;
      const atStart = room.scrollTop <= 0;
      const forward = event.deltaY > 30 && (!docked || atEnd);
      const backward = event.deltaY < -30 && (!docked || atStart);
      if ((!forward && !backward) || performance.now() < wheelUntil) return;
      wheelUntil = performance.now() + 1100;
      step(forward ? 1 : -1);
    },
    { signal, passive: true },
  );
  let touchY = 0;
  root.addEventListener(
    "touchstart",
    (event) => (touchY = event.touches[0].clientY),
    {
      signal,
      passive: true,
    },
  );
  root.addEventListener(
    "touchend",
    (event) => {
      if (moving || !active) return;
      const delta = touchY - event.changedTouches[0].clientY;
      const docked =
        !active.hasAttribute("data-press") && active.id !== "services";
      const atEnd = root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
      const atStart = root.scrollTop <= 0;
      if (delta > 90 && (!docked || atEnd)) step(1);
      else if (delta < -90 && (!docked || atStart)) step(-1);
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
        event.metaKey
      )
        return;
      if (
        !(event.target instanceof Element) ||
        event.target.closest("input, textarea, select, dialog")
      )
        return;
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "PageDown") step(1);
      else if (event.key === "PageUp") step(-1);
    },
    { signal },
  );

  function fromAddress() {
    go(new URL(location.href), false, false);
  }
  addEventListener("popstate", fromAddress, { signal });
  addEventListener("hashchange", fromAddress, { signal });

  const resize = new ResizeObserver(() => {
    measure();
    requestDraw();
  });
  resize.observe(root);

  // ───────────────────────── boot ─────────────────────────
  async function boot() {
    const generation = ++rebuilding;
    collect();
    measure();
    try {
      world?.dispose();
      world = await createWorld(document.body, portrait.matches, signal);
      document.body.prepend(world.canvas);
      world.resize(width, height, ratio);
      world.canvas.addEventListener("webglcontextlost", failed, { signal });
    } catch {
      failed();
      return;
    }
    if (generation !== rebuilding || signal.aborted) return;
    describeStations();
    const url = new URL(location.href);
    const destination = destinationOf(url) ?? { route, fragment: "" };
    opened = false;
    const { room, anchor } = targetOf(destination.fragment);
    const placement = placementOf(room, destination.fragment);
    try {
      await placementPose(placement, current);
    } catch {
      failed();
      return;
    }
    fromStation = placement.station;
    fromTime = placement.time;
    world.followRail(placement.time);
    haze = 0;
    reveal(room, placement, anchor, false);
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

  return () => {
    lifecycle.abort();
    resize.disconnect();
    preview.dispose();
    shutter.reset();
    world?.dispose();
    status.remove();
    steps.remove();
    directoryNav.remove();
    delete root.dataset.immersive;
    delete root.dataset.atlas;
  };
}
