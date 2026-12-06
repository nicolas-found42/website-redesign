import { Group, Mesh, MeshBasicMaterial, type PerspectiveCamera } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type StepBounds = Pick<DOMRect, "left" | "top" | "width" | "height">;
export interface SelectorBounds {
  panel?: StepBounds;
  controls: StepBounds[];
}

export function stepKeys(camera: PerspectiveCamera) {
  const shapes = new RoundedBoxGeometry(1, 1, 1, 2, 0.085);
  const steel = new MeshBasicMaterial({ color: 0x23343b, toneMapped: false });
  const brass = new MeshBasicMaterial({ color: 0xb19168, toneMapped: false });
  const basalt = new MeshBasicMaterial({ color: 0x3d3a35, toneMapped: false });
  const enamel = new MeshBasicMaterial({ color: 0x8e2f28, toneMapped: false });
  const ivory = new MeshBasicMaterial({ color: 0xf3e4c9, toneMapped: false });
  function assembly(finish: MeshBasicMaterial) {
    const key = new Group();
    key.name = "Room navigation key";
    const base = new Mesh(shapes, steel);
    const rim = new Mesh(shapes, brass);
    const face = new Mesh(shapes, finish);
    key.add(base, rim, face);
    camera.add(key);
    return { key, base, rim, face };
  }
  const keys = [basalt, enamel].map(assembly);
  const selector = assembly(steel);
  const selectorKeys = Array.from({ length: 8 }, () => assembly(ivory));

  return {
    place(
      bounds: readonly (StepBounds | undefined)[],
      width: number,
      height: number,
      dock?: SelectorBounds,
    ) {
      function place(
        layout: ReturnType<typeof assembly>,
        rect: StepBounds | undefined,
        depth: number,
      ) {
        const { key, base, rim, face } = layout;
        key.visible = Boolean(rect);
        if (!rect) return;
        const unit =
          depth / ((camera.projectionMatrix.elements[5] * height) / 2);
        key.position.set(
          (rect.left + (rect.width - width) / 2) * unit,
          (height / 2 - rect.top - rect.height / 2) * unit,
          -depth,
        );
        const w = rect.width * unit;
        const h = rect.height * unit;
        base.position.set(0, -4 * unit, -0.035);
        base.scale.set(w + 8 * unit, h + 4 * unit, 0.08);
        rim.position.z = -0.024;
        rim.scale.set(w + 3 * unit, h + 2 * unit, 0.065);
        face.scale.set(w, h, 0.035);
      }
      keys.forEach((key, index) => place(key, bounds[index], 2.7));
      place(selector, dock?.panel, 2.87);
      selectorKeys.forEach((key, index) =>
        place(key, dock?.controls[index], 2.71),
      );
    },
    dispose() {
      [...keys, selector, ...selectorKeys].forEach(({ key }) =>
        key.removeFromParent(),
      );
      for (const entry of [shapes, steel, brass, basalt, enamel, ivory])
        entry.dispose();
    },
  };
}
