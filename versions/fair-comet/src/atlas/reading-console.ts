import {
  BoxGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type PerspectiveCamera,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { floorY, type StationId } from "./layout";

const upright = new Vector3(0, 1, 0);
const hinge = new Vector3(1, 0, 0);
const fixtures: Partial<
  Record<
    StationId,
    {
      width: number;
      center: number;
      reserve: number;
      maxDepth: number;
      tilt: number;
    }
  >
> = {
  registration: {
    width: 0.47,
    center: 0.32,
    reserve: 0.31,
    maxDepth: 8.8,
    tilt: -0.19,
  },
  archive: {
    width: 0.57,
    center: 0.38,
    reserve: 0.23,
    maxDepth: 10.7,
    tilt: -0.21,
  },
};
const standardFixture = {
  width: 0.61,
  center: 0.38,
  reserve: 0.2,
  maxDepth: 8.9,
  tilt: -0.08,
};

/** Map pixels on an in-world rectangle through the same camera as the canvas. */
export function projectFace(
  camera: PerspectiveCamera,
  matrixWorld: Matrix4,
  viewportWidth: number,
  viewportHeight: number,
  faceWidth: number,
  faceHeight: number,
  width: number,
  height: number,
) {
  const pixelFromClip = new Matrix4().set(
    viewportWidth / 2,
    0,
    0,
    viewportWidth / 2,
    0,
    -viewportHeight / 2,
    0,
    viewportHeight / 2,
    0,
    0,
    1,
    0,
    0,
    0,
    0,
    1,
  );
  const faceFromPixel = new Matrix4().set(
    faceWidth / width,
    0,
    0,
    -faceWidth / 2,
    0,
    -faceHeight / height,
    0,
    faceHeight / 2,
    0,
    0,
    1,
    0.002,
    0,
    0,
    0,
    1,
  );
  const projection = pixelFromClip
    .multiply(camera.projectionMatrix)
    .multiply(camera.matrixWorldInverse)
    .multiply(matrixWorld)
    .multiply(faceFromPixel);
  const values = projection.elements.map((value) => Number(value.toFixed(10)));
  return { width, height, transform: `matrix3d(${values.join(",")})` };
}

export function readingConsoles() {
  const box = new BoxGeometry();
  const casting = new RoundedBoxGeometry(1, 1, 1, 2, 0.045);
  const steel = new MeshStandardMaterial({
    color: 0x233d49,
    metalness: 0.36,
    roughness: 0.44,
    emissive: 0x16242c,
    emissiveIntensity: 0.45,
  });
  const brass = new MeshStandardMaterial({
    color: 0xb48757,
    metalness: 0.35,
    roughness: 0.38,
  });
  const enamel = new MeshStandardMaterial({ color: 0x952f26, roughness: 0.4 });
  const glass = new MeshBasicMaterial({ color: 0xe4d2b0, toneMapped: false });

  function piece(
    name: string,
    material: typeof steel | typeof glass,
    bevel = true,
  ) {
    const part = new Mesh(bevel ? casting : box, material);
    part.name = name;
    part.castShadow = material !== glass;
    part.receiveShadow = material !== glass;
    return part;
  }

  function create(station: StationId) {
    const design = fixtures[station] ?? standardFixture;
    const group = new Group();
    group.name = "Grounded reading console";
    const panel = new Group();
    const body = piece("Deep steel housing", steel);
    const display = piece("Inset display", glass, false);
    const top = piece("Upper display collar", brass);
    const bottom = piece("Lower display collar", brass);
    const left = piece("Left display collar", brass);
    const right = piece("Right display collar", brass);
    const latch = piece("Enamel latch", enamel);
    const ledge = piece("Console ledge", steel);
    panel.add(body, display, top, bottom, left, right, ledge, latch);
    group.add(panel);
    const lectern = station === "archive" || station === "registration";
    const legs = (lectern ? [0] : [-1, 1]).map((side) => {
      const post = piece("Console upright", steel);
      const shoe = piece("Console floor shoe", steel);
      group.add(post, shoe);
      return { side, post, shoe };
    });
    // Project the native face through exactly the matrices used by WebGL.
    // In the local face frame, DOM pixels run right/down from the top left.
    const offset = new Vector3();
    const corner = new Vector3();
    const turn = new Quaternion();
    const yaw = new Quaternion();
    const rake = new Quaternion();

    return {
      group,
      layout(
        camera: PerspectiveCamera,
        viewportWidth: number,
        viewportHeight: number,
        clearance: number,
      ) {
        const compact = viewportWidth < 840;
        const width = Math.round(
          Math.min(1020, viewportWidth * (compact ? 0.86 : design.width)),
        );
        const topInset = Math.min(
          150,
          viewportHeight * (compact ? 0.17 : 0.13),
        );
        const height = Math.max(
          100,
          Math.round(
            viewportHeight -
              topInset -
              Math.max(
                clearance + 54,
                viewportHeight * (compact ? 0.2 : design.reserve),
              ),
          ),
        );
        const centerX = viewportWidth * (compact ? 0.5 : design.center);
        const centerY = topInset + height / 2;
        const focal =
          (viewportHeight / 2) * camera.projectionMatrix.elements[5];
        turn.setFromAxisAngle(upright, compact ? 0.075 : 0.17);
        rake.setFromAxisAngle(
          hinge,
          compact ? design.tilt * 0.35 : design.tilt,
        );
        panel.quaternion.copy(camera.quaternion).multiply(turn).multiply(rake);
        offset
          .set(
            (centerX - viewportWidth / 2) / focal,
            (viewportHeight / 2 - centerY) / focal,
            -1,
          )
          .applyQuaternion(camera.quaternion);
        const lowestCorner = Math.min(
          corner
            .set(-width / 2 / focal, -height / 2 / focal, 0)
            .applyQuaternion(panel.quaternion).y,
          corner
            .set(width / 2 / focal, -height / 2 / focal, 0)
            .applyQuaternion(panel.quaternion).y,
        );
        const drop = Math.max(0.001, -(offset.y + lowestCorner));
        const footAt = viewportHeight - clearance - 22;
        const footRay = new Vector3(
          (centerX - viewportWidth / 2) / focal,
          (viewportHeight / 2 - footAt) / focal,
          -1,
        ).applyQuaternion(camera.quaternion);
        const eyeHeight = camera.position.y - floorY;
        const floorDistance = eyeHeight / Math.max(0.01, -footRay.y);
        const distance = Math.max(
          0.8,
          Math.min(floorDistance, (eyeHeight - 0.34) / drop, design.maxDepth),
        );
        const unit = distance / focal;
        const wide = width * unit;
        const high = height * unit;
        const rim = 0.08;
        panel.position.copy(camera.position).addScaledVector(offset, distance);

        body.scale.set(wide + 0.26, high + 0.29, 0.43);
        body.position.z = -0.25;
        display.scale.set(wide, high, 0.022);
        display.position.z = -0.011;
        top.scale.set(wide + rim * 2, rim, 0.14);
        bottom.scale.copy(top.scale);
        top.position.set(0, (high + rim) / 2, -0.023);
        bottom.position.set(0, -(high + rim) / 2, -0.023);
        left.scale.set(rim, high, 0.14);
        right.scale.copy(left.scale);
        left.position.set(-(wide + rim) / 2, 0, -0.023);
        right.position.set((wide + rim) / 2, 0, -0.023);
        ledge.scale.set(wide + 0.3, 0.14, 0.53);
        ledge.position.set(0, -high / 2 - 0.1, -0.085);
        latch.scale.set(0.29, 0.095, 0.18);
        latch.position.set(wide * 0.37, ledge.position.y, 0.2);
        panel.updateWorldMatrix(true, false);

        // Keep the floor shoes horizontal even when the reading face tilts.
        yaw.setFromAxisAngle(
          upright,
          Math.atan2(
            offset.set(0, 0, 1).applyQuaternion(panel.quaternion).x,
            offset.z,
          ),
        );
        for (const { side, post, shoe } of legs) {
          panel.localToWorld(corner.set(side * wide * 0.33, -high / 2, -0.24));
          const rise = Math.max(0.15, corner.y - floorY);
          post.scale.set(lectern ? 0.74 : 0.2, rise, lectern ? 0.62 : 0.26);
          post.position.set(corner.x, floorY + rise / 2, corner.z);
          post.quaternion.copy(yaw);
          shoe.scale.set(lectern ? 1.12 : 0.43, 0.1, lectern ? 1.15 : 0.67);
          shoe.position.set(corner.x, floorY + 0.05, corner.z);
          shoe.quaternion.copy(yaw);
        }
        return projectFace(
          camera,
          panel.matrixWorld,
          viewportWidth,
          viewportHeight,
          wide,
          high,
          width,
          height,
        );
      },
    };
  }

  return {
    create,
    dispose() {
      for (const entry of [box, casting, steel, brass, glass, enamel])
        entry.dispose();
    },
  };
}
