import {
  AnimationClip,
  AnimationMixer,
  BufferGeometry,
  Group,
  LoopOnce,
  Material,
  MathUtils,
  Mesh,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sitePath } from "../paths";

const fittings =
  /^(Upright_casting|Polished_reveal|Entrance_light_channel|Service_beam_behind_gate|Shutter_hinge|Case_registration_lever|Archive_receiving_fork)/;
const rail = new Vector3(14.2, 0.593, 2.57);

export async function openDispatchThreshold(signal: AbortSignal) {
  const url = sitePath("assets/3d/dispatch-threshold.glb");
  const response = await fetch(url, { signal });
  if (!response.ok) return;
  const { scene, animations } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await response.arrayBuffer(), "");
  const resources = new Set<{ dispose(): void }>();
  scene.traverse((piece) => {
    if (!(piece instanceof Mesh)) return;
    const geometry: unknown = piece.geometry;
    const materials: unknown = piece.material;
    if (geometry instanceof BufferGeometry) resources.add(geometry);
    for (const material of [materials].flat())
      if (material instanceof Material) resources.add(material);
    piece.castShadow = true;
    piece.receiveShadow = true;
  });
  function dispose() {
    for (const resource of resources) resource.dispose();
  }

  const clip = animations[0];
  const scanner = scene.getObjectByName("Case_registration_lever");
  const track = clip?.tracks.find(
    ({ name }) => name === "Case_registration_lever.quaternion",
  );
  if (signal.aborted || !clip || !scanner || !track) {
    dispose();
    return;
  }
  for (const piece of scene.children) piece.visible = fittings.test(piece.name);
  const frame = new Group();
  frame.position.copy(rail);
  frame.rotation.y = -Math.PI / 2;
  frame.scale.setScalar(0.84 / 1.8);
  frame.add(scene);
  const mixer = new AnimationMixer(scene);
  const shutters = new AnimationClip(
    "Dispatch shutters",
    clip.duration,
    clip.tracks.filter((candidate) => candidate !== track),
  );
  const registration = new AnimationClip(
    "Dispatch registration",
    clip.duration,
    [track],
  );
  const gateAction = mixer.clipAction(shutters).setLoop(LoopOnce, 0).play();
  const scannerAction = mixer
    .clipAction(registration)
    .setLoop(LoopOnce, 0)
    .play();
  gateAction.paused = scannerAction.paused = true;
  return {
    frame,
    pose(phase: number) {
      gateAction.time = Math.min(
        clip.duration - 1e-6,
        clip.duration * MathUtils.smootherstep(phase, 0.06, 0.62),
      );
      scannerAction.time = Math.min(
        clip.duration - 1e-6,
        clip.duration * MathUtils.smootherstep(phase, 0.25, 0.86),
      );
      mixer.update(0);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      frame.removeFromParent();
      dispose();
    },
  };
}

export function followDispatchCase(carrier: Object3D, portrait: boolean) {
  const stock = new Vector3();
  const nextPosition = new Vector3();
  const nextAim = new Vector3();
  const originalAim = new Vector3();
  const ease = MathUtils.smootherstep;
  const between = MathUtils.lerp;
  return (camera: PerspectiveCamera, phase: number) => {
    const blend = ease(phase, 0.05, 0.36) * (1 - ease(phase, 0.82, 0.985));
    if (!blend) return;
    carrier.getWorldPosition(stock);
    const throat = ease(phase, 0.28, 0.53);
    const lift = ease(phase, 0.65, 0.81);
    const depart = ease(phase, 0.81, 0.95);
    const turn = ease(phase, 0.78, 0.96);
    const gate = 0.35 * (1 - ease(phase, 0.34, 0.51));
    camera.zoom *=
      1 - 0.18 * ease(phase, 0.36, 0.52) * (1 - ease(phase, 0.72, 0.91));
    nextPosition.set(
      stock.x -
        between(portrait ? 3.38 : 3.22, 2.18, throat) +
        0.48 * ease(phase, 0.68, 0.82),
      between(portrait ? 3.45 : 3.18, 1.42, throat) + 2.1 * lift,
      rail.z + between(portrait ? 3.7 : 3.35, 0, throat) + 4.6 * depart,
    );
    nextAim.set(
      between(stock.x, rail.x, gate),
      between(0.98, 0.54, throat) + 0.99 * turn,
      rail.z - 0.9 * turn,
    );
    camera
      .getWorldDirection(originalAim)
      .multiplyScalar(camera.position.distanceTo(stock))
      .add(camera.position);
    camera.position.lerp(nextPosition, blend);
    camera.lookAt(originalAim.lerp(nextAim, blend));
  };
}
