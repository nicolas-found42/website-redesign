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
import { prepareReportCast } from "./report-cast";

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
  const fieldMeters: HTMLSpanElement[] = [];
  const shapes = new Map<string, RoundedBoxGeometry>();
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
  let reportSurface: ReturnType<typeof prepareReportCast> | undefined;
  let lastFrame: { width: number; height: number; ratio: number } | undefined;
  let shapeWidth = 0;
  let closed = false;
  const tray = host instanceof HTMLDetailsElement ? host : undefined;
  const display = tray?.querySelector("summary") ?? host;

  function clear() {
    for (const meter of fieldMeters) meter.remove();
    fieldMeters.length = 0;
    lettering?.group.removeFromParent();
    lettering?.dispose();
    lettering = undefined;
    keys.clear();
  }

  function releaseShapes() {
    for (const shape of shapes.values()) shape.dispose();
    shapes.clear();
  }

  function keyShape(width: number, height: number, cap: boolean) {
    const key = `${width} ${height} ${cap}`;
    const cached = shapes.get(key);
    if (cached) return cached;
    const shape = cap
      ? new RoundedBoxGeometry(
          Math.max(1, width - 7),
          Math.max(1, height - 7),
          4,
          3,
          3,
        )
      : new RoundedBoxGeometry(width, height, 8, 3, 7);
    shapes.set(key, shape);
    return shape;
  }

  function draw() {
    shot = 0;
    if (closed) return;
    clear();
    const report = host.querySelector<HTMLElement>(".scorecard-result");
    if (report) {
      lastFrame = undefined;
      delete host.dataset.scorecardProof;
      reportSurface ??= prepareReportCast(report, renderer, type);
      return;
    }
    const form = host.querySelector<HTMLFormElement>(
      "[data-readiness-personalize]",
    );
    const concealed = tray && !tray.open;
    const controlSelector = form
      ? ".scorecard-open :is(input, select, button)"
      : concealed
        ? ":scope > summary"
        : ":scope > summary, .assessment-body button";
    const controls = Array.from(
      host.querySelectorAll<HTMLElement>(controlSelector),
    );
    reportSurface?.();
    reportSurface = undefined;
    if (!controls.length) {
      delete host.dataset.scorecardProof;
      canvas.remove();
      return;
    }
    const copy = Array.from(
      host.querySelectorAll<HTMLElement>(
        concealed
          ? ":scope > summary"
          : ":scope > summary, :scope > p, .assessment-rail, .assessment-body :is(h3, p, label, button)",
      ),
    );
    const bounds = host.getBoundingClientRect();
    const { width, height } = bounds;
    if (!width || !height) return;
    if (shapeWidth !== width) {
      releaseShapes();
      shapeWidth = width;
    }
    if (tray) {
      const base = new Mesh(keyShape(width, height, false), body);
      base.position.set(width / 2, -height / 2, -14);
      const stock = new Mesh(keyShape(width - 2, height - 2, true), face);
      stock.position.set(width / 2, -height / 2, -9);
      keys.add(base, stock);
    }
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      const x = box.left - bounds.left + box.width / 2;
      const y = bounds.top - box.top - box.height / 2;
      const focused = control === document.activeElement;
      const pressed =
        focused || control.getAttribute("aria-pressed") === "true";
      const frame = keyShape(box.width, box.height, false);
      const panel = keyShape(box.width, box.height, true);
      const base = new Mesh(frame, body);
      base.position.set(x, y, -6);
      const cap = new Mesh(panel, pressed ? selected : face);
      cap.position.set(x, y, -2.8);
      keys.add(base, cap);
      if (!(
        control instanceof HTMLInputElement ||
        control instanceof HTMLSelectElement
      ))
        continue;
      delete control.dataset.castValue;
      if (focused && control instanceof HTMLInputElement) continue;
      const value =
        control instanceof HTMLSelectElement
          ? control.selectedOptions[0]?.label
          : control.value;
      if (!value) continue;
      const style = getComputedStyle(control);
      const meter = document.createElement("span");
      meter.className = "field-lettering";
      meter.setAttribute("aria-hidden", "true");
      meter.textContent = value;
      Object.assign(meter.style, {
        font: style.font,
        left: `${box.left - bounds.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth)}px`,
        top: `${box.top - bounds.top + box.height / 2}px`,
      });
      host.append(meter);
      if (meter.getBoundingClientRect().width > box.width - 34) {
        meter.remove();
        continue;
      }
      fieldMeters.push(meter);
      control.dataset.castValue = "";
      copy.push(meter);
    }
    lettering = type.make(copy, bounds);
    scene.add(lettering.group);
    if (!canvas.isConnected) display.prepend(canvas);
    const ratio = Math.min(
      1.4,
      devicePixelRatio,
      Math.sqrt(900_000 / (width * height)),
    );
    if (lastFrame?.ratio !== ratio) renderer.setPixelRatio(ratio);
    if (lastFrame?.width !== width || lastFrame.height !== height) {
      renderer.setSize(width, height, false);
      camera.right = width;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
    }
    lastFrame = { width, height, ratio };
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
          (node) =>
            node !== canvas &&
            !(node instanceof HTMLElement && node.matches(".field-lettering")),
        ),
      )
    )
      return;
    delete host.dataset.scorecardProof;
    schedule();
  });
  update.observe(host, { childList: true, subtree: Boolean(tray) });
  tray?.addEventListener("toggle", schedule, { signal });
  for (const event of ["focusin", "focusout", "input", "change"])
    host.addEventListener(event, schedule, { signal });

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(shot);
    resize.disconnect();
    update.disconnect();
    delete host.dataset.scorecardProof;
    reportSurface?.();
    canvas.remove();
    clear();
    releaseShapes();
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
