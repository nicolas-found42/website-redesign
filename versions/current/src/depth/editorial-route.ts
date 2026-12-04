import { pageMeta, renderPage } from "../pages";
import { routeFromPath } from "../paths";

function roomAt(url: URL) {
  if (url.origin !== location.origin) return;
  const route = routeFromPath(url.pathname);
  if (route === "about" || route === "blog") return route;
}

export function connectEditorialRooms(root: HTMLElement, region: HTMLElement) {
  const documentMain = region.parentElement;
  const stage = region.querySelector("[data-press-stage]");
  if (!documentMain || !stage) return;
  const main = documentMain;
  let room = roomAt(new URL(location.href));
  if (!room) return;

  function swap(url: URL, push: boolean) {
    const next = roomAt(url);
    if (!next || next === room) return false;
    const template = document.createElement("template");
    template.innerHTML = renderPage(next);
    const incoming = template.content.querySelector<HTMLElement>("#main");
    const opening = incoming?.querySelector<HTMLElement>("[data-press]");
    if (!incoming || !opening) return false;
    if (push) {
      const state: unknown = history.state;
      const previous = state && typeof state === "object" ? state : {};
      history.replaceState({ ...previous, foundryScroll: scrollY }, "");
      history.pushState({}, "", url);
    }
    room = next;
    document.title = pageMeta[next].title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", pageMeta[next].description);
    root
      .querySelectorAll<HTMLAnchorElement>("#navigation a")
      .forEach((link) => {
        if (routeFromPath(link.pathname) === next)
          link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });

    // Keep the stage and its rendering surface connected during the chapter swap.
    for (const node of Array.from(region.children))
      if (node !== stage) node.remove();
    for (const node of Array.from(opening.children))
      if (!node.matches("[data-press-stage]")) region.append(node);
    region.dataset.pressPosition = opening.dataset.pressPosition;
    region.dataset.pressName = opening.dataset.pressName;
    for (const node of Array.from(main.children))
      if (node !== region && node !== main.firstElementChild) node.remove();
    for (const node of Array.from(incoming.children))
      if (node !== opening && node !== incoming.firstElementChild)
        main.append(node);
    root.dispatchEvent(new Event("editorialroomchange"));
    return true;
  }

  function land() {
    const target = document.getElementById(location.hash.slice(1));
    if (target) {
      if (target.matches(".essay-list > article")) {
        const details = target.querySelector("details");
        if (details) details.open = true;
      }
      target.scrollIntoView({ behavior: "instant" });
      const heading = target.querySelector("h2, h3");
      if (heading instanceof HTMLElement) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
      return;
    }
    const state: unknown = history.state;
    if (
      state &&
      typeof state === "object" &&
      "foundryScroll" in state &&
      typeof state.foundryScroll === "number"
    ) {
      scrollTo({ top: state.foundryScroll, behavior: "instant" });
    }
  }

  return { swap, land };
}
