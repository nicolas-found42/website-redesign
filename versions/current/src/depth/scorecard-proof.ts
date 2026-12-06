import {
  AgXToneMapping,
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
import type { MotionPreference } from "../motion-preference";
import { scorecardQuestions } from "../readiness-content";
import { openProofType } from "./proof-type";
import { prepareReportCast } from "./report-cast";

export async function prepareScorecardProof(
  host: HTMLElement,
  signal: AbortSignal,
  motion: MotionPreference,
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
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.16;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "scorecard-cast";
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 1800);
  camera.position.z = 420;
  const scene = new Scene();
  const keys = new Group();
  const fieldMeters: HTMLSpanElement[] = [];
  const keyCaps = new Map<HTMLElement, Mesh>();
  const shapes = new Map<string, RoundedBoxGeometry>();
  const side = new DirectionalLight(0xffecd6, 2.6);
  side.position.set(210, 300, 219);
  scene.add(keys, new AmbientLight(0xfff3e7, 1.7), side);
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
  const signalRed = new MeshStandardMaterial({
    color: 0x923a30,
    roughness: 0.32,
    metalness: 0.16,
  });
  let lettering: ReturnType<typeof type.make> | undefined;
  let indexPosition = 0;
  let transportFrame = 0;
  let keyFrame = 0;
  let underPointer: HTMLElement | undefined;
  let sprung: HTMLElement | undefined;
  let shot = 0;
  let reportSurface: ReturnType<typeof prepareReportCast> | undefined;
  let lastFrame: { width: number; height: number; ratio: number } | undefined;
  let shapeWidth = 0;
  let closed = false;
  const tray = host instanceof HTMLDetailsElement ? host : undefined;
  const display = tray?.querySelector("summary") ?? host;

  function clear() {
    cancelAnimationFrame(transportFrame);
    cancelAnimationFrame(keyFrame);
    keyFrame = 0;
    keyCaps.clear();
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
      reportSurface ??= prepareReportCast(report, renderer, type, motion);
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
    const base = new Mesh(keyShape(width, height, false), body);
    base.position.set(width / 2, -height / 2, -14);
    const stock = new Mesh(keyShape(width - 7, height - 7, true), face);
    stock.position.set(width / 2, -height / 2, -9);
    keys.add(base, stock);

    const progress = !tray && host.querySelector(".assessment-rail");
    if (progress) {
      const rail = progress.getBoundingClientRect();
      const y = bounds.top - rail.bottom + 7;
      const inset = 17;
      const trackWidth = width - inset * 2;
      const groove = new Mesh(keyShape(trackWidth, 7, false), body);
      groove.position.set(width / 2, y, -4);
      keys.add(groove);
      const stepCount = scorecardQuestions.length;
      for (let tooth = 0; tooth < stepCount; tooth++) {
        const mark = new Mesh(keyShape(2, 6, false), selected);
        mark.position.set(
          inset + ((tooth + 0.5) * trackWidth) / stepCount,
          y,
          -1.2,
        );
        keys.add(mark);
      }
      const marker = new Mesh(keyShape(14, 9, false), signalRed);
      const destination = Math.min(
        stepCount - 1,
        Number(host.dataset.scorecardStep ?? 0),
      );
      if (motion.matches) indexPosition = destination;
      const origin = indexPosition;
      const start = performance.now();
      function advance(now: number) {
        const fraction = motion.matches ? 1 : Math.min(1, (now - start) / 310);
        indexPosition =
          origin + (destination - origin) * (1 - (1 - fraction) ** 3);
        marker.position.set(
          inset + ((indexPosition + 0.5) * trackWidth) / stepCount,
          y,
          0,
        );
        if (fraction < 1) transportFrame = requestAnimationFrame(advance);
        if (lastFrame) renderer.render(scene, camera);
      }
      marker.position.set(
        inset + ((origin + 0.5) * trackWidth) / stepCount,
        y,
        0,
      );
      keys.add(marker);
      if (origin !== destination)
        transportFrame = requestAnimationFrame(advance);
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
      keyCaps.set(control, cap);
      if (control instanceof HTMLSelectElement) {
        for (const sign of [-1, 1]) {
          const mark = new Mesh(keyShape(2.5, 8, false), body);
          mark.position.set(x + box.width / 2 - 18 + sign * 2.2, y, 0.6);
          mark.rotation.z = (-sign * Math.PI) / 4;
          keys.add(mark);
        }
      }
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
      const insets =
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
      if (meter.getBoundingClientRect().width > box.width - insets - 2) {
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

  function moveKeys() {
    keyFrame = 0;
    if (closed || !lastFrame) return;
    let moving = false;
    for (const [control, cap] of keyCaps) {
      const rest =
        control === sprung
          ? -4.5
          : !motion.matches && control === underPointer
            ? -0.9
            : -2.8;
      const gap = rest - cap.position.z;
      if (Math.abs(gap) < 0.04) continue;
      cap.position.z = motion.matches ? rest : cap.position.z + gap * 0.37;
      moving = true;
    }
    if (moving) {
      renderer.render(scene, camera);
      if (!motion.matches) keyFrame = requestAnimationFrame(moveKeys);
    }
  }

  function touchKey(event: PointerEvent) {
    const control =
      event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>("button, input, select, summary")
        : null;
    if (event.type === "pointerdown") sprung = control ?? undefined;
    else if (event.type !== "pointermove") sprung = undefined;
    const canHover =
      event.type !== "pointerleave" &&
      event.type !== "pointercancel" &&
      event.pointerType !== "touch" &&
      matchMedia("(hover: hover)").matches;
    underPointer = canHover ? (control ?? undefined) : undefined;
    if (!keyFrame && keyCaps.size) keyFrame = requestAnimationFrame(moveKeys);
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
    if (!lastFrame) {
      schedule();
      return;
    }
    cancelAnimationFrame(shot);
    draw();
  });
  update.observe(host, { childList: true, subtree: Boolean(tray) });
  tray?.addEventListener("toggle", schedule, { signal });
  for (const event of ["focusin", "focusout", "input", "change"])
    host.addEventListener(event, schedule, { signal });
  for (const event of [
    "pointermove",
    "pointerdown",
    "pointerup",
    "pointercancel",
    "pointerleave",
  ] as const)
    host.addEventListener(event, touchKey, { signal, passive: true });
  motion.addEventListener("change", schedule);

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(shot);
    resize.disconnect();
    update.disconnect();
    motion.removeEventListener("change", schedule);
    delete host.dataset.scorecardProof;
    reportSurface?.();
    canvas.remove();
    clear();
    releaseShapes();
    body.dispose();
    face.dispose();
    selected.dispose();
    signalRed.dispose();
    type.dispose();
    renderer.dispose();
  }

  canvas.addEventListener("webglcontextlost", close, { once: true });
  signal.addEventListener("abort", close, { once: true });
  schedule();
}
