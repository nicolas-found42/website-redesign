import { renderHomepage } from "../homepage";
import { pageMeta, renderPage } from "../pages";
import { routeFromPath, sitePath } from "../paths";

type Route = "" | "resources";
const cameraFragments = new Set(["hero", "press-workflows", "press-resources"]);

function routeAt(url: URL): Route | undefined {
  if (
    url.origin !== location.origin ||
    url.search ||
    !url.pathname.startsWith(sitePath())
  )
    return;
  const route = routeFromPath(url.pathname);
  if (route === "" || route === "resources") return route;
}

const entryState = () => {
  const state: unknown = history.state;
  return state && typeof state === "object"
    ? (state as { foundryScroll?: number; foundryKey?: string })
    : {};
};

function documentAnchor(url: URL) {
  const id = url.hash.slice(1);
  return id && !cameraFragments.has(id) ? document.getElementById(id) : null;
}

export function connectFoundryRoutes(root: HTMLElement, opening: HTMLElement) {
  const main = opening.parentElement;
  const stage = opening.querySelector("[data-press-stage]");
  if (!main || main.id !== "main" || !stage) return;
  let route = routeAt(new URL(location.href));
  if (route === undefined) return;

  // Cache only the native worksheet so this document can restore unanswered,
  // in-progress and completed states without writing personal information.
  let worksheet: HTMLElement | undefined;
  const notice = main.firstElementChild;

  function swap(url: URL, push: boolean, focus?: string) {
    const next = routeAt(url);
    if (next === undefined || next === route) return false;
    const template = document.createElement("template");
    template.innerHTML = next ? renderPage(next) : renderHomepage();
    const fresh = template.content.querySelector("#main");
    const nextOpening = fresh?.querySelector(":scope > [data-press]");
    if (!fresh || !nextOpening) return false;

    if (push) {
      history.replaceState(
        { ...entryState(), foundryScroll: scrollY, foundryKey: focus },
        "",
      );
      history.pushState({}, "", url);
    }
    if (route === "resources")
      worksheet = main!.querySelector<HTMLElement>("#scorecard") ?? undefined;
    if (next === "resources" && worksheet)
      fresh.querySelector("#scorecard")?.replaceWith(worksheet);
    route = next;
    document.title = pageMeta[next].title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", pageMeta[next].description);
    root
      .querySelectorAll<HTMLAnchorElement>("#navigation a")
      .forEach((item) => {
        if (routeFromPath(item.pathname) === next)
          item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });

    // The canvas, status, directory, ResizeObserver and worker stay attached.
    for (const name of [
      "id",
      "class",
      "aria-labelledby",
      "data-press-start",
      "data-folio",
    ]) {
      const value = nextOpening.getAttribute(name);
      if (value === null) opening.removeAttribute(name);
      else opening.setAttribute(name, value);
    }
    for (const node of Array.from(opening.children))
      if (node !== stage) node.remove();
    for (const node of Array.from(nextOpening.children))
      if (!node.matches("[data-press-stage]")) opening.append(node);
    for (const node of Array.from(main!.children))
      if (node !== opening && node !== notice) node.remove();
    for (const node of Array.from(fresh.children))
      if (node !== nextOpening && node !== fresh.firstElementChild)
        main!.append(node);

    root.dispatchEvent(new Event("foundryroutechange"));
    return true;
  }

  function land(arrival: URL, push: boolean) {
    const url = new URL(location.href);
    const newlyOpened = push && arrival.href === url.href;
    const target = documentAnchor(url);
    const state = entryState();
    if (target) target.scrollIntoView({ behavior: "instant" });
    else if (!newlyOpened && typeof state.foundryScroll === "number")
      scrollTo({ top: state.foundryScroll, behavior: "instant" });
    const key =
      !target && !newlyOpened && state.foundryKey
        ? Array.from(
            opening.querySelectorAll<HTMLElement>("[data-press-key]"),
          ).find((control) => control.dataset.pressKey === state.foundryKey)
        : undefined;
    if (key?.getClientRects().length) key.focus({ preventScroll: true });
    else if (target) {
      const label = target.querySelector<HTMLElement>("h2, h3") ?? target;
      label.tabIndex = -1;
      label.focus({ preventScroll: true });
    }
  }

  return {
    swap,
    land,
    hasDocumentAnchor: (url: URL) =>
      routeAt(url) === route && Boolean(documentAnchor(url)),
  };
}
