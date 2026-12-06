import { sitePath } from "../paths";
import type { MotionPreference } from "../motion-preference";
import { stillDirectory } from "./press-markup";
import { scenePreview } from "./scene-preview";

const sceneRoom = "[data-scene-room]";
export const cabinetMinimumHeight = 180;
const cabinetRooms = "#companies, #testimonials, [data-reading-hall]";
const roomContents =
  "[data-press], [data-reading-hall], #companies, #services, #testimonials";
const pressStops = new Set(["press-workflows", "press-resources"]);
const roomLabels: Record<string, string> = {
  hero: "Opening press",
  companies: "Company conveyor",
  audiences: "Audience workbench",
  engagements: "Engagements",
  services: "Service floor",
  testimonials: "Testimonials",
  "founder-resources": "Founder & resources",
  "training-catalog": "Training catalog",
  "industry-archive": "Industry archive",
  "about-archive": "About archive",
  "resource-rack": "Resource rack",
  scorecard: "Readiness scorecard",
};
const readyScene = [
  "[data-press-live]",
  "[data-floor-live]",
  "[data-hall-live]",
  "[data-company-room]",
  "[data-company-still]",
  "[data-testimonial-world]",
].join(", ");

type Landing = { target: HTMLElement; focus: boolean };
const controllers = new WeakMap<HTMLElement, (landing: Landing) => void>();

export function sceneViewport() {
  return document.querySelector<HTMLElement>("#app[data-immersive]");
}

export function sceneScrollTop() {
  return sceneViewport()?.scrollTop ?? window.scrollY;
}

export function scrollScene(options: ScrollToOptions) {
  (sceneViewport() ?? window).scrollTo(options);
}

export function scrollSceneBy(options: ScrollToOptions) {
  (sceneViewport() ?? window).scrollBy(options);
}

export function landInScene(target: HTMLElement, focus = false) {
  const viewport = target.closest<HTMLElement>("#app[data-immersive]");
  const visit = viewport && controllers.get(viewport);
  if (visit) visit({ target, focus });
  else target.scrollIntoView({ block: "start", behavior: "instant" });
}

/** Only the active room participates in layout. Reading moves inside its canvas. */
export function mountSceneViewport(
  root: HTMLElement,
  motion: MotionPreference,
) {
  const main = root.querySelector<HTMLElement>("#main")!;
  root.dataset.immersive = "";
  const lifecycle = new AbortController();
  const { signal } = lifecycle;
  const preview = scenePreview(motion);

  const controls = document.createElement("nav");
  controls.className = "scene-navigation";
  controls.setAttribute("aria-label", "Room navigation");
  controls.innerHTML = `<button type="button" data-scene-direction="-1" aria-label="Previous room">←</button>
    <select aria-label="Choose a room"></select>
    <button type="button" data-scene-direction="1" aria-label="Next room">→</button>`;
  const roomSelect = controls.querySelector("select")!;
  const directoryMarkup = document.createElement("template");
  directoryMarkup.innerHTML = stillDirectory("scene-directory");
  const compactDirectory = directoryMarkup.content.querySelector("details")!;
  const directorySummary = compactDirectory.querySelector("summary")!;
  compactDirectory.hidden = true;
  main.before(compactDirectory);
  compactDirectory.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !compactDirectory.open) return;
      event.preventDefault();
      event.stopPropagation();
      compactDirectory.open = false;
      directorySummary.focus({ preventScroll: true });
    },
    { signal },
  );
  const previousButton = controls.querySelector<HTMLButtonElement>(
    '[data-scene-direction="-1"]',
  )!;
  const nextButton = controls.querySelector<HTMLButtonElement>(
    '[data-scene-direction="1"]',
  )!;
  const recovery = document.createElement("div");
  recovery.className = "scene-recovery";
  recovery.hidden = true;
  recovery.innerHTML = `<p role="status"></p>
    <button type="button">Reload room</button>
    <a>All versions</a>`;
  const recoveryMessage = recovery.querySelector("p")!;
  const retry = recovery.querySelector("button")!;
  const exit = recovery.querySelector("a")!;
  exit.href = sitePath("../");
  root.before(controls);
  root.after(recovery);
  const pageLayout = document.documentElement.style;
  const measureNavigation = () =>
    pageLayout.setProperty(
      "--current-navigation-height",
      `${controls.offsetHeight}px`,
    );
  const navigationLayout = new ResizeObserver(measureNavigation);
  navigationLayout.observe(controls);
  measureNavigation();

  let rooms: HTMLElement[] = [];
  let active: HTMLElement | undefined;
  let requested: HTMLElement | undefined;
  let landing: Landing | undefined;
  let visited = "";
  let timeout = 0;
  let landingFrame = 0;
  function syncDirectory() {
    const show = Boolean(
      active?.matches(cabinetRooms) &&
      active.hasAttribute("data-scene-ready") &&
      root.clientHeight <= cabinetMinimumHeight,
    );
    if (show === !compactDirectory.hidden) return;
    const focused = document.activeElement;
    const previousDirectory = focused?.closest(
      "[data-world-directory], .company-directory",
    );
    compactDirectory.hidden = !show;
    compactDirectory.open = false;
    root.toggleAttribute("data-native-room-directory", show);
    if (show && previousDirectory && active?.contains(previousDirectory))
      directorySummary.focus({ preventScroll: true });
    else if (!show && compactDirectory.contains(focused))
      roomSelect.focus({ preventScroll: true });
  }
  const directoryLayout = new ResizeObserver(syncDirectory);
  directoryLayout.observe(root);

  function roomLabel(room: HTMLElement) {
    return (
      roomLabels[room.id] ||
      room.dataset.pressName ||
      room.getAttribute("aria-label") ||
      room.querySelector("h1, h2")?.textContent?.trim() ||
      "Rooms"
    );
  }

  function finishLanding() {
    if (!active || !landing || !active.matches(readyScene)) return;
    const { target, focus } = landing;
    landing = undefined;
    if (!active.contains(target)) return;
    const heading = target.querySelector<HTMLElement>("h1, h2, h3") ?? target;
    if (target === active) root.scrollTop = 0;
    else if (target.getClientRects().length)
      root.scrollTo({
        top:
          root.scrollTop +
          target.getBoundingClientRect().top -
          root.getBoundingClientRect().top -
          parseFloat(getComputedStyle(root).scrollPaddingBlockStart),
      });
    if (focus && heading.getClientRects().length) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function clearRecovery() {
    clearTimeout(timeout);
    recovery.hidden = true;
  }

  function allowRecovery() {
    clearRecovery();
    timeout = window.setTimeout(() => {
      recoveryMessage.textContent = "This room is still loading.";
      recovery.hidden = false;
    }, 8000);
  }

  const renderer = new MutationObserver(syncPresentation);
  const rendererOptions = {
    attributes: true,
    attributeFilter: [
      "data-press-live",
      "data-press-failed",
      "data-floor-live",
      "data-hall-live",
      "data-company-room",
      "data-company-still",
      "data-testimonial-world",
    ],
  };

  function observeRooms() {
    renderer.disconnect();
    if (active) renderer.observe(active, rendererOptions);
    if (requested && requested !== active)
      renderer.observe(requested, rendererOptions);
  }

  function hide(room: HTMLElement) {
    room.hidden = true;
    room.inert = true;
    delete room.dataset.scenePreparing;
    delete room.dataset.sceneReady;
    room.dispatchEvent(new Event("found42sceneleave"));
  }

  function syncPresentation() {
    if (
      active &&
      !active.matches(readyScene) &&
      active.hasAttribute("data-scene-ready")
    ) {
      active.inert = true;
      delete active.dataset.sceneReady;
      syncDirectory();
      preview.show(active.id, location.hash);
      allowRecovery();
    }
    const room = requested;
    if (room?.hasAttribute("data-press-failed")) {
      clearRecovery();
      recoveryMessage.textContent = "This room couldn’t open.";
      recovery.hidden = false;
      return;
    }
    if (!room?.matches(readyScene)) return;
    if (room === active && room.hasAttribute("data-scene-ready")) {
      finishLanding();
      return;
    }
    if (active && active !== room) hide(active);
    active = room;
    delete room.dataset.scenePreparing;
    room.dataset.sceneReady = "";
    room.inert = false;
    syncDirectory();
    clearRecovery();
    observeRooms();
    if (landing) root.scrollTop = 0;
    finishLanding();
    // Reading geometry can change between staging and the first live paint.
    cancelAnimationFrame(landingFrame);
    landingFrame = requestAnimationFrame(() => preview.reveal());
  }

  function select(room: HTMLElement, destination: Landing) {
    landing = destination;
    if (room !== requested) {
      cancelAnimationFrame(landingFrame);
      const superseded = requested;
      requested = room;
      compactDirectory.open = false;
      if (superseded && superseded !== active) hide(superseded);
      if (active && room !== active && preview.freeze(active)) {
        hide(active);
        active = undefined;
        syncDirectory();
      }
      const index = rooms.indexOf(room);
      roomSelect.value = room.id;
      previousButton.disabled = index === 0;
      nextButton.disabled = index === rooms.length - 1;
      if (room !== active) {
        room.dataset.scenePreparing = "";
        room.inert = true;
        room.hidden = false;
        room.dispatchEvent(new Event("found42sceneprepare"));
      }
      observeRooms();
      if (!room.matches(readyScene)) {
        if (!active?.hasAttribute("data-scene-ready")) {
          const fragment = location.hash.slice(1);
          preview.show(
            room.id,
            pressStops.has(fragment) ? fragment : destination.target.id,
          );
        }
        allowRecovery();
      } else clearRecovery();
    }
    syncPresentation();
  }

  function visit({ target, focus }: Landing) {
    const room = target.closest<HTMLElement>(sceneRoom) ?? rooms[0];
    if (!room || !rooms.includes(room)) return;
    if (!room.contains(target)) target = room;
    if (target.matches(".essay-list > article")) {
      const essay = target.querySelector("details");
      if (essay) essay.open = true;
    }
    select(room, { target, focus });
  }

  function fragmentTarget() {
    const fragment = location.hash.slice(1);
    if (!fragment || pressStops.has(fragment)) return rooms[0];
    try {
      return document.getElementById(decodeURIComponent(fragment)) ?? rooms[0];
    } catch {
      return rooms[0];
    }
  }

  function fromAddress() {
    if (visited === location.href) return;
    visited = location.href;
    const target = fragmentTarget();
    if (target) visit({ target, focus: false });
  }

  function refresh(event?: Event) {
    if (main.querySelector("#preview-note"))
      root.querySelectorAll("[data-world-directory]").forEach((directory) => {
        directory.setAttribute("aria-describedby", "preview-note");
      });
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
            : room.dataset.readingMachine
              ? `room-${room.dataset.readingMachine}-${index + 1}`
              : `room-${index + 1}`;
    }
    roomSelect.replaceChildren(
      ...rooms.map((room) => new Option(roomLabel(room), room.id)),
    );
    if (active && !rooms.includes(active)) active = undefined;
    requested = undefined;
    for (const room of rooms) if (room !== active) hide(room);
    visited = "";
    // In-document route swaps keep the original camera until its handoff lands.
    const target = event ? rooms[0] : fragmentTarget();
    if (target) visit({ target, focus: false });
    visited = location.href;
  }

  function navigate(target: HTMLElement) {
    if (location.hash !== `#${target.id}`) {
      history.pushState({}, "", `#${target.id}`);
      dispatchEvent(new HashChangeEvent("hashchange"));
    }
    visited = location.href;
    visit({ target, focus: true });
  }

  controllers.set(root, visit);
  controls.addEventListener(
    "click",
    (event) => {
      const button = event.target;
      if (!(button instanceof HTMLButtonElement) || !requested) return;
      const target =
        rooms[rooms.indexOf(requested) + Number(button.dataset.sceneDirection)];
      if (target) navigate(target);
    },
    { signal },
  );
  roomSelect.addEventListener(
    "change",
    () => {
      const target = rooms.find((room) => room.id === roomSelect.value);
      if (target) navigate(target);
    },
    { signal },
  );
  retry.addEventListener("click", () => location.reload(), { signal });
  root.addEventListener(
    "click",
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      const url = new URL(link.href);
      if (
        url.origin !== location.origin ||
        url.pathname !== location.pathname ||
        url.search !== location.search ||
        !url.hash
      )
        return;
      // The press owns its moving keys, including the editorial camera handoff.
      if (
        link.hasAttribute("data-press-key") ||
        pressStops.has(url.hash.slice(1))
      )
        return;
      const target = document.getElementById(url.hash.slice(1));
      if (!target || !root.contains(target)) return;
      event.preventDefault();
      navigate(target);
    },
    { signal },
  );
  for (const event of ["foundryroutechange", "editorialroomchange"])
    root.addEventListener(event, refresh, { signal });
  root.addEventListener(
    "found42reviewreveal",
    (event) => {
      if (
        event instanceof CustomEvent &&
        event.detail instanceof HTMLElement &&
        root.contains(event.detail)
      )
        visit({ target: event.detail, focus: false });
    },
    { signal },
  );
  window.addEventListener("popstate", fromAddress, { signal });
  window.addEventListener("hashchange", fromAddress, { signal });
  refresh();

  return () => {
    lifecycle.abort();
    renderer.disconnect();
    navigationLayout.disconnect();
    directoryLayout.disconnect();
    pageLayout.removeProperty("--current-navigation-height");
    clearTimeout(timeout);
    cancelAnimationFrame(landingFrame);
    preview.dispose();
    controls.remove();
    recovery.remove();
    compactDirectory.remove();
    controllers.delete(root);
    delete root.dataset.immersive;
    delete root.dataset.nativeRoomDirectory;
  };
}
