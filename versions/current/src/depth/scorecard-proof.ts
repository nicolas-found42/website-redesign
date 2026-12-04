import {
  AmbientLight,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { openProofType } from "./proof-type";

export async function prepareScorecardProof(
  host: HTMLElement,
  signal: AbortSignal,
) {
  const type = await openProofType();
  if (signal.aborted) {
    type.dispose();
    return;
  }
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    type.dispose();
    throw error;
  }
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "scorecard-cast";
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 1800);
  camera.position.z = 420;
  const scene = new Scene();
  const keys = new Group();
  const shapes: RoundedBoxGeometry[] = [];
  const side = new DirectionalLight(0xffe6be, 2.6);
  side.position.set(210, 300, 219);
  scene.add(keys, new AmbientLight(0xfff2db, 2.3), side);
  const body = new MeshStandardMaterial({
    color: 0x233b48,
    roughness: 0.54,
    metalness: 0.27,
  });
  const face = new MeshStandardMaterial({ color: 0xf7ead0, roughness: 0.73 });
  const selected = new MeshStandardMaterial({
    color: 0xd6a975,
    roughness: 0.55,
  });
  let lettering: ReturnType<typeof type.make> | undefined;
  let shot = 0;
  let closed = false;

  function clear() {
    lettering?.group.removeFromParent();
    lettering?.dispose();
    lettering = undefined;
    for (const shape of shapes) shape.dispose();
    shapes.length = 0;
    keys.clear();
  }

  function draw() {
    shot = 0;
    if (closed) return;
    clear();
    const buttons = Array.from(
      host.querySelectorAll<HTMLButtonElement>(".answer"),
    );
    if (!buttons.length) {
      delete host.dataset.scorecardProof;
      canvas.remove();
      return;
    }
    const title = host.querySelector<HTMLElement>(".assessment-body h3");
    const bounds = host.getBoundingClientRect();
    const { width, height } = bounds;
    if (!title || !width || !height) return;
    for (const button of buttons) {
      const box = button.getBoundingClientRect();
      const x = box.left - bounds.left + box.width / 2;
      const y = bounds.top - box.top - box.height / 2;
      const pressed = button.getAttribute("aria-pressed") === "true";
      const frame = new RoundedBoxGeometry(box.width, box.height, 8, 3, 7);
      const panel = new RoundedBoxGeometry(
        Math.max(1, box.width - 7),
        Math.max(1, box.height - 7),
        4,
        3,
        3,
      );
      shapes.push(frame, panel);
      const base = new Mesh(frame, body);
      base.position.set(x, y, -6);
      const cap = new Mesh(panel, pressed ? selected : face);
      cap.position.set(x, y, -2.8);
      keys.add(base, cap);
    }
    lettering = type.make([title, ...buttons], bounds);
    scene.add(lettering.group);
    if (!canvas.isConnected) host.prepend(canvas);
    renderer.setPixelRatio(
      Math.min(1.4, devicePixelRatio, Math.sqrt(900_000 / (width * height))),
    );
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    host.dataset.scorecardProof = "";
  }

  function schedule() {
    if (!shot && !closed) shot = requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(schedule);
  resize.observe(host);
  const update = new MutationObserver((mutations) => {
    if (
      !mutations.some((mutation) =>
        [...mutation.addedNodes, ...mutation.removedNodes].some(
          (node) => node !== canvas,
        ),
      )
    )
      return;
    delete host.dataset.scorecardProof;
    schedule();
  });
  update.observe(host, { childList: true });
  host.addEventListener("focusin", schedule, { signal });

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(shot);
    resize.disconnect();
    update.disconnect();
    delete host.dataset.scorecardProof;
    canvas.remove();
    clear();
    body.dispose();
    face.dispose();
    selected.dispose();
    type.dispose();
    renderer.dispose();
  }

  canvas.addEventListener("webglcontextlost", close, { once: true });
  signal.addEventListener("abort", close, { once: true });
  schedule();
}
