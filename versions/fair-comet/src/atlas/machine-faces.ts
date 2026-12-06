import {
  Box3,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import type { Font } from "three/addons/loaders/FontLoader.js";
import type { StationId } from "./layout";

const fittings = {
  company: {
    name: "Company register",
    wide: [0, 1.66, 1.13, 9.24, 2.17],
    portrait: [0, 1.74, 1.23, 3.84, 2.48],
  },
  testimonials: {
    name: "Participant record",
    wide: [0, 2.69, 2.04, 6.64, 3.12],
    portrait: [0.12, 2.9, 2.04, 4.58, 3.54],
  },
  dispatch: {
    name: "Resource rack",
    wide: [-3.48, 2.53, 1.92, 5.84, 4.12],
    portrait: [-2.64, 2.53, 1.92, 4.08, 4.12],
  },
  scorecard: {
    name: "AI Readiness Scorecard",
    wide: [-4.32, 4.01, 1.16, 7.82, 5.58],
    portrait: [-2.68, 4.01, 1.16, 4.54, 5.58],
  },
};

export function hasMachineFace(id: StationId): id is keyof typeof fittings {
  return Object.hasOwn(fittings, id);
}

export function fitMachineFace(
  station: Group,
  id: keyof typeof fittings,
  portrait: boolean,
  font: Font,
) {
  const fixture = fittings[id];
  const [x, y, z, width, height] = fixture[portrait ? "portrait" : "wide"];
  const body = new Group();
  body.name = fixture.name;
  body.position.set(x, y, z);
  station.add(body);
  const steel = new MeshStandardMaterial({
    color: 0x233d44,
    metalness: 0.32,
    roughness: 0.48,
  });
  const brass = new MeshStandardMaterial({
    color: 0xb48757,
    metalness: 0.35,
    roughness: 0.38,
  });
  const enamel = new MeshBasicMaterial({ color: 0xf3e5ca, toneMapped: false });
  const ink = new MeshBasicMaterial({ color: 0x742c25, toneMapped: false });
  const geometries: RoundedBoxGeometry[] = [];
  function cast(
    name: string,
    wide: number,
    high: number,
    deep: number,
    at: [number, number, number],
    finish: typeof steel | typeof enamel,
  ) {
    const geometry = new RoundedBoxGeometry(wide, high, deep, 2, 0.045);
    const mesh = new Mesh(geometry, finish);
    mesh.name = name;
    mesh.position.set(...at);
    mesh.castShadow = finish !== enamel;
    mesh.receiveShadow = finish !== enamel;
    body.add(mesh);
    geometries.push(geometry);
    return mesh;
  }
  cast(
    "Seated housing",
    width + 0.3,
    height + 0.31,
    0.38,
    [0, 0, -0.23],
    steel,
  );
  cast(
    "Raised brass bezel",
    width + 0.16,
    height + 0.16,
    0.13,
    [0, 0, -0.055],
    brass,
  );
  const reading = cast(
    "Reading face",
    width,
    height,
    0.035,
    [0, 0, 0.02],
    enamel,
  );
  // The tray's rear arms are shared with the machine, rather than supported
  // by furniture standing in the aisle in front of it.
  const overhang = id === "scorecard" ? 1.25 : 0.72;
  const mountX = id === "scorecard" ? width / 2 : 0;
  for (const mountY of [-height * 0.3, height * 0.3])
    cast(
      "Clamped machine way",
      id === "scorecard" ? 1.26 : width - 0.42,
      0.21,
      overhang,
      [mountX, mountY, -overhang / 2 - 0.17],
      steel,
    );
  if (id === "scorecard") {
    cast(
      "Feed tray",
      width + 0.25,
      0.24,
      0.78,
      [0, -height / 2 - 0.16, 0.18],
      steel,
    );
    for (let index = 0; index < 5; index++)
      cast(
        "Brass feed guide",
        0.17,
        0.04,
        0.21,
        [-width * 0.29 + 0.29 * index, -height / 2 - 0.035, 0.36],
        brass,
      );
  }
  const type = new TextGeometry(fixture.name, {
    font,
    size: 0.42,
    depth: 0.018,
    curveSegments: 4,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.003,
    bevelSegments: 1,
  });
  type.center();
  type.computeBoundingBox();
  const label = new Mesh(type, ink);
  label.name = "Cast station title";
  const titleWidth = type.boundingBox!.max.x - type.boundingBox!.min.x;
  label.scale.setScalar(Math.min(1, (width - 0.4) / titleWidth));
  label.position.set(0, 0, 0.064);
  body.add(label);
  station.updateMatrixWorld(true);
  const face = new Box3().setFromObject(reading, true);
  return {
    face,
    label,
    dispose() {
      for (const part of [...geometries, type, steel, brass, enamel, ink])
        part.dispose();
    },
  };
}
