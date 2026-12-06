import {
  AgXToneMapping,
  AmbientLight,
  AnimationMixer,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { MotionPreference } from "../motion-preference";
import { roomDirectory } from "./room-directory";
import { openCastFixture } from "./cast-fixture";
import { releaseModel } from "./model-view";
import { openPortraitRelief } from "./portrait-relief";
import { retainScenePainter } from "./scene-frame";

export async function mountTestimonialRoom(
  room: HTMLElement,
  signal: AbortSignal,
  motion: MotionPreference,
) {
  const { letters: type, model } = await openCastFixture(
    "testimonial-carousel",
    signal,
  );
  function release() {
    releaseModel(model.scene);
    type.dispose();
  }
  if (signal.aborted) {
    release();
    return;
  }
  const track = room.querySelector<HTMLElement>("[data-testimonial-track]");
  const heading = room.querySelector<HTMLElement>(".section-head");
  const cards = Array.from(
    room.querySelectorAll<HTMLElement>(".testimonial-card"),
  );
  if (!track || !heading || !cards.length) {
    release();
    return;
  }
  const modelClip = model.animations[0];
  const mixer = new AnimationMixer(model.scene);
  const wheel = model.scene.getObjectByName("Five-position_carrier");
  const leaves = model.scene.children.flatMap((object) => {
    const nodes: Group[] = [];
    object.traverse((node) => {
      if (node.name.startsWith("Testimonial_leaf")) nodes.push(node as Group);
    });
    return nodes;
  });
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: "low-power",
    });
  } catch {
    release();
    return;
  }
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.23;
  const canvas = renderer.domElement;
  canvas.className = "testimonial-room-canvas";
  canvas.setAttribute("aria-hidden", "true");
  room.prepend(canvas);
  const scene = new Scene();
  scene.background = new Color(0x24383f);
  const camera = new PerspectiveCamera(32, 1, 0.1, 12_000);
  let directory: Awaited<ReturnType<typeof roomDirectory>> | undefined;
  scene.add(new AmbientLight(0xffefe0, 2.0));
  const practical = new DirectionalLight(0xffdfb7, 2.75);
  practical.position.set(-200, 185, 230);
  scene.add(practical);
  const edge = new DirectionalLight(0xadc9f1, 1.0);
  edge.position.set(380, -110, -55);
  scene.add(edge);
  const fixture = new Group();
  fixture.add(model.scene);
  scene.add(fixture);
  const castKeys = new Group();
  scene.add(castKeys);
  const metal = new MeshStandardMaterial({
    color: 0xb58246,
    metalness: 0.29,
    roughness: 0.44,
  });
  const sign = new MeshStandardMaterial({ color: 0xf0dfbd, roughness: 0.63 });
  const surfaces: RoundedBoxGeometry[] = [];
  let lettering: ReturnType<typeof type.make> | undefined;
  const reliefs = new Map<
    HTMLImageElement,
    NonNullable<Awaited<ReturnType<typeof openPortraitRelief>>>
  >();
  let contents: ReturnType<typeof type.make> | undefined;
  const interval = (2 * Math.PI) / cards.length;
  let selected = Number(room.dataset.testimonialIndex ?? 0);
  let startAngle = selected * interval;
  let desired = startAngle;
  let angle = startAngle;
  let startMove = 0;
  let frame = 0;
  let needsLayout = true;
  let closed = false;
  const travel = 720;
  const nav = Array.from(
    heading.querySelectorAll<HTMLElement>("button, [data-testimonial-count]"),
  );

  if (modelClip) mixer.clipAction(modelClip).play();

  function box(
    width: number,
    height: number,
    x: number,
    y: number,
    surface: MeshStandardMaterial,
  ) {
    const geometry = new RoundedBoxGeometry(width, height, 10, 3, 4);
    const housing = new Mesh(geometry, surface);
    housing.position.set(x, y, surface === metal ? 3 : -4);
    castKeys.add(housing);
    surfaces.push(geometry);
  }

  function draw(now = performance.now()) {
    frame = 0;
    if (closed) return;
    const roomRect = room.getBoundingClientRect();
    if (!roomRect.height || !roomRect.width) return;
    const phase =
      startMove && !motion.matches
        ? Math.min(1, (now - startMove) / travel)
        : 1;
    const working = phase < 1;
    if (!working) startMove = 0;
    const eased = phase ** 2 * (3 - 2 * phase);
    angle = startAngle + (desired - startAngle) * eased;
    if (modelClip) mixer.setTime(modelClip.duration * (0.18 + phase * 0.56));
    if (wheel) wheel.rotation.x = angle;
    for (const leaf of leaves) leaf.rotation.x = -angle;

    if (needsLayout) {
      needsLayout = false;
      const width = roomRect.width;
      const height = roomRect.height;
      const view = track!.getBoundingClientRect();
      const faceWidth = view.width;
      const faceHeight = view.height;
      const depth = Math.max(22, faceWidth * 0.11);
      fixture.scale.set(faceWidth / 6, faceHeight / 1.63, depth);
      fixture.position.set(
        view.left - roomRect.left + faceWidth / 2,
        roomRect.top - view.top - faceHeight / 2 + 0.13 * fixture.scale.y,
        -depth * 1.75,
      );
      for (const surface of surfaces.splice(0)) surface.dispose();
      lettering?.dispose();
      contents?.dispose();
      castKeys.clear();
      const title = heading!.getBoundingClientRect();
      box(
        title.width + 10,
        title.height + 22,
        title.left - roomRect.left + title.width / 2,
        roomRect.top - title.top - title.height / 2,
        sign,
      );
      for (const key of nav.filter(
        (node) => node instanceof HTMLButtonElement,
      )) {
        const bounds = key.getBoundingClientRect();
        box(
          bounds.width,
          bounds.height,
          bounds.left - roomRect.left + bounds.width / 2,
          roomRect.top - bounds.top - bounds.height / 2,
          metal,
        );
      }
      lettering = type.make(
        heading!.querySelectorAll<HTMLElement>(
          "p, h2, button, [data-testimonial-count]",
        ),
        roomRect,
        ".note",
      );
      lettering.group.position.z = 10;
      castKeys.add(lettering.group);
      contents = type.make(
        cards[selected].querySelectorAll<HTMLElement>(
          "blockquote p, figcaption strong, figcaption span > span, figcaption small",
        ),
        roomRect,
      );
      contents.group.position.z = 17;
      const source =
        cards[selected].querySelector<HTMLImageElement>("figcaption img");
      const profile = source && reliefs.get(source);
      if (source && profile) {
        const portrait = source.getBoundingClientRect();
        profile.figure.scale.set(portrait.width, portrait.height, 18);
        profile.figure.position.set(
          portrait.left - roomRect.left + portrait.width / 2,
          roomRect.top - portrait.top - portrait.height / 2,
          0,
        );
        contents.group.add(profile.figure);
      }
      castKeys.add(contents.group);
      renderer.setPixelRatio(
        Math.min(
          devicePixelRatio,
          1.5,
          Math.sqrt(1_500_000 / (width * height)),
        ),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(
        width / 2,
        -height / 2,
        height / (2 * Math.tan((camera.fov * Math.PI) / 360)),
      );
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    }
    if (contents) contents.group.visible = !working;
    directory?.draw(roomRect.width, roomRect.height);
    renderer.render(scene, camera);
    directory?.present(roomRect.width, roomRect.height);
    room.dataset.testimonialSeated = working ? "no" : "yes";
    if (working) request();
  }

  function request() {
    if (!closed && !frame) frame = requestAnimationFrame(draw);
  }
  function invalidate() {
    needsLayout = true;
    request();
  }
  function scroll() {
    const { top, bottom } = room.getBoundingClientRect();
    if (
      (top < innerHeight && bottom > 0) ||
      room.hasAttribute("data-world-open") ||
      room.hasAttribute("data-world-moving")
    )
      request();
  }
  function select(event: Event) {
    if (!(event instanceof CustomEvent) || typeof event.detail !== "number")
      return;
    const next = event.detail;
    const delta = (next - selected + cards.length) % cards.length;
    if (!delta) return;
    selected = next;
    startAngle = angle;
    desired += (delta === 1 ? 1 : -1) * interval;
    if (!motion.matches) {
      startMove = performance.now();
      room.dataset.testimonialSeated = "no";
    }
    invalidate();
  }
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    room.removeEventListener("testimonialchange", select);
    window.removeEventListener("scroll", scroll, true);
    signal.removeEventListener("abort", close);
    canvas.removeEventListener("webglcontextlost", close);
    directory?.dispose();
    delete room.dataset.testimonialWorld;
    delete room.dataset.testimonialSeated;
    lettering?.dispose();
    contents?.dispose();
    for (const geometry of surfaces) geometry.dispose();
    for (const relief of reliefs.values()) relief.dispose();
    metal.dispose();
    sign.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(model.scene);
    renderer.dispose();
    canvas.remove();
    release();
  }
  const observer = new ResizeObserver(invalidate);
  observer.observe(room);
  room.addEventListener("testimonialchange", select);
  window.addEventListener("scroll", scroll, { capture: true, passive: true });
  void roomDirectory(room, scene, camera, request, signal, motion)
    .then((fixture) => {
      if (closed) fixture.dispose();
      else {
        directory = fixture;
        request();
      }
    })
    .catch(() => undefined);
  canvas.addEventListener("webglcontextlost", close, { once: true });
  signal.addEventListener("abort", close, { once: true });
  room.dataset.testimonialWorld = "";
  for (const source of room.querySelectorAll<HTMLImageElement>(
    "figcaption img",
  )) {
    void openPortraitRelief(source, signal)
      .then((profile) => {
        if (!profile) return;
        if (closed) profile.dispose();
        else {
          reliefs.set(source, profile);
          invalidate();
        }
      })
      .catch(() => undefined);
  }
  void document.fonts.ready.then(invalidate);
  retainScenePainter(canvas, () => {
    cancelAnimationFrame(frame);
    draw();
  });
  draw();
}
