import {
  AgXToneMapping,
  AmbientLight,
  Color,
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

export async function prepareInquiryDesk(
  dialog: HTMLDialogElement,
  signal: AbortSignal,
) {
  const [type] = await Promise.all([openProofType(), document.fonts.ready]);
  if (signal.aborted) {
    type.dispose();
    return;
  }
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: "low-power",
    });
  } catch {
    type.dispose();
    return;
  }

  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.35;
  const canvas = renderer.domElement;
  canvas.className = "inquiry-desk-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const scene = new Scene();
  scene.background = new Color(0x25383f);
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 950);
  camera.position.z = 290;
  const key = new DirectionalLight(0xffeacc, 2.45);
  key.position.set(-240, 310, 230);
  scene.add(key, new AmbientLight(0xfff4e5, 1.7));
  const materials = {
    bronze: new MeshStandardMaterial({
      color: 0xb99561,
      metalness: 0.45,
      roughness: 0.46,
    }),
    iron: new MeshStandardMaterial({
      color: 0x263943,
      metalness: 0.44,
      roughness: 0.46,
    }),
    stock: new MeshStandardMaterial({ color: 0xf1e1c2, roughness: 0.86 }),
    key: new MeshStandardMaterial({
      color: 0xd19c68,
      metalness: 0.13,
      roughness: 0.64,
    }),
  };
  const casework = new Group();
  scene.add(casework);
  let frame = 0;
  let closed = false;
  let cast: ReturnType<typeof type.make> | undefined;
  const fixed: RoundedBoxGeometry[] = [];

  function box(
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    finish: keyof typeof materials,
    edge: number,
  ) {
    const body = new RoundedBoxGeometry(width, height, depth, 3, edge);
    fixed.push(body);
    const plate = new Mesh(body, materials[finish]);
    plate.position.set(x, y, z);
    casework.add(plate);
  }

  function reset() {
    for (const body of fixed.splice(0)) body.dispose();
    cast?.dispose();
    casework.clear();
  }

  function draw() {
    frame = 0;
    if (!dialog.open || closed) return;
    const visible = dialog.getBoundingClientRect();
    const width = dialog.clientWidth;
    const height = dialog.clientHeight;
    const total = dialog.scrollHeight;
    const rest = dialog.scrollTop;
    if (!width || !height || !total) return;
    reset();
    box(width - 2, total - 1, 38, width / 2, -total / 2, -42, "iron", 11);
    box(width - 13, total - 12, 18, width / 2, -total / 2, -18, "bronze", 7);
    box(width - 22, total - 20, 12, width / 2, -total / 2, -11.4, "stock", 5);
    for (const x of [10, width - 10])
      for (let y = 28; y < total - 18; y += 72)
        box(5, 5, 3, x, -y, -0.7, "iron", 1.25);
    const layout = new DOMRect(
      visible.left + dialog.clientLeft,
      visible.top + dialog.clientTop - rest,
      width,
      total,
    );
    for (const control of dialog.querySelectorAll<HTMLElement>(
      ".dialog-close, .action",
    )) {
      const hit = control.getBoundingClientRect();
      box(
        hit.width + 4,
        hit.height + 5,
        7,
        hit.left - layout.left + hit.width / 2,
        layout.top - hit.top - hit.height / 2,
        -4.3,
        "key",
        3,
      );
    }
    cast = type.make(
      dialog.querySelectorAll<HTMLElement>(
        "h2,p,li:not(:has(a)),a,button:not([aria-hidden])",
      ),
      layout,
      ".note, a, button",
    );
    casework.add(cast.group);
    const band = Math.min(total, Math.ceil(height * 1.45));
    const start = Math.max(0, Math.min(total - band, rest - height * 0.22));
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(850_000 / (width * band))),
    );
    renderer.setSize(width, band, false);
    camera.right = width;
    camera.top = -start;
    camera.bottom = -start - band;
    camera.updateProjectionMatrix();
    canvas.style.top = `${start}px`;
    canvas.style.height = `${band}px`;
    renderer.render(scene, camera);
    dialog.dataset.inquiryDesk = "";
  }

  function schedule() {
    if (!closed && !frame) frame = requestAnimationFrame(draw);
  }
  const layout = new ResizeObserver(schedule);
  signal.addEventListener("abort", dispose, { once: true });
  canvas.addEventListener("webglcontextlost", dispose, { once: true });

  return () => {
    if (closed) return;
    try {
      draw();
    } catch {
      dispose();
      return;
    }
    dialog.prepend(canvas);
    layout.observe(dialog);
    void document.fonts.ready.then(schedule);
    dialog.addEventListener("scroll", schedule, { passive: true });
  };

  function dispose() {
    if (closed) return;
    closed = true;
    signal.removeEventListener("abort", dispose);
    layout.disconnect();
    cancelAnimationFrame(frame);
    delete dialog.dataset.inquiryDesk;
    dialog.removeEventListener("scroll", schedule);
    canvas.remove();
    reset();
    type.dispose();
    for (const material of Object.values(materials)) material.dispose();
    renderer.dispose();
  }
}
