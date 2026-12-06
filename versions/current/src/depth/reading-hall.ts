import {
  AgXToneMapping,
  AmbientLight,
  AnimationMixer,
  BufferGeometry,
  Box3,
  Vector3,
  Color,
  CylinderGeometry,
  PCFShadowMap,
  PointLight,
  DirectionalLight,
  Group,
  Mesh,
  Material,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sitePath } from "../paths";
import type { MotionPreference } from "../motion-preference";
import { openProofType } from "./proof-type";
import { openWorldDirectory } from "./world-directory";
import { openPortraitRelief } from "./portrait-relief";
import { directoryMotion } from "./directory-motion";
import { joinSharedHousing } from "./shared-housing";
import { keepReadingPosition, waitForInquiry } from "./keep-reading-position";
import { retainScenePainter } from "./scene-frame";
import { cabinetMinimumHeight, sceneViewport } from "./scene-viewport";

const typeNodes =
  "h1, h2, h3, h4, p, dt, dd, li:not(:has(a)), figcaption, summary, a";
const radians = Math.PI / 180;

export async function prepareReadingHall(
  hall: HTMLElement,
  signal: AbortSignal,
  motion: MotionPreference,
) {
  const type = await openProofType(0x742831);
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
  renderer.toneMappingExposure = 1.17;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement;
  canvas.className = "reading-hall-canvas";
  canvas.setAttribute("aria-hidden", "true");
  hall.prepend(canvas);

  const scene = new Scene();
  const housing = joinSharedHousing(hall);
  if (!housing) scene.background = new Color(0x25373c);
  else renderer.autoClear = false;
  const camera = new PerspectiveCamera(32);
  const key = new DirectionalLight(0xffeed9, 2.56);
  key.position.set(-530, 710, 320);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.85;
  const spill = new PointLight(0xfcc585, 14500, 1040, 1.42);
  scene.add(key.target, spill);
  scene.add(key, new AmbientLight(0xf7eee6, 1.54));
  const edge = new DirectionalLight(0xabc5ff, 1.04);
  edge.position.set(870, -370, 92);
  scene.add(edge);

  const finish = {
    wall: new MeshStandardMaterial({
      color: 0x25353e,
      roughness: 0.68,
      metalness: 0.27,
    }),
    steel: new MeshStandardMaterial({
      color: 0x293e44,
      roughness: 0.52,
      metalness: 0.42,
    }),
    bronze: new MeshStandardMaterial({
      color: 0xa78756,
      roughness: 0.48,
      metalness: 0.33,
    }),
    stock: new MeshStandardMaterial({ color: 0xf4e5ce, roughness: 0.86 }),
    enamel: new MeshStandardMaterial({ color: 0xf5e7c8, roughness: 0.53 }),
    lacquer: new MeshStandardMaterial({ color: 0x84362f, roughness: 0.41 }),
  };
  const housingShadow = housing
    ? new ShadowMaterial({ color: 0x13212a, opacity: 0.38, depthWrite: false })
    : undefined;
  const machine = hall.dataset.readingMachine;
  const shell = new Group();
  if (!machine || machine === "industry") shell.rotation.z = -Math.PI / 2;
  scene.add(shell);
  type Model = Awaited<ReturnType<GLTFLoader["loadAsync"]>>;
  type Portrait = Awaited<ReturnType<typeof openPortraitRelief>>;
  let animation: Model | undefined;
  let mixer: AnimationMixer | undefined;
  let directory: Awaited<ReturnType<typeof openWorldDirectory>> | undefined;
  const portraits = new Map<HTMLImageElement, Portrait>();
  const nav = hall.querySelector("[data-world-directory]");
  const keys = Array.from(
    nav?.querySelectorAll<HTMLElement>("[data-world-key]") ?? [],
  );
  const progress = directoryMotion(
    hall,
    request,
    () => motion.matches || document.hidden,
  );
  const points = new Box3();
  const projection = new Box3();
  const corner = new Vector3();
  let lastOffset = -1;
  let lastProgress = -1;
  let lastDirectoryVisible = false;

  function pressKey(event: Event) {
    if (!(event.target instanceof Element)) return;
    const key = event.target.closest<HTMLButtonElement>(
      "button[data-world-key]",
    );
    if (key) progress.move(key.dataset.worldKey === "directory", event);
  }

  const geometry: Array<{ dispose(): void }> = [];
  const letters: Array<ReturnType<typeof type.make>> = [];
  const tactile = new Map<HTMLElement, Group>();
  const carriages = new Map<string, Group>();
  let hovered: HTMLElement | undefined;
  let pressed: HTMLElement | undefined;
  let releaseAt = 0;
  const set = new Group();
  scene.add(set);
  let revision = true;
  let frame = 0;
  let covered: { start: number; end: number } | undefined;
  let inView = false;
  let closed = false;
  let awaitingInquiry = false;
  let travelUntil = 0;
  let last = performance.now();
  let previousGate = -1;
  let housingOffset: number | undefined;
  let backing = "";
  let clipSeconds = 0;

  function releaseModel(model: Model) {
    const resources = new Set<{ dispose(): void }>();
    model.scene.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const shape: unknown = part.geometry;
      const finishes: unknown = part.material;
      if (shape instanceof BufferGeometry) resources.add(shape);
      for (const finish of [finishes].flat())
        if (finish instanceof Material) resources.add(finish);
    });
    for (const resource of resources) resource.dispose();
  }

  function cut(
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: keyof typeof finish,
    bevel: number,
  ) {
    const shape = new RoundedBoxGeometry(width, height, depth, 3, bevel);
    const solid = new Mesh(shape, finish[material]);
    solid.position.set(x, y, z);
    solid.receiveShadow = true;
    solid.castShadow = material === "bronze" || material === "lacquer";
    geometry.push(shape);
    set.add(solid);
    return solid;
  }

  function clearLayout() {
    set.clear();
    tactile.clear();
    carriages.clear();
    for (const casting of letters.splice(0)) casting.dispose();
    for (const shape of geometry.splice(0)) shape.dispose();
  }

  function rebuild(rect: DOMRect) {
    const lift = new Map(
      Array.from(carriages, ([id, carriage]) => [id, carriage.position.z]),
    );
    clearLayout();
    const { width, height } = rect;
    if (!housing)
      cut(
        width + 200,
        height + 360,
        30,
        width / 2,
        -height / 2,
        -85,
        "wall",
        7,
      );
    if (housingShadow) {
      const receiver = new PlaneGeometry(width + 200, height + 360);
      const shade = new Mesh(receiver, housingShadow);
      shade.position.set(width / 2, -height / 2, -97);
      shade.receiveShadow = true;
      set.add(shade);
      geometry.push(receiver);
    }
    if (machine !== "scorecard") {
      const assemblySize = Math.min(68, width * 0.082);
      const dockingHeight = width < 560 ? 56 : 0;
      shell.position.set(
        width / 2,
        -Math.max(78, assemblySize * 1.64) - dockingHeight,
        -32,
      );
      const span = 9.05 * assemblySize;
      for (const sign of [-1, 1]) {
        const x = width / 2 + (sign * span) / 2;
        cut(17, 114, 26, x, shell.position.y, -51, "steel", 5);
        cut(
          (width - span) / 2 + 38,
          13,
          19,
          x + (sign * (width - span)) / 4,
          shell.position.y + 31,
          -63,
          "bronze",
          3,
        );
        cut(8, 17, 25, x, shell.position.y + 31, -43, "lacquer", 2.4);
      }
      shell.scale.setScalar(assemblySize);
    }
    const margin = Math.max(
      7,
      Math.min(110, (width - Math.min(1150, width * 0.94)) / 2),
    );
    const bolt = new CylinderGeometry(3.2, 3.2, 4, 12);
    bolt.rotateX(Math.PI / 2);
    geometry.push(bolt);
    for (const x of housing ? [] : [margin * 0.55, width - margin * 0.55]) {
      cut(9, height + 20, 12, x, -height / 2, -15, "bronze", 2.7);
      cut(28, height + 20, 22, x, -height / 2, -40, "steel", 5);
      for (let y = 40; y < height; y += 85) {
        const fastener = new Mesh(bolt, finish.bronze);
        fastener.position.set(x, -y, -8);
        set.add(fastener);
      }
    }
    for (const article of hall.querySelectorAll<HTMLElement>(
      ":scope > article, [data-reading-leaf]",
    )) {
      const box = article.getBoundingClientRect();
      if (!box.height) continue;
      const firstPart = set.children.length;
      const x = box.left - rect.left + box.width / 2;
      const y = rect.top - box.top - box.height / 2;
      cut(box.width + 4, box.height + 10, 25, x, y, -31, "steel", 10);
      cut(box.width - 3, box.height + 1, 15, x, y, -14, "bronze", 7);
      cut(box.width - 10, box.height - 7, 8, x, y, -8, "stock", 5);
      const pull = cut(
        Math.min(46, box.width / 9),
        10,
        10,
        box.right - rect.left - 34,
        y + box.height / 2 - 17,
        -0.2,
        "lacquer",
        4,
      );
      pull.rotation.x = 0.2;
      const heading = article.querySelector<HTMLElement>(".audience-heading");
      if (heading) {
        const stamp = heading.getBoundingClientRect();
        const titleX = stamp.left - rect.left + stamp.width / 2;
        const titleY = rect.top - stamp.top - stamp.height / 2;
        cut(
          stamp.width + 24,
          stamp.height + 28,
          15,
          titleX,
          titleY,
          -6,
          "bronze",
          4.6,
        );
        cut(
          stamp.width + 18,
          stamp.height + 24,
          8,
          titleX,
          titleY,
          2,
          "enamel",
          3.3,
        );
        const signed = type.make(
          heading.querySelectorAll<HTMLElement>("p, h3"),
          rect,
          ".note",
        );
        signed.group.position.z = 6;
        set.add(signed.group);
        letters.push(signed);
      }
      for (const handle of article.querySelectorAll<HTMLElement>(
        "summary, .action, a[download], .reading-jumps a, .opening-links a",
      )) {
        if (
          handle.tagName !== "SUMMARY" &&
          handle.closest("details:not([open])")
        )
          continue;
        const target = handle.getBoundingClientRect();
        if (!target.width || !target.height) continue;
        const body = new Group();
        set.add(body);
        const key = cut(
          heading ? target.width - 17 : target.width + 15,
          heading ? target.height - 18 : target.height + 7,
          5,
          target.left - rect.left + target.width / 2,
          rect.top - target.top - target.height / 2,
          -3.4,
          "bronze",
          3,
        );
        body.add(key);
        const cast = type.make([handle], rect, "summary");
        cast.group.position.z = 4;
        body.add(cast.group);
        letters.push(cast);
        tactile.set(handle, body);
      }
      for (const item of article.querySelectorAll<HTMLElement>(
        ".scope-list > li",
      )) {
        const row = item.getBoundingClientRect();
        if (row.height === 0) continue;
        const stud = new Mesh(bolt, finish.bronze);
        stud.position.set(
          row.left - rect.left - 10,
          rect.top - row.top - 18,
          0.6,
        );
        set.add(stud);
      }
      const visible = Array.from(
        article.querySelectorAll<HTMLElement>(typeNodes),
      ).filter(
        (node) =>
          !tactile.has(node) &&
          !heading?.contains(node) &&
          (node.tagName === "SUMMARY" ||
            !node.closest("details:not([open])")) &&
          !(node.matches("a") && node.closest("p")),
      );
      if (article.matches(typeNodes)) visible.push(article);
      for (const image of article.querySelectorAll<HTMLImageElement>("img")) {
        const surface = portraits.get(image)?.figure;
        if (!surface) continue;
        const art = image.getBoundingClientRect();
        const x = art.left - rect.left + art.width / 2;
        const y = rect.top - art.top - art.height / 2;
        cut(art.width + 13, art.height + 13, 25, x, y, -11, "steel", 10);
        cut(art.width + 8, art.height + 8, 13, x, y, -2.5, "bronze", 5);
        surface.position.set(x, y, 5);
        surface.scale.set(
          art.width,
          art.height,
          Math.min(art.width, art.height),
        );
        image.dataset.reliefPortrait = "";
        set.add(surface);
      }
      const glyphs = type.make(visible, rect, ".note, summary");
      set.add(glyphs.group);
      letters.push(glyphs);
      if (heading && article.id) {
        const carriage = new Group();
        carriage.position.set(x, y, 0);
        for (const part of set.children.slice(firstPart)) {
          part.position.sub(carriage.position);
          carriage.add(part);
        }
        carriage.position.z = lift.get(article.id) ?? 0;
        carriage.rotation.y = carriage.position.z * 0.0009;
        set.add(carriage);
        carriages.set(article.id, carriage);
      }
    }
    const terminal = Array.from(
      hall.querySelectorAll<HTMLElement>(":scope > p, :scope > a"),
    );
    for (const item of terminal) {
      const box = item.getBoundingClientRect();
      if (!box.height) continue;
      cut(
        box.width + 24,
        box.height + 12,
        6,
        box.left - rect.left + box.width / 2,
        rect.top - box.top - box.height / 2,
        -4,
        "stock",
        6,
      );
    }
    const last = type.make(terminal, rect);
    set.add(last.group);
    letters.push(last);
    revision = false;
    covered = undefined;
  }

  function draw(force = false) {
    frame = 0;
    if (closed || awaitingInquiry) return;
    const promoting =
      !hall.hasAttribute("data-hall-live") ||
      (directory && !hall.hasAttribute("data-world-mounted"));
    if (promoting) {
      const waiting = waitForInquiry(hall, signal);
      if (waiting) {
        awaitingInquiry = true;
        void waiting.then(() => {
          awaitingInquiry = false;
          changed();
        });
        return;
      }
    }
    // A compositor scroll or native scroll anchor can land between DOM
    // events. Inspect coverage until the last visible leaf leaves the screen.
    if (inView) request();
    const now = performance.now();
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    const rect = hall.getBoundingClientRect();
    if (
      rect.width < 4 ||
      rect.height < 4 ||
      rect.bottom < -innerHeight ||
      rect.top > 2 * innerHeight
    )
      return;
    const newLayout = revision;
    if (revision) rebuild(rect);
    const y = Math.max(0, -rect.top);
    const full = Math.ceil(Math.min(rect.height, innerHeight * 1.55));
    const bottom = Math.min(rect.height, y + innerHeight);
    const still = motion.matches;
    const gate = still
      ? 0
      : Math.max(
          0,
          Math.min(1, (innerHeight * 0.8 - rect.top) / (innerHeight * 1.16)),
        );
    const moved = Math.abs(gate - previousGate) > 0.017;
    const turning = !still && now < travelUntil && y < 290;
    const resident = covered && y >= covered.start && bottom <= covered.end;
    const start = resident
      ? covered!.start
      : Math.max(0, Math.min(rect.height - full, y - innerHeight * 0.25));
    const activeDirectory = directoryWindow(rect, start, full);
    const openness = progress.progress;
    const directoryVisible = Boolean(
      directory && activeDirectory.height > cabinetMinimumHeight,
    );
    let keyMoving = false;
    for (const [control, casting] of tactile) {
      const lift =
        now < releaseAt && pressed === control
          ? -1.8
          : !still && hovered === control
            ? 6.2
            : 0;
      if (Math.abs(casting.position.z - lift) < 0.08) continue;
      casting.position.z = still
        ? lift
        : casting.position.z +
          (lift - casting.position.z) * Math.min(1, elapsed * 19);
      keyMoving = true;
    }
    let carriageMoving = false;
    const selectedArticle = location.hash.slice(1);
    for (const [id, carriage] of carriages) {
      const raised = id === selectedArticle;
      const target = raised ? 23 : 0;
      const travel = target - carriage.position.z;
      if (Math.abs(travel) < 0.08) continue;
      carriage.position.z = still
        ? target
        : carriage.position.z + travel * Math.min(1, elapsed * 8);
      carriage.rotation.y = carriage.position.z * 0.0009;
      carriageMoving = true;
    }
    const directoryMoved =
      directoryVisible !== lastDirectoryVisible ||
      (directoryVisible &&
        (openness !== lastProgress || (openness > 0 && lastOffset !== y)));
    const housingMoved =
      housing &&
      rect.top !== housingOffset &&
      housing.movingIn(rect.top + start, full);
    if (
      !force &&
      resident &&
      !turning &&
      !moved &&
      !directoryMoved &&
      !keyMoving &&
      !carriageMoving &&
      !housingMoved
    )
      return;
    if (moved) {
      mixer?.setTime(clipSeconds * (gate * 0.82));
      previousGate = gate;
    }
    if (turning) mixer?.update(elapsed);
    const distance = full / (2 * Math.tan((camera.fov * radians) / 2));
    camera.position.set(rect.width / 2, -start - full / 2, distance);
    const center = -start - full / 2;
    key.position.set(rect.width * 0.29, center + full * 0.61, 490);
    key.target.position.set(rect.width * 0.54, center, -8);
    key.shadow.camera.left = -rect.width * 0.83;
    key.shadow.camera.right = rect.width * 0.83;
    key.shadow.camera.top = full * 0.82;
    key.shadow.camera.bottom = -full * 0.82;
    key.shadow.camera.far = 5200;
    key.shadow.camera.updateProjectionMatrix();
    const lampX = machine === "registration" ? 0.82 - gate * 0.34 : 0.74;
    spill.position.set(rect.width * lampX, center + full * 0.24, 102);
    camera.aspect = rect.width / full;
    // The lettering and its plates sit only a few units apart at reading distance.
    camera.near = Math.max(1, distance * 0.55);
    camera.far = distance + 1500;
    camera.updateProjectionMatrix();
    const limit = rect.width < 700 ? 850_000 : 2_200_000;
    const current = `${rect.width} ${full} ${devicePixelRatio}`;
    if (backing !== current) {
      renderer.setPixelRatio(
        Math.min(devicePixelRatio, 1.5, Math.sqrt(limit / (rect.width * full))),
      );
      renderer.setSize(rect.width, full, false);
      backing = current;
    }
    if (
      newLayout ||
      moved ||
      turning ||
      !resident ||
      keyMoving ||
      carriageMoving
    )
      renderer.shadowMap.needsUpdate = true;
    canvas.style.top = `${start}px`;
    canvas.style.height = `${full}px`;
    directory?.draw(
      { width: rect.width, height: directoryVisible ? full : 0 },
      progress.progress,
      {
        y: activeDirectory.offset,
        height: activeDirectory.height,
      },
    );
    camera.updateMatrixWorld();
    housing?.paint(renderer, hall, start, rect.width, full);
    housingOffset = rect.top;
    renderer.render(scene, camera);
    covered = { start, end: start + full };
    if (promoting)
      keepReadingPosition(hall, () => {
        hall.dataset.hallLive = "";
        if (directory) hall.dataset.worldMounted = "";
      });
    if (directory && directoryVisible) {
      for (const control of keys) {
        const item = directory.locate(control.dataset.worldKey!);
        if (!item) {
          delete control.dataset.worldVisible;
          continue;
        }
        const surface = item.children.find(
          (part) => part.userData.hitSurface === true,
        );
        points.setFromObject(surface ?? item);
        projection.makeEmpty();
        for (const x of [points.min.x, points.max.x])
          for (const y of [points.min.y, points.max.y])
            for (const z of [points.min.z, points.max.z])
              projection.expandByPoint(corner.set(x, y, z).project(camera));
        const left = ((projection.min.x + 1) * rect.width) / 2;
        const right = ((projection.max.x + 1) * rect.width) / 2;
        const high = ((1 - projection.max.y) * full) / 2;
        const low = ((1 - projection.min.y) * full) / 2;
        control.style.setProperty("--world-key-left", `${left}px`);
        control.style.setProperty("--world-key-top", `${start + high}px`);
        control.style.setProperty(
          "--world-key-width",
          `${Math.max(44, right - left)}px`,
        );
        control.style.setProperty(
          "--world-key-height",
          `${Math.max(44, low - high)}px`,
        );
        control.dataset.worldVisible = "";
      }
    } else {
      for (const control of keys) delete control.dataset.worldVisible;
    }
    progress.presented(progress.progress);
    lastOffset = y;
    lastProgress = openness;
    lastDirectoryVisible = directoryVisible;
    if (turning || keyMoving || carriageMoving) request();
  }
  function directoryWindow(rect: DOMRect, start: number, band: number) {
    const viewport = sceneViewport()?.getBoundingClientRect();
    const viewportTop = viewport?.top ?? 0;
    const viewportHeight = viewport?.height ?? innerHeight;
    const top = rect.top - viewportTop;
    const exposed =
      Math.min(viewportHeight, rect.bottom - viewportTop) - Math.max(0, top);
    if (progress.progress > 0 && exposed <= cabinetMinimumHeight)
      progress.reset();
    if (progress.progress > 0) {
      const viewportOffset = Math.max(0, -top - start);
      return {
        offset: viewportOffset,
        height: Math.min(band - viewportOffset, exposed),
      };
    }
    // Keep the resting latch fixed to its own wall segment at the entrance.
    return {
      offset: -start,
      height:
        top > -122 && top <= viewportHeight * 0.24
          ? Math.min(band, viewportHeight)
          : 0,
    };
  }
  function request() {
    if (!closed && !awaitingInquiry && !frame)
      frame = requestAnimationFrame(() => draw());
  }
  function changed() {
    revision = true;
    request();
  }
  const resize = new ResizeObserver((entries) => {
    if (entries.some((entry) => entry.target === hall)) changed();
    else request();
  });
  resize.observe(hall);
  resize.observe(document.body);
  const intersection = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) request();
  });
  intersection.observe(hall);
  const opened = () => {
    last = performance.now();
    travelUntil = motion.matches ? 0 : last + 700;
    changed();
  };
  function motionChanged() {
    if (motion.matches) travelUntil = 0;
    request();
  }
  function touch(event: PointerEvent) {
    if (!(event.target instanceof Element)) return;
    const active = event.target.closest<HTMLElement>("a, summary");
    const control = active && tactile.has(active) ? active : undefined;
    if (event.type === "pointerdown") {
      pressed = control;
      releaseAt = performance.now() + 140;
    } else {
      const canHover =
        event.type !== "pointerleave" &&
        event.pointerType !== "touch" &&
        matchMedia("(hover: hover)").matches;
      hovered = canHover ? control : undefined;
    }
    request();
  }
  for (const interaction of [
    "pointermove",
    "pointerdown",
    "pointerleave",
  ] as const)
    hall.addEventListener(interaction, touch, { signal, passive: true });
  hall.addEventListener("toggle", opened, true);
  motion.addEventListener("change", motionChanged);
  nav?.addEventListener("click", pressKey);
  window.addEventListener("scroll", request, { capture: true, passive: true });
  window.addEventListener("resize", changed, { passive: true });
  void document.fonts.ready.then(changed);
  retainScenePainter(canvas, () => {
    cancelAnimationFrame(frame);
    draw(true);
  });
  request();

  function dispose() {
    if (closed) return;
    closed = true;
    signal.removeEventListener("abort", dispose);
    canvas.removeEventListener("webglcontextlost", dispose);
    cancelAnimationFrame(frame);
    resize.disconnect();
    intersection.disconnect();
    hall.removeEventListener("toggle", opened, true);
    motion.removeEventListener("change", motionChanged);
    window.removeEventListener("scroll", request, true);
    window.removeEventListener("resize", changed);
    if (hall.isConnected && hall.hasAttribute("data-hall-live"))
      keepReadingPosition(hall, () => {
        delete hall.dataset.hallLive;
        delete hall.dataset.worldMounted;
      });
    progress.reset();
    directory?.dispose();
    for (const [source, part] of portraits) {
      delete source.dataset.reliefPortrait;
      part?.dispose();
    }
    nav?.removeEventListener("click", pressKey);
    canvas.remove();
    clearLayout();
    type.dispose();
    for (const material of Object.values(finish)) material.dispose();
    mixer?.stopAllAction();
    if (animation) {
      mixer?.uncacheRoot(animation.scene);
      releaseModel(animation);
    }
    key.shadow.dispose();
    housingShadow?.dispose();
    housing?.release();
    renderer.dispose();
  }
  canvas.addEventListener("webglcontextlost", dispose, { once: true });
  signal.addEventListener("abort", dispose, { once: true });

  const modelAsset =
    machine === "audience"
      ? "assets/3d/audience-workbench.glb"
      : machine === "registration"
        ? "assets/3d/registration-bridge.glb"
        : machine === "dispatch" || machine === "catalog"
          ? "assets/3d/dispatch-rack.glb"
          : "assets/3d/archive-machine.glb";
  if (machine !== "scorecard")
    void new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync(sitePath(modelAsset))
      .then((model) => {
        if (closed) {
          releaseModel(model);
          return;
        }
        animation = model;
        model.scene.traverse((part) => {
          if (!(part instanceof Mesh)) return;
          part.castShadow = true;
          part.receiveShadow = true;
        });
        shell.add(model.scene);
        const clip = model.animations[0];
        if (clip) {
          clipSeconds = clip.duration;
          mixer = new AnimationMixer(model.scene);
          mixer.clipAction(clip).play();
          previousGate = -1;
        }
        changed();
      })
      .catch(() => undefined);

  for (const source of hall.querySelectorAll<HTMLImageElement>("figure img")) {
    void openPortraitRelief(source, signal)
      .then((part) => {
        if (!part) return;
        if (closed) {
          part.dispose();
          return;
        }
        portraits.set(source, part);
        changed();
      })
      .catch(() => undefined);
  }

  if (nav)
    void openWorldDirectory(scene, camera, signal)
      .then((fixture) => {
        if (closed) {
          fixture.dispose();
          return;
        }
        directory = fixture;
        changed();
      })
      .catch(() => undefined);
}
