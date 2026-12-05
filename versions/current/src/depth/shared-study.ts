import { Group, OrthographicCamera, Vector3, type Scene } from "three";
import { createMechanism, type WorkingModel } from "./model-view";

const VIEW_WIDTH = 5.85;
const plinth = [
  [-2.08, 0.02, -1.52],
  [-2.08, 0.02, 1.52],
  [2.08, 0.02, -1.52],
  [2.08, 0.02, 1.52],
] as const;

export function mountSharedStudy({
  stage,
  host,
  model,
  scene,
  camera,
  width,
  height,
  ground,
  paint,
}: {
  stage: HTMLElement;
  host: HTMLElement;
  model: WorkingModel;
  scene: Scene;
  camera: OrthographicCamera;
  width: number;
  height: number;
  ground: number;
  paint: () => void;
}) {
  const mechanism = createMechanism(model);
  const view = new OrthographicCamera();
  view.position.set(6.65, 7.45, 9.1);
  view.lookAt(0, 1.08, 0);

  const fit = new Group();
  const orientation = new Group();
  const center = new Group();
  const platter = new Group();
  orientation.quaternion.copy(camera.quaternion).multiply(view.quaternion.invert());
  center.position.y = -1.08;
  center.add(platter);
  platter.add(model.scene);
  orientation.add(center);
  fit.add(orientation);
  scene.add(fit);
  model.scene.traverse((part) => {
    part.castShadow = true;
    part.receiveShadow = true;
  });
  const corner = new Vector3();

  // The registered lowest corner stays on the felt even as the study turns.
  const setContact = () => {
    fit.position.y = 0;
    fit.updateMatrixWorld(true);
    let lowest = Infinity;
    for (const point of plinth) {
      corner.set(...point).applyMatrix4(platter.matrixWorld);
      lowest = Math.min(lowest, corner.y);
    }
    fit.position.y = ground - lowest;
  };
  const resize = () => {
    const frame = host.getBoundingClientRect();
    const art = stage.getBoundingClientRect();
    if (!frame.width || !frame.height || !art.width) return;
    const horizontal = art.width / VIEW_WIDTH * width / frame.width;
    const vertical = art.height / VIEW_WIDTH * height / frame.height;
    fit.scale.set(horizontal, horizontal, vertical);
    fit.position.x = ((art.left + art.width / 2 - frame.left) / frame.width - 0.5) * width;
    fit.position.z = ((art.top + art.height / 2 - frame.top) / frame.height - 0.5) * height;
    setContact();
    paint();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  observer.observe(stage);
  resize();

  return {
    pose(turn: number, engaged: number) {
      platter.rotation.y = turn;
      mechanism.pose(engaged);
      setContact();
      paint();
    },
    dispose() {
      observer.disconnect();
      scene.remove(fit);
      mechanism.dispose();
      paint();
    },
  };
}
