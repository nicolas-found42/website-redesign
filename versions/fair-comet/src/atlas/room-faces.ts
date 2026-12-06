import type { Placement } from "./layout";
import type { World } from "./world";

function shotOf(room: HTMLElement, placement: Placement) {
  if (room.dataset.pressAsset) return "chapter";
  if (placement.station !== "foundry") return "";
  if (placement.time >= 0.99) return "dispatch";
  return placement.time >= 0.5 ? "assembly" : "strike";
}

export function dockRoom(room: HTMLElement, placement: Placement) {
  return {
    room,
    placement,
    shot: shotOf(room, placement),
    readingFace: room.querySelector<HTMLElement>(
      ":scope > [data-console-face]",
    ),
    surfaces: room.querySelectorAll<HTMLElement>("[data-console-face]"),
  };
}

export type DockedRoom = ReturnType<typeof dockRoom>;

export function prepareReadingFace(room: HTMLElement, label: string) {
  if (
    room.hasAttribute("data-press") ||
    room.id === "services" ||
    room.querySelector(":scope > [data-console-face]")
  )
    return;
  const face = document.createElement("div");
  face.dataset.consoleFace = "reading";
  face.tabIndex = 0;
  face.setAttribute("role", "region");
  face.setAttribute("aria-label", `${label} console`);
  const page = document.createElement("div");
  page.className = "console-page";
  page.append(...room.childNodes);
  face.append(page);
  room.append(face);
}

export function projectRoomFaces(
  world: World,
  { placement, surfaces }: DockedRoom,
  consoleFace: ReturnType<World["draw"]>,
  directoryOpen: boolean,
) {
  for (const surface of surfaces) {
    const face =
      world.authoredFace(placement.station, surface.dataset.consoleFace!) ||
      consoleFace;
    if (!face) continue;
    surface.style.width = `${face.width}px`;
    surface.style.height = `${face.height}px`;
    surface.style.transform = face.transform;
    surface.inert = directoryOpen;
  }
}
