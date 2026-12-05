import { sitePath } from "../paths";

const sceneRoom = "[data-scene-room]";
const roomContents =
  "[data-press], [data-reading-hall], #companies, #services, #testimonials";
const pressStops = new Set(["press-workflows", "press-resources"]);
const roomLabels: Record<string, string> = {
  hero: "Opening press",
  companies: "Company conveyor",
  audiences: "Audience workbench",
  services: "Service floor",
  testimonials: "Testimonials",
  "founder-resources": "Founder and resources",
  "training-catalog": "Training catalog",
  "industry-archive": "Industry archive",
  "about-archive": "About archive",
  "resource-rack": "Resource rack",
  scorecard: "AI Readiness Scorecard",
};
const readyScene = [
  "[data-press-live]",
  "[data-floor-live]",
  "[data-hall-live]",
  "[data-company-room]",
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
export function mountSceneViewport(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>("#main")!;
  root.dataset.immersive = "";
  const lifecycle = new AbortController();
  const { signal } = lifecycle;

  const controls = document.createElement("nav");
  controls.className = "scene-navigation";
  controls.setAttribute("aria-label", "Room navigation");
  controls.innerHTML = `<button type="button" data-scene-direction="-1" aria-label="Previous room">←</button>
    <select aria-label="Choose a room"></select>
    <button type="button" data-scene-direction="1" aria-label="Next room">→</button>`;
  const roomSelect = controls.querySelector("select")!;
  const previousButton = controls.querySelector<HTMLButtonElement>(
    '[data-scene-direction="-1"]',
  )!;
  const nextButton = controls.querySelector<HTMLButtonElement>(
    '[data-scene-direction="1"]',
  )!;
  const loading = document.createElement("div");
  loading.className = "scene-loading";
  loading.innerHTML = `<div class="scene-loading-status">
    <p role="status"></p>
    <button type="button" hidden>Reload room</button>
    <a hidden>All versions</a>
  </div>`;
  const status = loading.querySelector("p")!;
  const retry = loading.querySelector("button")!;
  const exit = loading.querySelector("a")!;
  exit.href = sitePath("../");
  root.append(loading, controls);

  let rooms: HTMLElement[] = [];
  let active: HTMLElement | undefined;
  let pending: Landing | undefined;
  let visited = "";
  let timeout = 0;
  let landingFrame = 0;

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
    if (!active || !pending || !active.matches(readyScene)) return;
    const { target, focus } = pending;
    pending = undefined;
    if (!active.contains(target)) return;
    const heading = target.querySelector<HTMLElement>("h1, h2, h3") ?? target;
    if (target === active) root.scrollTop = 0;
    else if (target.getClientRects().length)
      root.scrollTo({
        top: root.scrollTop + target.getBoundingClientRect().top - 14,
      });
    if (focus && heading.getClientRects().length) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  function syncPresentation() {
    if (!active) return;
    const ready = active.matches(readyScene);
    active.inert = !ready;
    active.toggleAttribute("data-scene-ready", ready);
    if (loading.hidden === ready) return;
    loading.hidden = ready;
    clearTimeout(timeout);
    retry.hidden = true;
    exit.hidden = true;
    if (ready) {
      cancelAnimationFrame(landingFrame);
      landingFrame = requestAnimationFrame(finishLanding);
      return;
    }
    status.textContent = `Loading ${roomLabel(active)}…`;
    timeout = window.setTimeout(() => {
      status.textContent = "This room is taking longer than expected.";
      retry.hidden = false;
      exit.hidden = false;
    }, 8000);
  }

  const renderer = new MutationObserver(syncPresentation);

  function select(room: HTMLElement, landing?: Landing) {
    pending = landing;
    if (room !== active) {
      cancelAnimationFrame(landingFrame);
      renderer.disconnect();
      active = room;
      for (const candidate of rooms) {
        candidate.hidden = candidate !== room;
        candidate.inert = candidate !== room;
      }
      root.scrollTop = 0;
      const index = rooms.indexOf(room);
      roomSelect.value = room.id;
      previousButton.disabled = index === 0;
      nextButton.disabled = index === rooms.length - 1;
      loading.hidden = !room.matches(readyScene);
      renderer.observe(room, {
        attributes: true,
        attributeFilter: [
          "data-press-live",
          "data-floor-live",
          "data-hall-live",
          "data-company-room",
          "data-testimonial-world",
        ],
      });
    }
    syncPresentation();
    if (room.matches(readyScene)) finishLanding();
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
    if (pressStops.has(fragment)) return rooms[0];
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
    active = undefined;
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
      if (!(button instanceof HTMLButtonElement) || !active) return;
      const target =
        rooms[rooms.indexOf(active) + Number(button.dataset.sceneDirection)];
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
    clearTimeout(timeout);
    cancelAnimationFrame(landingFrame);
    controllers.delete(root);
    delete root.dataset.immersive;
  };
}
