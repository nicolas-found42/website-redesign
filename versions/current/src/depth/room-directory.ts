import { Box3, PerspectiveCamera, Scene, Vector3 } from "three";
import type { MotionPreference } from "../motion-preference";
import { directoryMotion } from "./directory-motion";
import { cabinetMinimumHeight, sceneViewport } from "./scene-viewport";
import { openWorldDirectory } from "./world-directory";

export async function roomDirectory(
  room: HTMLElement,
  scene: Scene,
  camera: PerspectiveCamera,
  redraw: () => void,
  signal: AbortSignal,
  preference: MotionPreference,
) {
  const directory = await openWorldDirectory(scene, camera, signal);
  const nav = room.querySelector("[data-world-directory]");
  const controls = Array.from(
    nav?.querySelectorAll<HTMLElement>("[data-world-key]") ?? [],
  );
  const motion = directoryMotion(
    room,
    redraw,
    () => preference.matches || document.hidden,
  );
  const object = new Box3();
  const projection = new Box3();
  const corner = new Vector3();
  let visible = false;
  function press(event: Event) {
    if (!(event.target instanceof HTMLButtonElement)) return;
    motion.move(event.target.dataset.worldKey === "directory", event);
  }
  function reset() {
    motion.reset();
    for (const action of controls) delete action.dataset.worldVisible;
    delete room.dataset.worldMounted;
  }
  nav?.addEventListener("click", press);
  return {
    draw(width: number, height: number) {
      const rect = room.getBoundingClientRect();
      const viewport = sceneViewport()?.getBoundingClientRect();
      const viewportTop = viewport?.top ?? 0;
      const viewportHeight = viewport?.height ?? innerHeight;
      const top = rect.top - viewportTop;
      const expose =
        Math.min(viewportHeight, rect.bottom - viewportTop) - Math.max(0, top);
      if (motion.progress && expose <= cabinetMinimumHeight) motion.reset();
      visible =
        viewportHeight > cabinetMinimumHeight &&
        Boolean(motion.progress || (top > -124 && top < viewportHeight * 0.23));
      directory.draw({ width, height: visible ? height : 0 }, motion.progress, {
        y: motion.progress ? Math.max(0, -top) : 0,
        height: motion.progress ? expose : Math.min(viewportHeight, height),
      });
    },
    present(width: number, height: number) {
      room.dataset.worldMounted = "";
      for (const action of controls) {
        const key = visible && directory.locate(action.dataset.worldKey!);
        if (!key) {
          delete action.dataset.worldVisible;
          continue;
        }
        const surface = key.children.find(
          (part) => part.userData.hitSurface === true,
        );
        object.setFromObject(surface ?? key);
        projection.makeEmpty();
        for (const x of [object.min.x, object.max.x])
          for (const y of [object.min.y, object.max.y])
            for (const z of [object.min.z, object.max.z])
              projection.expandByPoint(corner.set(x, y, z).project(camera));
        const left = ((projection.min.x + 1) * width) / 2;
        const top = ((1 - projection.max.y) * height) / 2;
        action.style.setProperty("--world-key-left", `${left}px`);
        action.style.setProperty("--world-key-top", `${top}px`);
        action.style.setProperty(
          "--world-key-width",
          `${Math.max(44, ((projection.max.x - projection.min.x) * width) / 2)}px`,
        );
        action.style.setProperty(
          "--world-key-height",
          `${Math.max(44, ((projection.max.y - projection.min.y) * height) / 2)}px`,
        );
        action.dataset.worldVisible = "";
      }
      motion.presented(motion.progress);
    },
    reset,
    dispose() {
      reset();
      nav?.removeEventListener("click", press);
      directory.dispose();
    },
  };
}
