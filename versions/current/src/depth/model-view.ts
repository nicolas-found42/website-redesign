import {
  AgXToneMapping,
  AmbientLight,
  AnimationMixer,
  type BufferGeometry,
  DirectionalLight,
  Group,
  type Material,
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export function releaseModel(group: Group) {
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const mesh = object as Mesh<BufferGeometry, Material | Material[]>;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : [mesh.material];
    materials.forEach((material) => material.dispose());
  });
}

export async function prepareModel(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Model response ${response.status}`);
  const bytes = await response.arrayBuffer();
  const model = await new GLTFLoader().parseAsync(bytes, "");
  let hasGeometry = false;
  model.scene.traverse((object) => {
    if (object instanceof Mesh) {
      const mesh = object as Mesh<BufferGeometry, Material | Material[]>;
      hasGeometry ||= (mesh.geometry.getAttribute("position")?.count ?? 0) > 0;
    }
  });
  if (signal.aborted) {
    releaseModel(model.scene);
    throw signal.reason;
  }
  if (!hasGeometry) {
    releaseModel(model.scene);
    throw new Error("The model has no renderable mesh.");
  }
  return model;
}

export type WorkingModel = Awaited<ReturnType<typeof prepareModel>>;

export function createMechanism(model: WorkingModel) {
  const clip = model.animations[0];
  if (!clip?.validate() || clip.duration <= 0) {
    releaseModel(model.scene);
    throw new Error("The working object has no playable mechanism.");
  }
  const mixer = new AnimationMixer(model.scene);
  mixer.clipAction(clip).play();
  const poseTime = clip.duration * 0.59;
  return {
    pose(engaged: number) {
      mixer.setTime(poseTime * engaged);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(model.scene);
      releaseModel(model.scene);
    },
  };
}

export function openModelView(
  host: HTMLElement,
  model: WorkingModel,
  onLost: () => void,
) {
  const mechanism = createMechanism(model);
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    mechanism.dispose();
    throw error;
  }
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.addEventListener("webglcontextlost", onLost);
  const scene = new Scene();
  const turntable = new Group();
  turntable.add(model.scene);
  scene.add(turntable, new AmbientLight(0xfff8ec, 1.42));

  const key = new DirectionalLight(0xfff0de, 2.65);
  key.position.set(-3.9, 6.4, 4.2);
  const rim = new DirectionalLight(0xf1f4ff, 1.1);
  rim.position.set(2, 5.4, -4);
  scene.add(key, rim);

  // Blender Z-up becomes glTF Y-up. Keep the poster's framing and eyeline.
  const camera = new OrthographicCamera(-2.925, 2.925, 2.925, -2.925, 0.05, 50);
  camera.position.set(6.65, 7.45, 9.1);
  camera.lookAt(0, 1.08, 0);
  const paint = () => renderer.render(scene, camera);
  const resize = () => {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    paint();
  };
  const observer = new ResizeObserver(resize);
  host.append(canvas);
  resize();
  observer.observe(host);

  return {
    pose(turn: number, engaged: number) {
      turntable.rotation.y = turn;
      mechanism.pose(engaged);
      paint();
    },
    dispose() {
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.remove();
      mechanism.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
