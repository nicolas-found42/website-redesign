import { scrollSceneBy } from "./scene-viewport";
import {
  AmbientLight,
  DirectionalLight,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  Scene,
  type WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { MotionPreference } from "../motion-preference";
import type { openProofType } from "./proof-type";

type FoundryType = Awaited<ReturnType<typeof openProofType>>;

export function prepareReportCast(
  report: HTMLElement,
  renderer: WebGLRenderer,
  type: FoundryType,
  motion: MotionPreference,
) {
  const canvas = renderer.domElement;
  canvas.classList.add("report-cast");
  report.prepend(canvas);
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 0.1, 1000);
  camera.position.z = 200;
  const key = new DirectionalLight(0xffdfac, 2.15);
  key.position.set(320, 520, 420);
  const spill = new DirectionalLight(0xb9e4f6, 1.2);
  spill.position.set(-380, 350, 70);
  scene.add(new AmbientLight(0xf3e7e0, 1.86), key, spill);

  const iron = new MeshStandardMaterial({
    color: 0x263a3a,
    roughness: 0.56,
    metalness: 0.34,
  });
  const stock = new MeshStandardMaterial({
    color: 0xede0c1,
    roughness: 0.86,
  });
  const bronze = new MeshStandardMaterial({
    color: 0xc4a267,
    roughness: 0.57,
    metalness: 0.24,
  });

  const signal = new MeshStandardMaterial({
    color: 0x9d2829,
    roughness: 0.5,
    metalness: 0.18,
  });
  const labelStock = new MeshStandardMaterial({
    color: 0xf0ddba,
    roughness: 0.88,
  });
  const fastener = new CylinderGeometry(2.15, 2.15, 2.4, 12);
  fastener.rotateX(Math.PI / 2);
  const seat = new Matrix4();
  const seated = new WeakSet<HTMLElement>();
  const panelNodes = Array.from(
    report.querySelectorAll<HTMLElement>("[data-report-leaf]"),
  );
  const selector = "h3, h4, h5, p, span, a, button, summary, li";
  const plates = new Map<HTMLElement, ReturnType<typeof createPlate>>();
  let scheduled = 0;
  let width = 0;
  let height = 0;
  let closed = false;
  let anchor: { panel: HTMLElement; through: number } | undefined;
  let viewportWidth = innerWidth;

  function createPlate(panel: HTMLElement, rect: DOMRect) {
    const group = new Group();
    const geometries: (RoundedBoxGeometry | CylinderGeometry)[] = [];
    const add = (
      width: number,
      height: number,
      x: number,
      y: number,
      depth: number,
      material: MeshStandardMaterial,
      z = -9,
    ) => {
      const shape = new RoundedBoxGeometry(width, height, depth, 2, 6);
      const face = new Mesh(shape, material);
      face.position.set(x, y, z);
      geometries.push(shape);
      group.add(face);
    };
    add(rect.width, rect.height, rect.width / 2, -rect.height / 2, 10, iron);
    add(
      Math.max(1, rect.width - 12),
      Math.max(1, rect.height - 12),
      rect.width / 2,
      -rect.height / 2,
      13,
      stock,
    );
    const emboss = (
      element: Element,
      finish: MeshStandardMaterial,
      z: number,
    ) => {
      const box = element.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) return;
      add(
        box.width,
        box.height,
        box.left - rect.left + box.width / 2,
        rect.top - box.top - box.height / 2,
        3,
        finish,
        z,
      );
    };
    for (const item of panel.querySelectorAll(
      ".readiness-warning, .readiness-offer, button",
    ))
      emboss(item, item.matches("button") ? bronze : labelStock, -1.7);
    for (const gauge of panel.querySelectorAll(".readiness-bar")) {
      emboss(gauge, iron, -2.2);
      const indicator = gauge.firstElementChild;
      if (indicator) emboss(indicator, signal, -1.1);
    }
    for (const warning of panel.querySelectorAll(".readiness-warning")) {
      const box = warning.getBoundingClientRect();
      add(
        3.8,
        box.height,
        box.left - rect.left + 2.1,
        rect.top - box.top - box.height / 2,
        3,
        signal,
        -0.8,
      );
    }
    // A bare text-bearing heading or summary is itself the registration surface.
    const descendants = [...panel.querySelectorAll<HTMLElement>(selector)];
    const labels = descendants.length
      ? descendants.filter((child) => {
          const ancestor = child.parentElement?.closest(selector);
          return !ancestor || ancestor === panel || !panel.contains(ancestor);
        })
      : [panel];
    if (panel instanceof HTMLElement && panel.matches("summary")) {
      const marker = new CylinderGeometry(5, 5, 1.2, 3);
      marker.rotateX(Math.PI / 2);
      marker.rotateZ(panel.closest("details")?.open ? Math.PI : -Math.PI / 2);
      const indicator = new Mesh(marker, bronze);
      indicator.position.set(9.5, -rect.height / 2, -1.5);
      geometries.push(marker);
      group.add(indicator);
    }
    const casting = type.make(labels, rect, "a, h3, .readiness-percent");
    const bolts = new InstancedMesh(fastener, bronze, 4);
    const corners = [
      [9, -9],
      [rect.width - 9, -9],
      [9, 9 - rect.height],
      [rect.width - 9, 9 - rect.height],
    ];
    corners.forEach(([x, y], index) =>
      bolts.setMatrixAt(index, seat.makeTranslation(x, y, -1.9)),
    );
    let seating = !seated.has(panel);
    seated.add(panel);
    const start = performance.now();
    group.add(casting.group, bolts);
    scene.add(group);
    return {
      group,
      pose(now: number) {
        const progress =
          seating && !motion.matches
            ? Math.max(0, Math.min(1, (now - start) / 460))
            : 1;
        seating = progress < 1;
        const depth = 1 - (1 - progress) ** 3;
        casting.group.scale.z = 0.38 + 0.62 * depth;
        bolts.position.z = 2.5 * (1 - depth);
        return seating;
      },
      dispose() {
        bolts.dispose();
        group.removeFromParent();
        for (const geometry of geometries) geometry.dispose();
        casting.dispose();
      },
    };
  }

  function invalidate(panel: HTMLElement) {
    delete panel.dataset.reportCast;
    plates.get(panel)?.dispose();
    plates.delete(panel);
  }

  function draw() {
    scheduled = 0;
    if (closed || !report.isConnected) return;
    const readerY = Math.min(innerHeight / 3, 176);
    if (viewportWidth !== innerWidth && anchor) {
      const box = anchor.panel.getBoundingClientRect();
      if (box.height)
        scrollSceneBy({
          top: box.top + anchor.through * box.height - readerY,
          behavior: "instant",
        });
    }
    viewportWidth = innerWidth;
    const viewportTop = Math.max(0, -report.getBoundingClientRect().top);
    canvas.style.top = `${viewportTop}px`;
    const pane = canvas.getBoundingClientRect();
    if (!pane.width || !pane.height) return;
    if (pane.width !== width || pane.height !== height) {
      width = pane.width;
      height = pane.height;
      renderer.setPixelRatio(
        Math.min(
          1.5,
          devicePixelRatio,
          Math.sqrt(1_200_000 / (width * height)),
        ),
      );
      renderer.setSize(width, height, false);
      camera.right = width;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
    }
    const ready: HTMLElement[] = [];
    let seating = false;
    const now = performance.now();
    for (const panel of panelNodes) {
      const folded = panel.closest("details:not([open])");
      if (folded && panel !== folded.querySelector(":scope > summary")) {
        invalidate(panel);
        continue;
      }
      const box = panel.getBoundingClientRect();
      if (
        !box.width ||
        !box.height ||
        box.bottom < pane.top ||
        box.top > pane.bottom
      ) {
        invalidate(panel);
        continue;
      }
      const plate = plates.get(panel) ?? createPlate(panel, box);
      plates.set(panel, plate);
      plate.group.position.set(box.left - pane.left, pane.top - box.top, 0);
      if (plate.pose(now)) seating = true;
      ready.push(panel);
    }
    renderer.render(scene, camera);
    const reading = ready.find(
      (panel) => panel.getBoundingClientRect().bottom >= readerY,
    );
    if (reading) {
      const box = reading.getBoundingClientRect();
      anchor = { panel: reading, through: (readerY - box.top) / box.height };
    } else {
      anchor = undefined;
    }
    ready.forEach((panel) => {
      panel.dataset.reportCast = "";
    });
    report.dataset.reportModeled = "";
    if (seating) schedule();
  }

  function schedule() {
    if (!scheduled && !closed) scheduled = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver((records) => {
    for (const item of records) {
      if (item.target instanceof HTMLElement) invalidate(item.target);
    }
    schedule();
  });
  const content = new MutationObserver((records) => {
    for (const record of records) {
      const element =
        record.target instanceof Element
          ? record.target
          : record.target.parentElement;
      const panel = element?.closest<HTMLElement>("[data-report-leaf]");
      if (panel && report.contains(panel)) invalidate(panel);
      if (element?.matches("details")) {
        const summary = element.querySelector<HTMLElement>(
          ":scope > summary[data-report-leaf]",
        );
        if (summary) invalidate(summary);
      }
    }
    schedule();
  });
  content.observe(report, {
    subtree: true,
    attributes: true,
    attributeFilter: ["open", "disabled"],
    characterData: true,
    childList: true,
  });
  panelNodes.forEach((panel) => observer.observe(panel));
  addEventListener("scroll", schedule, { capture: true, passive: true });
  addEventListener("resize", schedule);
  report.addEventListener("toggle", schedule, true);
  schedule();

  return () => {
    closed = true;
    cancelAnimationFrame(scheduled);
    observer.disconnect();
    content.disconnect();
    removeEventListener("scroll", schedule, true);
    removeEventListener("resize", schedule);
    report.removeEventListener("toggle", schedule, true);
    panelNodes.forEach(invalidate);
    delete report.dataset.reportModeled;
    canvas.classList.remove("report-cast");
    canvas.style.removeProperty("top");
    canvas.remove();
    iron.dispose();
    stock.dispose();
    bronze.dispose();
    signal.dispose();
    labelStock.dispose();
    fastener.dispose();
  };
}
