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

/** The native links retain their original boxes, labels and keyboard order. */
export async function modelMasthead(header: HTMLElement, signal: AbortSignal) {
  const type = await openProofType();
  if (signal.aborted) {
    type.dispose();
    return;
  }
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    type.dispose();
    throw error;
  }

  const canvas = renderer.domElement;
  canvas.className = "masthead-cast";
  canvas.setAttribute("aria-hidden", "true");
  header.prepend(canvas);
  header.dataset.mastheadMeasure = "";
  const scene = new Scene();
  const cabinet = new Group();
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 1000);
  camera.position.z = 300;
  const key = new DirectionalLight(0xffe5c8, 2.2);
  key.position.set(0, 270, 200);
  scene.add(cabinet, new AmbientLight(0xe9f1ff, 2.6), key);
  const steel = new MeshStandardMaterial({
    color: 0x243b47,
    metalness: 0.42,
    roughness: 0.44,
  });
  const bronze = new MeshStandardMaterial({
    color: 0x866040,
    metalness: 0.54,
    roughness: 0.4,
  });
  const enamel = new MeshStandardMaterial({
    color: 0xe5dac2,
    metalness: 0.06,
    roughness: 0.62,
  });
  const focusEnamel = new MeshStandardMaterial({
    color: 0xf9e0ac,
    metalness: 0.05,
    roughness: 0.56,
  });
  const surfaces: RoundedBoxGeometry[] = [];
  let text: ReturnType<typeof type.make> | undefined;
  let pending = 0;
  let closed = false;

  function clear() {
    text?.group.removeFromParent();
    text?.dispose();
    cabinet.clear();
    surfaces.forEach((surface) => surface.dispose());
    surfaces.length = 0;
  }

  function face(
    rect: DOMRect,
    frame: DOMRect,
    material: MeshStandardMaterial,
    level: number,
    height = rect.height,
    width = rect.width - 2,
  ) {
    const shape = new RoundedBoxGeometry(
      Math.max(1, width),
      Math.max(1, height - 2),
      8,
      2,
      4,
    );
    surfaces.push(shape);
    const panel = new Mesh(shape, material);
    panel.position.set(
      rect.left - frame.left + rect.width / 2,
      frame.top - rect.top - rect.height / 2,
      level,
    );
    cabinet.add(panel);
  }

  function draw() {
    pending = 0;
    if (closed) return;
    const menu = header.querySelector<HTMLElement>(".menu-toggle");
    if (menu?.getAttribute("aria-expanded") === "true") {
      delete header.dataset.mastheadLive;
      return;
    }
    clear();
    const frame = header.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    face(frame, frame, steel, -18);
    const labels: HTMLElement[] = [];
    for (const control of header.querySelectorAll<HTMLElement>(
      ".brand, #navigation a, .menu-toggle",
    )) {
      const rect = control.getBoundingClientRect();
      if (
        !rect.width ||
        !rect.height ||
        !control.checkVisibility({ visibilityProperty: true })
      )
        continue;
      const label =
        control.querySelector<HTMLElement>(".menu-toggle-label") ?? control;
      const brand = control.querySelectorAll<HTMLElement>(
        ".brand-outline > span",
      );
      if (brand.length) labels.push(...brand);
      else labels.push(label);
      const raised = control.matches(
        ":hover, :focus-visible, [aria-current=page]",
      );
      const rise = brand.length ? Math.max(36, rect.height) : rect.height;
      const plaque =
        rect.width +
        (control.matches("#navigation a:not(.nav-contact)") ? 12 : -2);
      face(rect, frame, bronze, -9, rise, plaque);
      face(rect, frame, raised ? focusEnamel : enamel, -4, rise - 5, plaque);
    }
    text = type.make(
      labels,
      frame,
      "[aria-current=page], .brand-number, .nav-contact",
    );
    scene.add(text.group);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
    renderer.setSize(frame.width, frame.height, false);
    camera.right = frame.width;
    camera.bottom = -frame.height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    header.dataset.mastheadLive = "";
  }

  function queue() {
    if (!closed && !pending) pending = requestAnimationFrame(draw);
  }

  const resize = new ResizeObserver(queue);
  resize.observe(header);
  const options = { signal };
  header.addEventListener("pointerover", queue, options);
  header.addEventListener("pointerout", queue, options);
  header.addEventListener("focusin", queue, options);
  header.addEventListener("focusout", queue, options);
  const menu = new MutationObserver(queue);
  menu.observe(header, {
    subtree: true,
    attributeFilter: ["aria-expanded", "aria-current"],
    attributes: true,
  });

  function close() {
    if (closed) return;
    closed = true;
    resize.disconnect();
    menu.disconnect();
    cancelAnimationFrame(pending);
    delete header.dataset.mastheadLive;
    delete header.dataset.mastheadMeasure;
    clear();
    type.dispose();
    steel.dispose();
    bronze.dispose();
    enamel.dispose();
    focusEnamel.dispose();
    renderer.dispose();
    canvas.remove();
  }

  canvas.addEventListener("webglcontextlost", close, { once: true });
  signal.addEventListener("abort", close, { once: true });
  queue();
}
