import {
  AgXToneMapping,
  Box3,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Matrix4,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { openWorldDirectory } from "../depth/world-directory";
import { stationSpecs, type StationId } from "./layout";
import type { Pose } from "./pose";
import { projectFace, readingConsoles } from "./reading-console";
import { openStation, type Station } from "./station";
import { stepKeys, type SelectorBounds, type StepBounds } from "./step-keys";
import { mountWorkshop } from "./workshop";

type KeyBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const plainBackground = new Color(0x2d2429);
const bakedBackground = new Color(0x26323a);
function softboxEnvironment(renderer: WebGLRenderer) {
  const stage = new Scene();
  stage.background = new Color(0.025, 0.049, 0.077);
  const boxes = [
    { width: 4.6, height: 2.45, at: [-4, 5.45, 4], color: [5.1, 3, 1.45] },
    { width: 1.7, height: 4.8, at: [4, 4, -3], color: [0.45, 1.7, 4] },
    { width: 0.75, height: 3.1, at: [2, 0, 8], color: [2.3, 1.42, 0.75] },
  ] as const;
  const panes = boxes.map((box) => {
    const pane = new Mesh(
      new PlaneGeometry(box.width, box.height),
      new MeshBasicMaterial({
        color: new Color(box.color[0], box.color[1], box.color[2]),
      }),
    );
    pane.position.set(box.at[0], box.at[1], box.at[2]);
    pane.lookAt(0, 0, 0);
    stage.add(pane);
    return pane;
  });
  const pmrem = new PMREMGenerator(renderer);
  try {
    return pmrem.fromScene(stage, 0, 0.1, 21, { size: 128 });
  } finally {
    pmrem.dispose();
    for (const pane of panes) {
      pane.geometry.dispose();
      pane.material.dispose();
    }
  }
}

interface FrameState {
  pose: Pose;
  /** 0 at rest, 1 mid-flight: lifts the fog so the other rooms show. */
  haze: number;
  /** How far open the site directory is, 0 to 1. */
  directory: number;
  steps?: readonly (StepBounds | undefined)[];
  selector?: SelectorBounds;
}

export async function createWorld(
  container: HTMLElement,
  portrait: boolean,
  signal: AbortSignal,
) {
  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
  });
  const graphics = renderer.getContext();
  const debug = graphics.getExtension("WEBGL_debug_renderer_info");
  const adapter: unknown = debug
    ? graphics.getParameter(debug.UNMASKED_RENDERER_WEBGL)
    : undefined;
  const software =
    typeof adapter === "string" &&
    /swiftshader|llvmpipe|softpipe/i.test(adapter);
  const budget = software
    ? portrait
      ? 440_000
      : 620_000
    : portrait
      ? 750_000
      : 2_000_000;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "atlas-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);

  const scene = new Scene();
  scene.background = plainBackground.clone();
  scene.fog = new Fog(plainBackground.getHex(), 20, 33);
  const camera = new PerspectiveCamera(30, 1, 0.1, 400);
  const setupCamera = new PerspectiveCamera(30, 1, 0.1, 400);
  scene.add(camera);
  const roomKeys = stepKeys(camera);

  const disposeWorkshop = mountWorkshop(scene);

  const environment = softboxEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0;

  const hemisphere = new HemisphereLight(0xe7edfd, 0xa77e64, 1.2);
  const key = new DirectionalLight(0xffe7bc, 3.05);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.033;
  Object.assign(key.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -9,
    far: 60,
  });
  const edge = new DirectionalLight(0xb0c9ff, 1.9);
  const bench = new DirectionalLight(0xffe5c3, 2.4);
  const lamp = new SpotLight(0xffd8a9, 0, 13, 0.82, 0.55, 1.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.normalBias = 0.018;
  lamp.shadow.bias = -0.0003;
  scene.add(
    hemisphere,
    key,
    key.target,
    edge,
    edge.target,
    bench,
    bench.target,
    lamp,
    lamp.target,
  );

  const directory = await openWorldDirectory(scene, camera, signal).catch(
    () => undefined,
  );

  const stations = new Map<StationId, Station>();
  const terminals = readingConsoles();
  const consoles = new Map<StationId, ReturnType<typeof terminals.create>>();
  const loading = new Map<StationId, Promise<Station>>();
  const copies = new Map<
    StationId,
    Readonly<Record<string, string>> | undefined
  >();
  const lifecycle = new AbortController();
  const stop = AbortSignal.any([signal, lifecycle.signal]);

  function ensure(id: StationId) {
    const existing = stations.get(id);
    if (existing) return Promise.resolve(existing);
    let request = loading.get(id);
    if (!request) {
      request = openStation(stationSpecs.get(id)!, portrait, stop).then(
        async (station) => {
          stations.set(id, station);
          scene.add(station.group);
          await station.cast(copies.get(id));
          return station;
        },
      );
      request.finally(() => loading.delete(id)).catch(() => undefined);
      loading.set(id, request);
    }
    return request;
  }

  const frameSize = { width: 1, height: 1 };
  const probe = new Vector3();
  const aim = new Vector3();
  const rig = new Vector3();
  const white = new Color();
  const corner = new Vector3();
  const projected = new Box3();
  const measured = new Box3();
  const background = new Color();

  function bakedWeight(from: Vector3) {
    let baked = Infinity;
    let plain = Infinity;
    for (const station of stations.values()) {
      const distance = Math.max(
        0,
        station.centre.distanceTo(from) - station.radius * 0.35,
      );
      if (station.spec.baked) baked = Math.min(baked, distance);
      else plain = Math.min(plain, distance);
    }
    if (!Number.isFinite(baked)) return 0;
    if (!Number.isFinite(plain)) return 1;
    return MathUtils.smoothstep(
      (plain - baked) / Math.max(1, plain + baked),
      -0.25,
      0.25,
    );
  }

  function light(
    weight: number,
    focus: Vector3,
    nearest?: Station,
    pose?: Pose,
  ) {
    hemisphere.intensity = MathUtils.lerp(1.2, 0.36, weight);
    key.intensity = MathUtils.lerp(3.05, 1.25, weight);
    edge.intensity = MathUtils.lerp(1.9, 0.57, weight);
    bench.intensity = MathUtils.lerp(2.4, 0, weight);
    hemisphere.color.setHex(weight > 0.5 ? 0xbcd8ff : 0xe7edfd);
    key.color.lerpColors(white.setHex(0xffe7bc), new Color(0xffefd9), weight);
    edge.color.setHex(weight > 0.5 ? 0x789cfa : 0xb0c9ff);
    key.position.set(focus.x - 4, 9, focus.z + 8);
    key.target.position.copy(focus);
    edge.position.set(focus.x + 7, 6, focus.z - 6);
    edge.target.position.copy(focus);
    bench.position.set(focus.x + 9, 8, focus.z + 7);
    bench.target.position.copy(focus);
    scene.environmentIntensity = 0.51 * weight;
    // The rail lamp rides with the camera along the baked stations.
    lamp.intensity = 81 * weight;
    if (nearest && pose) {
      const along =
        nearest.spec.id === "foundry"
          ? lampAlong
          : pose.position.x - nearest.group.position.x;
      lamp.position.set(
        nearest.group.position.x - 2.85 + along,
        5.28,
        nearest.group.position.z + 2.15,
      );
      lamp.target.position.set(
        nearest.group.position.x + 0.25 + along,
        0.9,
        nearest.group.position.z - 0.2,
      );
    }
    key.target.updateMatrixWorld();
    lamp.target.updateMatrixWorld();
  }
  let lampAlong = 0;

  function poseCamera(view: PerspectiveCamera, pose: Pose, aspect: number) {
    view.position.copy(pose.position);
    view.quaternion.copy(pose.quaternion);
    view.fov = pose.fov;
    view.zoom = pose.zoom;
    view.aspect = aspect;
    view.updateProjectionMatrix();
    view.updateMatrixWorld(true);
  }

  function consoleAt(
    id: StationId,
    view: PerspectiveCamera,
    clearance: number,
  ) {
    let terminal = consoles.get(id);
    if (!terminal) {
      terminal = terminals.create(id);
      consoles.set(id, terminal);
      scene.add(terminal.group);
    }
    return terminal.layout(view, frameSize.width, frameSize.height, clearance);
  }

  return {
    canvas,
    ensure,
    /** Sets the lettering a station will cast, now or when it finishes loading. */
    describe(
      id: StationId,
      copy: Readonly<Record<string, string>> | undefined,
    ) {
      copies.set(id, copy);
      return stations.get(id)?.cast(copy);
    },
    resize(width: number, height: number, ratio: number) {
      Object.assign(frameSize, { width, height });
      renderer.setPixelRatio(
        Math.min(1.5, ratio, Math.sqrt(budget / Math.max(1, width * height))),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    aspect: () => camera.aspect,
    prepareConsole(station: StationId, pose: Pose, clearance: number) {
      if (stations.get(station)?.faces.size) return;
      poseCamera(setupCamera, pose, camera.aspect);
      consoleAt(station, setupCamera, clearance);
    },
    authoredFace(station: StationId, name: string) {
      const box = stations.get(station)?.faces.get(name);
      if (!box) return;
      box.getCenter(corner);
      corner.z = box.max.z;
      const depth = -probe.copy(corner).applyMatrix4(camera.matrixWorldInverse)
        .z;
      const scale =
        (frameSize.height * camera.projectionMatrix.elements[5]) / (2 * depth);
      const w = (box.max.x - box.min.x) * 0.94;
      const h = (box.max.y - box.min.y) * 0.92;
      return projectFace(
        camera,
        new Matrix4().makeTranslation(corner),
        frameSize.width,
        frameSize.height,
        w,
        h,
        Math.round(w * scale),
        Math.round(h * scale),
      );
    },
    draw(
      state: FrameState,
      display?: { station: StationId; clearance: number },
    ) {
      const { pose } = state;
      poseCamera(camera, pose, camera.aspect);
      roomKeys.place(
        state.steps ?? [],
        frameSize.width,
        frameSize.height,
        state.selector,
      );
      const face =
        display &&
        !stations.get(display.station)?.faces.size &&
        consoleAt(display.station, camera, display.clearance);

      let nearest: Station | undefined;
      let nearestDistance = Infinity;
      for (const station of stations.values()) {
        const distance =
          station.centre.distanceTo(pose.position) - station.radius;
        station.group.visible = distance < 48 + 100 * state.haze;
        if (station.faces.size)
          station.setLetteringVisible(
            display?.station !== station.spec.id || state.directory > 0,
          );
        const terminal = consoles.get(station.spec.id);
        if (terminal) terminal.group.visible = station.group.visible;
        if (station.spec.baked && distance < nearestDistance) {
          nearestDistance = distance;
          nearest = station;
        }
      }
      aim.set(0, 0, -7).applyQuaternion(pose.quaternion).add(pose.position);
      aim.y = Math.max(0.5, aim.y);
      const weight = bakedWeight(pose.position);
      light(weight, rig.copy(aim), nearest, pose);

      background.lerpColors(plainBackground, bakedBackground, weight);
      (scene.background as Color).copy(background);
      const fog = scene.fog as Fog;
      fog.color.copy(background);
      fog.near = MathUtils.lerp(41, 46, weight) + 25 * state.haze;
      fog.far = MathUtils.lerp(74, 86, weight) + 55 * state.haze;

      directory?.draw(frameSize, state.directory);
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      return face;
    },
    /** Marks the foundry's rail position so the lamp follows its case. */
    followRail(time: number) {
      lampAlong = time * 18;
    },
    /** Screen box of a page control's 3D part, or nothing if it is not showing. */
    locate(id: StationId, name: string): KeyBox | undefined {
      const object = stations.get(id)?.key(name) ?? directory?.locate(name);
      if (!object?.visible) return;
      for (let node: Object3D | null = object; node; node = node.parent)
        if (!node.visible) return;
      const surface = object.children.find(
        (child) => child.userData.hitSurface === true,
      );
      const measure = (target: Object3D) => {
        measured.setFromObject(target);
        projected.makeEmpty();
        if (measured.isEmpty()) return projected;
        for (const x of [measured.min.x, measured.max.x])
          for (const y of [measured.min.y, measured.max.y])
            for (const z of [measured.min.z, measured.max.z])
              projected.expandByPoint(corner.set(x, y, z).project(camera));
        return projected;
      };
      const box = measure(surface ?? object).clone();
      if (box.isEmpty()) return;
      if (surface) {
        const whole = measure(object);
        box.min.x = whole.min.x;
        box.max.x = whole.max.x;
      }
      const { width, height } = frameSize;
      if (box.max.x < -1 || box.min.x > 1 || box.max.y < -1 || box.min.y > 1)
        return;
      probe.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, 0);
      const keyWidth = Math.max(44, ((box.max.x - box.min.x) * width) / 2.24);
      const keyHeight = Math.max(
        id === "departure" && name.startsWith("footer-") ? 32 : 44,
        ((box.max.y - box.min.y) * height) / 2.24,
      );
      return {
        left: ((probe.x + 1) * width - keyWidth) / 2,
        top: ((1 - probe.y) * height - keyHeight) / 2,
        width: keyWidth,
        height: keyHeight,
      };
    },
    dispose() {
      lifecycle.abort();
      for (const station of stations.values()) station.dispose();
      stations.clear();
      directory?.dispose();
      environment.dispose();
      disposeWorkshop();
      terminals.dispose();
      roomKeys.dispose();
      key.shadow.dispose();
      lamp.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
