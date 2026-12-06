import {
  AgXToneMapping,
  AnimationMixer,
  Box3,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LoopOnce,
  Material,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { castRoomCopy } from "./world-copy";
import { styleModeledText } from "./modeled-text-colors";
import { openWorldDirectory } from "./world-directory";
import { sitePath } from "../paths";
import { applyFoundryLight, loadFoundryLight } from "./foundry-light";
import {
  followDispatchCase,
  openDispatchThreshold,
} from "./dispatch-threshold";

export type PressDimensions = { width: number; height: number; ratio: number };
export type PressKey = Pick<DOMRect, "left" | "top" | "width" | "height">;
export type PressAsset =
  | "foundry"
  | "editorial"
  | "industries"
  | "services"
  | "service-floor"
  | "departure"
  | "briefing"
  | "consultation";

export async function preparePress(
  asset: PressAsset,
  portrait: boolean,
  signal: AbortSignal,
  canvas?: HTMLCanvasElement | OffscreenCanvas,
  copy?: Readonly<Record<string, string>>,
) {
  const opening = performance.now();
  const url = sitePath(
    `assets/3d/${asset}-${portrait ? "portrait" : "landscape"}.glb`,
  );
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("The press model could not be read.");
  const {
    scene: model,
    cameras,
    animations,
  } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await response.arrayBuffer(), "");

  const geometry = new Set<{ dispose: () => void }>();
  const materials = new Set<{ dispose: () => void }>();
  const keys = new Map<string, Object3D>();
  model.traverse((part) => {
    const name: unknown = part.userData.actionId;
    if (typeof name === "string") keys.set(name, part);
    if (!(part instanceof Mesh)) return;
    const shape: unknown = part.geometry;
    if (shape instanceof BufferGeometry) geometry.add(shape);
    const partMaterials: unknown = part.material;
    for (const finish of [partMaterials].flat()) {
      if (finish instanceof Material) materials.add(finish);
    }
    part.castShadow =
      asset !== "service-floor" &&
      !/^(Ground|Room|Long_foundation|Back_wall)/.test(part.name);
    part.receiveShadow = true;
  });
  if (asset === "foundry" || asset === "consultation") {
    for (const material of styleModeledText(model)) materials.add(material);
  }
  const closeScene = () => {
    for (const shape of geometry) shape.dispose();
    for (const material of materials) material.dispose();
  };

  const authoredCamera = cameras[0];
  const shot = animations.find((clip) => clip.name === "opening-to-workflows");
  if (
    signal.aborted ||
    !(authoredCamera instanceof PerspectiveCamera) ||
    !shot ||
    geometry.size === 0
  ) {
    closeScene();
    throw new Error(
      "The press model has no readable scene or camera movement.",
    );
  }

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    closeScene();
    throw error;
  }
  const graphics = renderer.getContext();
  const debugInfo = graphics.getExtension("WEBGL_debug_renderer_info");
  const adapter: unknown = debugInfo
    ? graphics.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
    : undefined;
  const software =
    typeof adapter === "string" &&
    /swiftshader|llvmpipe|softpipe/i.test(adapter);
  // The service-floor worker presents full-frame bitmaps while its shutters
  // travel. Limit the software adapter's fill cost so a settled pose can
  // overtake the visual transition on processors without a GPU.
  const pixelBudget = software
    ? asset === "service-floor"
      ? portrait
        ? 320_000
        : 360_000
      : portrait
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
  const scene = new Scene();
  scene.background = new Color(0x2d2429);
  scene.fog = new Fog(0x2d2429, 20, 33);
  scene.add(model);
  const carrier = model.getObjectByName("Red_transfer_case");
  const camera =
    asset === "foundry" && carrier ? authoredCamera.clone() : authoredCamera;
  const thresholdRequest = new AbortController();
  let readyThreshold: Awaited<ReturnType<typeof openDispatchThreshold>>;
  let threshold: typeof readyThreshold;
  const gateReady =
    asset === "foundry" && carrier
      ? openDispatchThreshold(
          AbortSignal.any([signal, thresholdRequest.signal]),
        )
          .then((loaded) => {
            if (signal.aborted || thresholdRequest.signal.aborted)
              loaded?.dispose();
            else readyThreshold = loaded;
          })
          .catch(() => undefined)
      : undefined;

  const spotlight = new DirectionalLight(0xffe7bc, 3.05);
  spotlight.position.set(-4, 9, 7);
  spotlight.castShadow = true;
  spotlight.shadow.mapSize.set(1024, 1024);
  spotlight.shadow.normalBias = 0.033;
  Object.assign(spotlight.shadow.camera, {
    left: -8,
    right: 8,
    top: 8,
    bottom: -8,
  });
  const edge = new DirectionalLight(0xb0c9ff, 1.9);
  edge.position.set(11, 6, -4);
  const bench = new DirectionalLight(0xffe5c3, 2.4);
  bench.position.set(9, 8, 7);
  let lighting: ReturnType<typeof applyFoundryLight> | undefined;
  if (asset === "foundry" || asset === "service-floor") {
    const illumination = await loadFoundryLight(asset, portrait, signal);
    if (signal.aborted) {
      illumination?.close();
      thresholdRequest.abort();
      readyThreshold?.dispose();
      closeScene();
      renderer.dispose();
      throw new Error("The press scene was interrupted.");
    }
    if (illumination) {
      try {
        lighting = applyFoundryLight(
          renderer,
          scene,
          model,
          shot,
          illumination,
          asset === "service-floor"
            ? { peak: portrait ? 5.83 : 6.07 }
            : undefined,
        );
      } catch {
        illumination.close();
      }
    }
  }
  if (!lighting)
    scene.add(
      new HemisphereLight(0xe7edfd, 0xa77e64, 1.2),
      spotlight,
      edge,
      bench,
    );

  const disposeCopy = copy
    ? await castRoomCopy(model, copy, signal)
    : undefined;
  const directory = await openWorldDirectory(scene, camera, signal).catch(
    () => undefined,
  );
  // Share the existing startup window with the small companion asset.
  // A late gate can attach at a rest pose without holding the opening.
  const gateWindow = 2200 - (performance.now() - opening);
  if (gateReady && gateWindow > 0)
    await new Promise<void>((resume) => {
      const deadline = setTimeout(resume, gateWindow);
      void gateReady.then(() => {
        clearTimeout(deadline);
        resume();
      });
    });
  if (signal.aborted) {
    thresholdRequest.abort();
    readyThreshold?.dispose();
    lighting?.dispose();
    directory?.dispose();
    disposeCopy?.();
    closeScene();
    spotlight.shadow.dispose();
    renderer.dispose();
    signal.throwIfAborted();
  }
  const follow = carrier && followDispatchCase(carrier, portrait);
  const mixer = new AnimationMixer(model);
  const action = mixer.clipAction(shot).setLoop(LoopOnce, 0).play();
  action.paused = true;
  const bounds = new Box3();
  const corner = new Vector3();
  let width = 0;
  let height = 0;
  let ratio = 0;
  let baseZoom = 1;

  function measure(object: Object3D) {
    bounds.setFromObject(object);
    const projected = new Box3();
    if (bounds.isEmpty()) return projected;
    for (const x of [bounds.min.x, bounds.max.x])
      for (const y of [bounds.min.y, bounds.max.y])
        for (const z of [bounds.min.z, bounds.max.z])
          projected.expandByPoint(corner.set(x, y, z).project(camera));
    return projected;
  }

  let shadedPosition = -1;
  return {
    canvas: renderer.domElement,
    resize(frame: PressDimensions) {
      if (
        width === frame.width &&
        height === frame.height &&
        ratio === frame.ratio
      )
        return;
      ({ width, height } = frame);
      ratio = frame.ratio;
      renderer.setPixelRatio(
        Math.min(1.5, frame.ratio, Math.sqrt(pixelBudget / (width * height))),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Foundry and the Services opening both have controls at the edges of
      // the authored frame. Leave room for the whole row on portrait screens.
      const portraitFit =
        asset === "foundry" || asset === "services" ? 1.62 : 1.9;
      baseZoom = portrait
        ? Math.min(1, camera.aspect * portraitFit)
        : Math.min(1, camera.aspect / (asset === "service-floor" ? 2.03 : 1.4));
      camera.updateProjectionMatrix();
    },
    draw(position: number, expanded = 0) {
      const dispatch = Math.max(0, (position - 0.7) / 0.3);
      const assembly = 0.54;
      const crossing = Math.max(0, (position - assembly) / (1 - assembly));
      // Install the gate before or after the crossing, never mid-shot.
      if (readyThreshold && (crossing === 0 || position === 1)) {
        threshold = readyThreshold;
        readyThreshold = undefined;
        scene.add(threshold.frame);
        shadedPosition = -1;
      }
      const narrow =
        portrait && asset === "foundry"
          ? Math.max(
              0,
              Math.min(
                0.21,
                (378 - width) / 400 + Math.max(0, 540 - height) / 900,
              ),
            )
          : 0;
      camera.zoom = baseZoom * (1 + dispatch * narrow);
      action.time = Math.min(shot.duration - 1e-6, shot.duration * position);
      mixer.update(0);
      threshold?.pose(crossing);
      scene.updateMatrixWorld(true);
      if (camera !== authoredCamera) {
        authoredCamera.getWorldPosition(camera.position);
        authoredCamera.getWorldQuaternion(camera.quaternion);
        if (threshold && follow) follow(camera, crossing);
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      const inThreshold = threshold && crossing > 0 && crossing < 1;
      directory?.draw({ width, height: inThreshold ? 0 : height }, expanded);
      scene.updateMatrixWorld(true);
      if (lighting) lighting.draw(position, camera.position.x);
      else {
        spotlight.target.position.x = position * 18;
        spotlight.target.updateMatrixWorld();
      }
      if (position !== shadedPosition) {
        renderer.shadowMap.needsUpdate = true;
        shadedPosition = position;
      }
      renderer.render(scene, camera);
    },
    locate(name: string): PressKey | undefined {
      const object = keys.get(name) ?? directory?.locate(name);
      if (!object?.visible) return;
      const surface = object.children.find(
        (child) => child.userData.hitSurface === true,
      );
      const projected = measure(surface ?? object);
      if (projected.isEmpty()) return;
      if (surface) {
        const whole = measure(object);
        projected.min.x = whole.min.x;
        projected.max.x = whole.max.x;
      }
      const center = projected.getCenter(corner);
      const keyWidth = Math.max(
        44,
        ((projected.max.x - projected.min.x) * width) / 2.24,
      );
      const keyHeight = Math.max(
        asset === "departure" && name.startsWith("footer-") ? 32 : 44,
        ((projected.max.y - projected.min.y) * height) / 2.24,
      );
      return {
        left: ((center.x + 1) * width - keyWidth) / 2,
        top: ((1 - center.y) * height - keyHeight) / 2,
        width: keyWidth,
        height: keyHeight,
      };
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      lighting?.dispose();
      directory?.dispose();
      thresholdRequest.abort();
      readyThreshold?.dispose();
      threshold?.dispose();
      disposeCopy?.();
      closeScene();
      spotlight.shadow.dispose();
      renderer.dispose();
    },
  };
}
