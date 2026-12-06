import { dockSceneActions } from "@shared/scene-action-dock";
import { serviceBay } from "./layout";
import type { DockedRoom } from "./room-faces";
import type { World } from "./world";

const projectedControls =
  "[data-press-key], [data-floor-select], [data-floor-contact], .world-directory > *";

function hide(control: HTMLElement) {
  control.inert = true;
  delete control.dataset.keyLive;
  delete control.dataset.worldVisible;
}

function project(
  control: HTMLElement,
  box: ReturnType<World["locate"]>,
  kind: "press" | "world",
) {
  if (!box) {
    hide(control);
    return;
  }
  control.inert = false;
  control.style.setProperty(`--${kind}-key-left`, `${box.left}px`);
  control.style.setProperty(`--${kind}-key-top`, `${box.top}px`);
  control.style.setProperty(`--${kind}-key-width`, `${box.width}px`);
  control.style.setProperty(`--${kind}-key-height`, `${box.height}px`);
  control.dataset.keyLive = "";
  if (kind === "world") control.dataset.worldVisible = "";
}

export function mountProjectedControls(
  root: HTMLElement,
  navigation: HTMLElement,
  steps: readonly HTMLButtonElement[],
  directory: HTMLElement,
  signal: AbortSignal,
  requestDraw: () => void,
) {
  const directoryLinks =
    directory.querySelectorAll<HTMLElement>("[data-world-key]");
  const actionDock = "[data-scene-action-dock]";

  const stepsLayout = new ResizeObserver(() => {
    root.style.setProperty(
      "--atlas-steps-height",
      `${Math.ceil(navigation.getBoundingClientRect().height)}px`,
    );
    requestDraw();
  });
  stepsLayout.observe(navigation);
  const dockLayout = new MutationObserver(requestDraw);
  dockLayout.observe(root, {
    subtree: true,
    attributeFilter: ["data-scene-action-expanded"],
  });
  signal.addEventListener(
    "abort",
    () => {
      stepsLayout.disconnect();
      dockLayout.disconnect();
    },
    { once: true },
  );

  return {
    measure(room: HTMLElement | undefined, canNavigate: boolean) {
      if (!canNavigate) return { steps: [] };
      const viewport = root.getBoundingClientRect();
      const relative = (element: HTMLElement) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return {
          left: left - viewport.left,
          top: top - viewport.top,
          width,
          height,
        };
      };
      const stepBounds = steps.map((button) =>
        button.hidden ? undefined : relative(button),
      );
      const dock = room?.querySelector<HTMLElement>(actionDock);
      if (!dock) return { steps: stepBounds };
      const expanded = dock.hasAttribute("data-scene-action-expanded");
      const controls = dock.querySelectorAll<HTMLElement>(
        expanded
          ? ":scope > :is([data-press-key], [data-scene-action-toggle])"
          : "[data-scene-action-toggle]",
      );
      return {
        steps: stepBounds,
        selector: {
          panel: expanded ? relative(dock) : undefined,
          controls: Array.from(controls)
            .filter((control) => control.checkVisibility())
            .map(relative),
        },
      };
    },
    present(
      world: World,
      { room, placement, shot }: DockedRoom,
      directoryOpen: boolean,
    ) {
      const { station } = placement;
      const locatePress = (name: string) =>
        directoryOpen ? undefined : world.locate(station, name);
      for (const link of directoryLinks)
        project(link, world.locate(station, link.dataset.worldKey!), "world");
      root.dataset.worldMounted = "";

      if (room.hasAttribute("data-press")) {
        const keys = Array.from(
          room.querySelectorAll<HTMLElement>("[data-press-key]"),
        );
        for (const key of keys) {
          const controls = key.dataset.pressControls;
          const showing =
            !controls || controls === "chapter" || controls === shot;
          project(
            key,
            showing ? locatePress(key.dataset.pressKey!) : undefined,
            "press",
          );
        }
        if (shot !== "chapter" && keys.length) {
          const docked = Boolean(room.querySelector(actionDock));
          dockSceneActions(
            room,
            keys,
            "fair-comet",
            navigation.getBoundingClientRect().top -
              root.getBoundingClientRect().top,
          );
          if (docked !== Boolean(room.querySelector(actionDock))) requestDraw();
        }
      } else if (room.id === "services") {
        const bay = serviceBay(placement.time);
        room
          .querySelectorAll<HTMLElement>("[data-floor-select]")
          .forEach((button, index) =>
            project(
              button,
              locatePress(`service-bay-${bay}-${index}`),
              "press",
            ),
          );
        for (const contact of room.querySelectorAll<HTMLElement>(
          "[data-floor-contact]",
        ))
          project(
            contact,
            Number(contact.dataset.floorFor) === bay
              ? locatePress(contact.dataset.floorContact!)
              : undefined,
            "press",
          );
      }
    },
    clear() {
      root.querySelectorAll<HTMLElement>(projectedControls).forEach(hide);
    },
  };
}
