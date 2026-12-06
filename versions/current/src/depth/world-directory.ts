import {
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Scene,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { loadLettering } from "./solid-lettering";

const routes = [
  ["directory-resources", "Free resources"],
  ["directory-services", "Services"],
  ["directory-private-equity", "Private equity"],
  ["directory-portfolio-companies", "Portfolio companies"],
  ["directory-b2b-saas", "Software companies"],
  ["directory-about", "About"],
  ["directory-blog", "Blog"],
  ["directory-contact", "Talk to us"],
  ["directory-versions", "All versions"],
  ["directory-home", "Found42 home"],
] as const;

const keyWidth = 154;
const keyHeight = 53;
const pitch = 60;
const directoryDistance = 5.5;

export async function openWorldDirectory(
  scene: Scene,
  camera: PerspectiveCamera,
  signal: AbortSignal,
  fontUrl?: string,
) {
  signal.throwIfAborted();
  const font = await (fontUrl
    ? new FontLoader().loadAsync(fontUrl)
    : loadLettering());
  signal.throwIfAborted();

  const root = new Group();
  root.name = "Found42 directory fixture";
  root.visible = false;
  scene.add(root);
  const closed = new Group();
  const expanded = new Group();
  root.add(closed, expanded);

  const steel = new MeshStandardMaterial({
    color: 0x253b47,
    metalness: 0.31,
    roughness: 0.47,
    emissive: 0x192b39,
    emissiveIntensity: 0.32,
  });
  const iron = new MeshStandardMaterial({
    color: 0x17232a,
    roughness: 0.64,
    emissive: 0x122029,
    emissiveIntensity: 0.22,
  });
  const bronze = new MeshStandardMaterial({
    color: 0xb28457,
    metalness: 0.38,
    roughness: 0.45,
    emissive: 0x866546,
    emissiveIntensity: 0.12,
  });
  const ivory = new MeshStandardMaterial({
    color: 0xeed8ad,
    roughness: 0.52,
    emissive: 0xd1a976,
    emissiveIntensity: 0.24,
  });
  const red = new MeshBasicMaterial({
    color: 0x812e29,
    toneMapped: false,
  });
  const ink = new MeshStandardMaterial({ color: 0x251a1b, roughness: 0.75 });
  // Enamel latches use a light ink that stays legible under scene lighting.
  const lettering = new MeshBasicMaterial({
    color: 0xffebca,
    toneMapped: false,
  });

  const shapes = new Set<BufferGeometry>();
  const keys = new Map<string, Object3D>();
  const pinShape = new CylinderGeometry(3.4, 3.4, 3.6, 10);
  shapes.add(pinShape);

  function casting(
    parent: Group,
    name: string,
    size: [number, number, number],
    radius: number,
    finish: Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    const geometry = new RoundedBoxGeometry(...size, 2, radius);
    shapes.add(geometry);
    const mesh = new Mesh(geometry, finish);
    mesh.name = name;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function rivet(parent: Group, x: number, y: number, z: number) {
    const bolt = new Mesh(pinShape, bronze);
    bolt.rotateX(Math.PI / 2);
    bolt.position.set(x, y, z);
    parent.add(bolt);
  }

  function latch(
    parent: Group,
    id: string,
    words: string,
    finish: Material = ivory,
    textFinish: Material = ink,
  ) {
    const hinge = new Group();
    hinge.name = words;
    hinge.userData.actionId = id;
    const face = casting(
      hinge,
      "Raised latch face",
      [keyWidth, keyHeight, 14],
      5,
      finish,
    );
    face.userData.hitSurface = true;
    const move = new TextGeometry(words, {
      font,
      size: 16,
      depth: 2.2,
      bevelEnabled: true,
      bevelSize: 0.22,
      bevelThickness: 0.22,
      bevelSegments: 1,
      curveSegments: 4,
    });
    shapes.add(move);
    move.center();
    move.computeBoundingBox();
    const size = move.boundingBox!.getSize(new Vector3());
    const label = new Mesh(move, textFinish);
    label.scale.setScalar(Math.min(1, (keyWidth - 23) / size.x));
    label.position.set(0, 0, 8.35);
    hinge.add(label);
    parent.add(hinge);
    keys.set(id, hinge);
    return hinge;
  }

  const openKey = latch(closed, "directory", "Directory", red, lettering);
  openKey.position.z = 14;
  casting(closed, "Cast mounting foot", [169, 75, 31], 8, steel, -2, -1, -2);
  casting(closed, "Lower brass tread", [159, 6, 18], 2, bronze, -2, -32, 8);
  for (const side of [-1, 1]) {
    casting(
      closed,
      "Corner rail",
      [6, 59, 14],
      2.5,
      bronze,
      side * 79 - 2,
      0,
      8,
    );
    rivet(closed, side * 75 - 2, -26, 14);
  }

  function buildCabinet() {
    const casing = new Group();
    expanded.add(casing);
    const back = casting(
      casing,
      "Recessed directory body",
      [349, 373, 30],
      11,
      steel,
      0,
      0,
      -22,
    );
    const cavity = casting(
      casing,
      "Directory well",
      [322, 346, 7],
      6,
      iron,
      0,
      0,
      -5,
    );
    const spine = casting(
      casing,
      "Cast center hinge",
      [8, 302, 23],
      3,
      bronze,
      0,
      -17,
      -5,
    );
    const sides = [-1, 1].map((side) => {
      const strut = casting(
        casing,
        "Machined drawer rail",
        [7, 323, 21],
        2.7,
        bronze,
        0,
        -7,
        -2,
      );
      const fasteners = new Group();
      casing.add(fasteners);
      for (const y of [-169, 161]) rivet(fasteners, 0, y, 1);
      return { side, strut, fasteners };
    });
    const gate = new Group();
    expanded.add(gate);
    casting(gate, "Hinged directory cover", [14, 366, 28], 5, steel, 4, 0, -7);
    casting(gate, "Brass cover edge", [5, 342, 24], 1.9, bronze, 10, 0, -3);
    const closeKey = latch(
      expanded,
      "directory-close",
      "Close directory",
      steel,
      lettering,
    );
    const envelope = new Group();
    expanded.add(envelope);
    casting(
      envelope,
      "Design preview notice in cast frame",
      [137, 42, 11],
      3,
      bronze,
    );
    casting(envelope, "Recessed notice stock", [133, 39, 4], 2, ivory, 0, 0, 6);
    [
      "Design preview:",
      "nothing you type here is sent,",
      "and requested resources",
      "are not delivered yet.",
    ].forEach((words, line) => {
      const cut = new TextGeometry(words, {
        font,
        size: line === 0 ? 11 : 8.4,
        depth: 0.55,
        curveSegments: 3,
      });
      shapes.add(cut);
      const text = new Mesh(cut, ink);
      text.position.set(-61, 10 - 9 * line, 8.2);
      envelope.add(text);
    });
    const drawers = routes.map(([id, title], index) => {
      const drawer = new Group();
      expanded.add(drawer);
      const key = latch(
        drawer,
        id,
        title,
        id === "directory-contact" ? red : ivory,
        id === "directory-contact" ? lettering : ink,
      );
      casting(
        drawer,
        "Latch receiver",
        [keyWidth + 5, keyHeight + 4, 15],
        5,
        steel,
        0,
        -1,
        -8,
      );
      return { drawer, key, column: index % 2, row: Math.floor(index / 2) };
    });
    const plaque = casting(
      casing,
      "Bottom brass threshold",
      [321, 7, 19],
      2,
      bronze,
      0,
      -172,
      0,
    );
    return {
      back,
      cavity,
      spine,
      sides,
      gate,
      closeKey,
      drawers,
      envelope,
      plaque,
    };
  }

  let cabinet: ReturnType<typeof buildCabinet> | undefined;
  const position = new Vector3();
  const facing = new Quaternion();
  const tilt = new Quaternion();
  const local = new Vector3();
  const attitude = new Euler();

  let resting = 0;
  return {
    locate(id: string) {
      if (!root.visible) return;
      if (
        (id === "directory" && resting === 0) ||
        (id !== "directory" && resting === 1)
      )
        return keys.get(id);
    },
    draw(
      { width, height }: { width: number; height: number },
      openness: number,
      window = { y: 0, height },
    ) {
      if (width <= 0 || height <= 0) {
        root.visible = false;
        return;
      }
      const progress = Math.max(0, Math.min(1, openness));
      resting = progress;
      const travel = progress * progress * (3 - 2 * progress);
      const compact = width < 560;
      const cabinetWidth = Math.min(349, width - 26);
      const columnPitch = (cabinetWidth - 29) * 0.5;
      const columnScale = (columnPitch - 12) / keyWidth;
      const compactHeight = Math.min(1, (window.height - 18) / 382);
      const openX = compact ? width / 2 : width - Math.max(215, width * 0.215);
      const closedX = width - (compact ? 88 : 132);
      const openY = window.y + window.height / 2;
      const closedY =
        window.y + Math.min(87, Math.max(56, window.height * 0.12));
      const x = closedX + (openX - closedX) * travel;
      const y = closedY + (openY - closedY) * travel;
      const distance = Math.min(
        Math.max(directoryDistance, camera.near * 1.15),
        camera.far * 0.75,
      );
      const units =
        (2 * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) * distance) /
        height;

      camera.getWorldPosition(position);
      camera.getWorldQuaternion(facing);
      local.set((x - width / 2) * units, (height / 2 - y) * units, -distance);
      root.position.copy(local.applyQuaternion(facing).add(position));
      attitude.set(-0.09 + travel * 0.034, compact ? -0.115 : -0.22, -0.012);
      tilt.setFromEuler(attitude);
      root.quaternion.copy(facing).multiply(tilt);
      root.scale.setScalar(units);
      root.visible = true;

      closed.scale.setScalar(compact ? 0.81 : 0.88);
      closed.visible = progress === 0;
      openKey.visible = progress === 0;
      expanded.visible = progress > 0;
      expanded.scale.set(
        0.54 + 0.46 * travel,
        compactHeight * (0.7 + 0.3 * travel),
        1,
      );
      if (progress > 0) {
        const {
          back,
          cavity,
          spine,
          sides,
          gate,
          closeKey,
          drawers,
          envelope,
          plaque,
        } = (cabinet ??= buildCabinet());
        back.scale.x = cabinetWidth / 349;
        cavity.scale.x = (cabinetWidth - 24) / 322;
        plaque.scale.x = (cabinetWidth - 28) / 321;
        spine.position.y = -19;
        for (const { side, strut, fasteners } of sides) {
          strut.position.x = side * (cabinetWidth / 2 - 12);
          fasteners.position.x = side * (cabinetWidth / 2 - 12);
        }
        gate.position.x = cabinetWidth / 2 - 10;
        gate.rotation.y = -1.12 * (1 - travel) - 0.19 * travel;

        closeKey.scale.x = Math.min(0.88, columnScale);
        closeKey.position.set(columnPitch / 2, 150, 3);
        envelope.position.set(-columnPitch / 2, 150, 2);
        envelope.scale.x = Math.min(1, (columnPitch - 12) / 137);
        closeKey.visible = progress > 0.3;
        for (const { drawer, key, column, row } of drawers) {
          const side = column === 0 ? -1 : 1;
          const seated = Math.max(0, Math.min(1, travel * 1.32 - row * 0.079));
          drawer.scale.x = columnScale;
          drawer.position.set(
            side * (columnPitch / 2 - (1 - seated) * 21),
            86 - row * pitch + (column ? -4 : 2),
            (1 - seated) * -23 + (column ? -1 : 4) + row * 1.1,
          );
          drawer.rotation.y = side * 0.15 * (1 - seated);
          key.visible = seated > 0.24;
        }
      }
      root.updateMatrixWorld(true);
    },
    dispose() {
      root.removeFromParent();
      for (const geometry of shapes) geometry.dispose();
      for (const material of [steel, iron, bronze, ivory, red, ink, lettering])
        material.dispose();
    },
  };
}
