import {
  AmbientLight,
  DirectionalLight,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { openProofType } from "./proof-type";

export async function prepareProofPages(
  root: HTMLElement,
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
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 1000);
  camera.position.z = 280;
  const fill = new AmbientLight(0xfff4e2, 2.15);
  const light = new DirectionalLight(0xffdfb5, 2.35);
  light.position.set(300, 250, 170);
  scene.add(fill, light);
  const metal = new MeshStandardMaterial({
    color: 0x203640,
    metalness: 0.35,
    roughness: 0.51,
  });
  const paper = new MeshStandardMaterial({ color: 0xffe4b2, roughness: 0.82 });

  renderer.domElement.className = "reading-plate-canvas";
  const articles = Array.from(
    root.querySelectorAll<HTMLElement>("[data-proof-panel]"),
  );
  const copy = "h2, h3, h4, h5, p, li, a, summary";
  const visible = new Set<HTMLElement>();
  let active: HTMLElement | undefined;
  let letters: ReturnType<typeof type.make> | undefined;
  let plate: Mesh | undefined;
  let trim: Mesh | undefined;
  let frame = 0;
  let closed = false;
  const content = new MutationObserver((record) => {
    if (record.some((entry) => entry.target !== renderer.domElement))
      requestDraw();
  });
  const resize = new ResizeObserver(() => requestDraw());

  function clear() {
    letters?.group.removeFromParent();
    letters?.dispose();
    plate?.removeFromParent();
    trim?.removeFromParent();
    plate?.geometry.dispose();
    trim?.geometry.dispose();
  }

  function draw() {
    frame = 0;
    if (!active || closed) return;
    const frameRect = active.getBoundingClientRect();
    const { width, height } = frameRect;
    if (!width || !height) return;
    clear();
    trim = new Mesh(
      new RoundedBoxGeometry(width - 2, height - 2, 12, 6, 9),
      metal,
    );
    trim.position.set(width / 2, -height / 2, -13);
    plate = new Mesh(
      new RoundedBoxGeometry(width - 12, height - 12, 7, 4, 7),
      paper,
    );
    plate.position.set(width / 2, -height / 2, -7);
    const paragraphs = Array.from(
      active.querySelectorAll<HTMLElement>(copy),
    ).filter((node) => {
      const parent = node.parentElement?.closest(copy);
      return !parent || !active!.contains(parent);
    });
    letters = type.make(paragraphs, frameRect);
    scene.add(trim, plate, letters.group);
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(1_200_000 / (width * height))),
    );
    renderer.setSize(width, height, false);
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    active.dataset.proofLive = "";
  }

  function requestDraw() {
    if (!frame && !closed) frame = requestAnimationFrame(draw);
  }

  function activate(next: HTMLElement | undefined) {
    if (active === next) return;
    if (active) {
      resize.unobserve(active);
      content.disconnect();
      active.removeEventListener("toggle", requestDraw, true);
      delete active.dataset.proofLive;
    }
    active = next;
    if (!active) {
      renderer.domElement.remove();
      clear();
      return;
    }
    active.prepend(renderer.domElement);
    resize.observe(active);
    active.addEventListener("toggle", requestDraw, true);
    content.observe(active, {
      characterData: true,
      childList: true,
      subtree: true,
    });

    requestDraw();
  }

  const visibility = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!(target instanceof HTMLElement)) continue;
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      }
      const middle = innerHeight / 2;
      const distance = (node: HTMLElement) =>
        Math.abs(node.getBoundingClientRect().top - middle);
      const first = [...visible].sort((a, b) => distance(a) - distance(b))[0];
      activate(first);
    },
    { rootMargin: "-18% 0px -22% 0px" },
  );
  for (const article of articles) visibility.observe(article);

  function dispose() {
    if (closed) return;
    closed = true;
    visibility.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    activate(undefined);
    type.dispose();
    paper.dispose();
    metal.dispose();
    renderer.dispose();
  }
  renderer.domElement.addEventListener("webglcontextlost", dispose, {
    once: true,
  });
  signal.addEventListener("abort", dispose, { once: true });
}
