import {
  AgXToneMapping,
  AmbientLight,
  BoxGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Shape,
  Vector2,
  BufferGeometry,
  type WebGLRenderer,
} from "three";

const housings = new WeakMap<HTMLElement, ReturnType<typeof createHousing>>();
const tangent = Math.tan((Math.PI * 16) / 180);

function createHousing(
  entrance: HTMLElement,
  joint: HTMLElement,
  end: HTMLElement,
) {
  const scene = new Scene();
  scene.name = "Shared Foundry casing";
  scene.background = new Color(0x253842);
  const camera = new PerspectiveCamera(32);
  const key = new DirectionalLight(0xffe1b7, 2.4);
  key.position.set(-290, 340, 520);
  const rim = new DirectionalLight(0xb7d7ea, 0.95);
  rim.position.set(280, -355, 140);
  const shell = new Group();
  scene.add(new AmbientLight(0xffede2, 1.15), key, rim, shell);
  const finish = {
    enamel: new MeshStandardMaterial({
      color: 0x253842,
      metalness: 0.26,
      roughness: 0.66,
    }),
    casting: new MeshStandardMaterial({
      color: 0x273d44,
      metalness: 0.44,
      roughness: 0.52,
    }),
    oxide: new MeshStandardMaterial({
      color: 0x413527,
      metalness: 0.47,
      roughness: 0.58,
    }),
    brass: new MeshStandardMaterial({
      color: 0xa58353,
      metalness: 0.51,
      roughness: 0.46,
    }),
    channel: new MeshStandardMaterial({
      color: 0x0d2029,
      metalness: 0.15,
      roughness: 0.7,
    }),
    signal: new MeshStandardMaterial({
      color: 0xa54436,
      metalness: 0.23,
      roughness: 0.37,
    }),
    lamp: new MeshStandardMaterial({
      color: 0xffbc77,
      emissive: 0xfeb76d,
      emissiveIntensity: 0.87,
    }),
  };
  let size = { width: 0, top: 0, joint: 0, bottom: 0 };
  let carrier: Group;
  let holders = 0;

  function releaseGeometry() {
    shell.traverse((node) => {
      if (node instanceof Mesh) {
        const geometry: unknown = node.geometry;
        if (geometry instanceof BufferGeometry) geometry.dispose();
      }
    });
    shell.clear();
  }

  function assemble(bounds: typeof size) {
    releaseGeometry();
    size = bounds;
    const { width, top, joint, bottom } = bounds;
    const x = width / 2;
    const center = (top + bottom) / 2;
    const upright = Math.min(60, Math.max(15, width * 0.043));
    const track = Math.min(84, Math.max(36, width * 0.0615));
    const throat = Math.min(width * 0.42, track * 3);
    const outlet = Math.min(151, Math.max(97, width * 0.106));
    const inlet = Math.min(123, Math.max(72, width * 0.09));
    type Finish = keyof typeof finish;

    function solid(
      shape: BufferGeometry,
      material: Finish,
      x: number,
      y: number,
      z: number,
      group = shell,
    ) {
      const mesh = new Mesh(shape, finish[material]);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    }

    function box(
      dims: [number, number, number],
      pos: [number, number, number],
      material: Finish,
      group = shell,
    ) {
      return solid(new BoxGeometry(...dims), material, ...pos, group);
    }

    function panel(
      points: Array<[number, number]>,
      depth: number,
      z: number,
      material: Finish,
      bevel: number,
    ) {
      const outline = new Shape(points.map(([x, y]) => new Vector2(x, y)));
      const shape = new ExtrudeGeometry(outline, {
        depth,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 2,
      });
      solid(shape, material, x, joint, z);
    }

    function bolt(x: number, y: number, z: number, radius: number) {
      const stud = solid(
        new CylinderGeometry(radius, radius, 8, 10),
        "oxide",
        x,
        y,
        z,
      );
      stud.rotation.x = Math.PI / 2;
    }

    box([width + 460, top - bottom, 40], [x, center, -160], "enamel");
    for (const side of [-1, 1]) {
      const at = side < 0 ? upright : width - upright;
      box(
        [width < 500 ? 26 : 42, top - bottom, 37],
        [at, center, -67],
        "casting",
      );
      box([width < 500 ? 7 : 11, top - bottom, 13], [at, center, -44], "brass");
      box([4, top - bottom, 6], [at + side * 10, center, -53], "channel");
      for (const y of [-104, -33, 39, 110]) bolt(at, joint + y, -32, 3.6);
    }

    panel(
      [
        [-throat, inlet],
        [throat, inlet],
        [track + 20, 25],
        [track + 20, -outlet],
        [-track - 20, -outlet],
        [-track - 20, 25],
      ],
      25,
      -122,
      "casting",
      6,
    );
    panel(
      [
        [-throat + 19, inlet - 12],
        [throat - 19, inlet - 12],
        [track, 22],
        [track, 7 - outlet],
        [-track, 7 - outlet],
        [-track, 22],
      ],
      8,
      -91,
      "channel",
      4,
    );
    for (const side of [-1, 1]) {
      const at = x + side * track;
      box([7, outlet + 33, 18], [at, joint + (33 - outlet) / 2, -74], "brass");
      box(
        [3, outlet + 26, 6],
        [at + side * 5, joint + (28 - outlet) / 2, -63],
        "lamp",
      );
      for (const y of [-12, -45, -83]) bolt(at, joint + y, -62, 3);
    }
    for (let y = 11; y < outlet; y += 31) {
      box([track * 2, 7, 12], [x, joint - y, -80], "oxide");
    }

    carrier = new Group();
    shell.add(carrier);
    box([Math.min(94, width * 0.19), 27, 17], [0, 0, -59], "signal", carrier);
    const marker = box(
      [Math.min(58, width * 0.12), 2, 1],
      [0, 0, -49],
      "brass",
      carrier,
    );
    marker.rotation.z = 0.23;
    carrier.position.x = x;
  }

  function paint(
    renderer: WebGLRenderer,
    section: HTMLElement,
    offset: number,
    width: number,
    height: number,
  ) {
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = innerHeight;
    const sectionRect = section.getBoundingClientRect();
    const bounds = (room: HTMLElement) =>
      room === section ? sectionRect : room.getBoundingClientRect();
    const jointTop = bounds(joint).top;
    const next = {
      width: viewportWidth,
      top: -(bounds(entrance).top + scrollY) + 280,
      joint: -(jointTop + scrollY),
      bottom: -(bounds(end).bottom + scrollY) - 280,
    };
    if (
      next.width !== size.width ||
      next.top > size.top ||
      Math.abs(next.joint - size.joint) > 0.75 ||
      next.bottom < size.bottom
    ) {
      // A changing worksheet borrows space inside the same wall casting.
      assemble({
        ...next,
        top: next.top + viewportHeight,
        bottom: next.bottom - viewportHeight,
      });
    }

    const distance = viewportHeight / (2 * tangent);
    camera.position.set(
      viewportWidth / 2,
      -scrollY - viewportHeight / 2,
      distance,
    );
    camera.near = distance * 0.55;
    camera.far = distance + 1700;
    // Each buffer renders its own slice of the same document-space camera.
    camera.setViewOffset(
      viewportWidth,
      viewportHeight,
      sectionRect.left,
      sectionRect.top + offset,
      width,
      height,
    );

    const t = Math.max(
      0,
      Math.min(1, (viewportHeight * 0.85 - jointTop) / (viewportHeight * 0.66)),
    );
    carrier.position.y = size.joint + 34 - 135 * t * t * (3 - 2 * t);
    const exposure = renderer.toneMappingExposure;
    const tone = renderer.toneMapping;
    const shadows = renderer.shadowMap.enabled;
    renderer.toneMapping = AgXToneMapping;
    renderer.toneMappingExposure = 1.13;
    renderer.shadowMap.enabled = false;
    try {
      renderer.clear();
      renderer.render(scene, camera);
      renderer.clearDepth();
    } finally {
      renderer.toneMappingExposure = exposure;
      renderer.toneMapping = tone;
      renderer.shadowMap.enabled = shadows;
    }
  }

  return {
    retain() {
      holders++;
      return {
        paint,
        movingIn(top: number, height: number) {
          const y = joint.getBoundingClientRect().top;
          return (
            y > -150 &&
            y < innerHeight + 150 &&
            y + 150 >= top &&
            y - 150 <= top + height
          );
        },
        release() {
          if (--holders) return;
          releaseGeometry();
          for (const material of Object.values(finish)) material.dispose();
          housings.delete(entrance);
        },
      };
    },
  };
}

export function joinSharedHousing(room: HTMLElement) {
  // Adjacent rooms have no layout coordinates when the viewport presents one.
  if (room.closest("[data-scene-room]")) return;
  const main = room.closest("main");
  if (!main) return;
  const company = main.querySelector<HTMLElement>(":scope > #companies");
  const audience = main.querySelector<HTMLElement>(
    ":scope > #audiences[data-reading-hall]",
  );
  const scorecard = main.querySelector<HTMLElement>(
    ":scope > #scorecard[data-reading-hall]",
  );
  const registration = main.querySelector<HTMLElement>(
    ":scope > .page-opening > .opening-ledger[data-reading-hall]",
  );
  const dispatch = main.querySelector<HTMLElement>(
    ':scope > [data-reading-machine="dispatch"]',
  );
  const rooms =
    company && audience && company.nextElementSibling === audience
      ? [company, audience, audience]
      : registration &&
          scorecard &&
          dispatch &&
          registration.parentElement?.nextElementSibling === scorecard &&
          scorecard.nextElementSibling === dispatch
        ? [registration, scorecard, dispatch]
        : undefined;
  if (!rooms?.includes(room)) return;
  const [entrance, joint, end] = rooms;
  let housing = housings.get(entrance);
  if (!housing) {
    housing = createHousing(entrance, joint, end);
    housings.set(entrance, housing);
  }
  return housing.retain();
}
