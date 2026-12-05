import { Box3, PerspectiveCamera, Scene, Vector3 } from "three";
import { directoryMotion } from "./directory-motion";
import { openWorldDirectory } from "./world-directory";

export async function roomDirectory(
  room: HTMLElement,
  scene: Scene,
  camera: PerspectiveCamera,
  redraw: () => void,
  signal: AbortSignal,
) {
  const directory = await openWorldDirectory(scene, camera, signal);
  const nav = room.querySelector("[data-world-directory]");
  const controls = Array.from(
    nav?.querySelectorAll<HTMLElement>("[data-world-key]") ?? [],
  );
  const motion = directoryMotion(room, redraw, () => false);
  const object = new Box3();
  const projection = new Box3();
  const corner = new Vector3();
  let visible = false;
  function press(event: Event) {
    if (!(event.target instanceof HTMLButtonElement)) return;
    motion.move(event.target.dataset.worldKey === "directory", event);
  }
  nav?.addEventListener("click", press);
  return {
    draw(width: number, height: number) {
      const rect = room.getBoundingClientRect();
      const expose = Math.min(innerHeight - Math.max(0, rect.top), rect.bottom);
      if (motion.progress && expose <= 180) motion.reset();
      visible = Boolean(
        motion.progress || (rect.top > -124 && rect.top < innerHeight * 0.23),
      );
      directory.draw({ width, height: visible ? height : 0 }, motion.progress, {
        y: motion.progress ? Math.max(0, -rect.top) : 0,
        height: Math.min(innerHeight, height),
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
    dispose() {
      motion.reset();
      nav?.removeEventListener("click", press);
      for (const action of controls) delete action.dataset.worldVisible;
      delete room.dataset.worldMounted;
      directory.dispose();
    },
  };
}
