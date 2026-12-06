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
import { openPortraitRelief } from "./portrait-relief";
import { retainScenePainter } from "./scene-frame";
import { roomDirectory } from "./room-directory";
import { joinSharedHousing } from "./shared-housing";
import { openCastFixture } from "./cast-fixture";
import { releaseModel } from "./model-view";
import type { MotionPreference } from "../motion-preference";

export async function mountCompanyRoom(
  room: HTMLElement,
  signal: AbortSignal,
  motion: MotionPreference,
) {
  const logos = Array.from(
    room.querySelectorAll<HTMLElement>(
      ".company-logos:not([aria-hidden]) .company-logo",
    ),
  );
  const strip = room.querySelector<HTMLElement>(".company-strip");
  const heading = room.querySelector<HTMLElement>(".companies-title");
  const staticView = room.querySelector<HTMLInputElement>(
    "[data-company-static]",
  );
  const staticDirectory =
    room.querySelector<HTMLDetailsElement>(".company-directory");
  if (!strip || !heading || !staticView || !logos.length) return;
  if (motion.matches) room.dataset.companyStill = "";
  const fixture = await openCastFixture("company-register", signal).catch(
    () => undefined,
  );
  if (!fixture) {
    if (!signal.aborted) room.dataset.companyStill = "";
    return;
  }
  const { letters, model } = fixture;
  function release() {
    releaseModel(model.scene);
    letters.dispose();
  }
  if (signal.aborted) {
    release();
    return;
  }
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: "low-power",
    });
  } catch {
    room.dataset.companyStill = "";
    release();
    return;
  }
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.16;
  const canvas = renderer.domElement;
  // Let the room's stylesheet hide the renderer in the still view.
  canvas.style.removeProperty("display");
  canvas.className = "company-room-canvas";
  canvas.setAttribute("aria-hidden", "true");
  room.prepend(canvas);
  const scene = new Scene();
  const housing = joinSharedHousing(room);
  if (!housing) scene.background = new Color(0x25393f);
  else renderer.autoClear = false;
  const camera = new PerspectiveCamera(32, 1, 0.1, 9_000);
  const key = new DirectionalLight(0xffdfbd, 2.62);
  key.position.set(-330, 270, 245);
  const rim = new DirectionalLight(0xb5c9ff, 1.03);
  rim.position.set(360, -55, -75);
  scene.add(new AmbientLight(0xf9e9d8, 1.75), key, rim, model.scene);
  const clip = model.animations[0];
  const mixer = new AnimationMixer(model.scene);
  if (clip) mixer.clipAction(clip).play();
  const cards = new Group();
  scene.add(cards);
  const brass = new MeshStandardMaterial({
    color: 0xa47541,
    metalness: 0.31,
    roughness: 0.52,
  });
  const face = new MeshStandardMaterial({ color: 0xeee1cd, roughness: 0.73 });
  const darkEnamel = new MeshStandardMaterial({
    color: 0x1b2022,
    roughness: 0.68,
  });
  const units = new RoundedBoxGeometry(1, 1, 1, 3, 0.12);
  let directory: Awaited<ReturnType<typeof roomDirectory>> | undefined;
  const stock = logos.map((element) => {
    const plate = new Group();
    const frame = new Mesh(units, brass);
    const inset = new Mesh(units, face);
    plate.add(frame, inset);
    const logoGround = element.querySelector(".company-logo-tile")
      ? new Mesh(units, darkEnamel)
      : undefined;
    if (logoGround) plate.add(logoGround);
    cards.add(plate);
    return {
      element,
      plate,
      frame,
      inset,
      logoGround,
      caption: undefined as ReturnType<typeof letters.make> | undefined,
      profile: undefined as Awaited<ReturnType<typeof openPortraitRelief>>,
    };
  });
  let title: ReturnType<typeof letters.make> | undefined;
  const sign = new Mesh(units, face);
  scene.add(sign);
  let width = 0;
  let height = 0;
  let frame = 0;
  let closed = false;
  let visible = false;
  let dirty = true;
  let distance = 0;
  let lastFrame = 0;
  let drag: { id: number; x: number; y: number; moved: boolean } | undefined;

  function assemble(rect: DOMRect) {
    const window = strip!.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    const scale = Math.max(31, width / 11.7);
    const base = rect.top - window.top - window.height * 0.51;
    model.scene.position.set(width / 2, base, -74);
    model.scene.scale.set(scale, window.height / 2.15, 40);
    const titleRect = heading!.getBoundingClientRect();
    sign.position.set(
      titleRect.left - rect.left + titleRect.width / 2,
      rect.top - titleRect.top - titleRect.height / 2,
      -9,
    );
    sign.scale.set(titleRect.width + 48, titleRect.height + 25, 13);
    title?.dispose();
    title = letters.make([heading!], rect);
    title.group.position.z = 10;
    scene.add(title.group);
    for (const card of stock) {
      const label =
        card.element.querySelector<HTMLElement>(".company-logo-name")!;
      const text = label.getBoundingClientRect();
      card.plate.position.y = base;
      card.frame.position.z = -21;
      card.frame.scale.set(164, 180, 21);
      card.inset.scale.set(151, 163, 14);
      card.inset.position.z = -9;
      card.caption?.dispose();
      card.caption = letters.make(
        [label],
        new DOMRect(text.left, text.top, text.width, text.height),
      );
      card.caption.group.position.set(-text.width / 2, -18, 2);
      card.caption.group.scale.y = Math.min(1, 56 / text.height);
      card.plate.add(card.caption.group);
      if (card.profile) {
        const img = card.element.querySelector("img")!;
        const textureRatio = img.naturalWidth / img.naturalHeight;
        const panelWidth = Math.min(
          card.logoGround ? 100 : 116,
          53 * textureRatio,
        );
        const panelHeight = panelWidth / textureRatio;
        if (card.logoGround) {
          card.logoGround.scale.set(panelWidth + 16, panelHeight + 13, 7);
          card.logoGround.position.set(0, 30, -3);
        }
        card.profile.figure.scale.set(panelWidth, panelHeight, 5);
        card.profile.figure.position.set(0, 30, 3);
        card.plate.add(card.profile.figure);
      }
    }
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.5, Math.sqrt(880_000 / (width * height))),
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
    dirty = false;
  }

  function paint(now: number) {
    frame = 0;
    if (closed || canvas.hidden) return;
    const rect = room.getBoundingClientRect();
    if (!rect.height || !rect.width) return;
    const step = Math.min(0.05, Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    if (dirty) assemble(rect);
    if (!drag?.moved) distance -= step * 27;
    if (clip) mixer.update(step / 2.2);
    const pitch = 181;
    const cycle = pitch * stock.length;
    for (const [index, card] of stock.entries()) {
      const offset = index * pitch + distance;
      const x = (((offset % cycle) + cycle) % cycle) - pitch + width * 0.08;
      card.plate.visible = x > -99 && x < width + 99;
      card.plate.position.x = x;
      card.plate.rotation.y = (x / width - 0.5) * -0.18;
    }
    directory?.draw(width, height);
    housing?.paint(renderer, room, 0, width, height);
    renderer.render(scene, camera);
    directory?.present(width, height);
    const staticDirectoryHadFocus = staticDirectory?.contains(
      document.activeElement,
    );
    room.dataset.companyRoom = "";
    delete room.dataset.companyStill;
    if (staticDirectory?.open) staticDirectory.open = false;
    if (staticDirectoryHadFocus) {
      const latch = room.querySelector<HTMLElement>(
        '[data-world-key="directory"][data-world-visible]',
      );
      (latch ?? staticView)?.focus({ preventScroll: true });
    }
    if (visible) request();
  }

  function request() {
    if (!closed && !canvas.hidden && !frame)
      frame = requestAnimationFrame(paint);
  }
  function redraw() {
    dirty = true;
    request();
  }
  function updateDisplay() {
    const projectedDirectoryHadFocus = room
      .querySelector("[data-world-directory]")
      ?.contains(document.activeElement);
    canvas.hidden = motion.matches || staticView!.checked;
    if (canvas.hidden) {
      room.dataset.companyStill = "";
      delete room.dataset.companyRoom;
      directory?.reset();
      drag = undefined;
      if (projectedDirectoryHadFocus)
        staticDirectory
          ?.querySelector("summary")
          ?.focus({ preventScroll: true });
    }
    lastFrame = performance.now();
    redraw();
  }
  function hold(event: PointerEvent) {
    if (canvas.hidden || !event.isPrimary || event.button !== 0) return;
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
  }
  function pull(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.pointerType === "mouse" && !(event.buttons & 1)) {
      drag = undefined;
      return;
    }
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(x) < 8 || Math.abs(y) > Math.abs(x)) return;
      drag.moved = true;
      strip!.setPointerCapture(event.pointerId);
    }
    distance += x;
    drag.x = event.clientX;
    drag.y = event.clientY;
    request();
  }
  function letGo(event: PointerEvent) {
    if (drag?.id === event.pointerId) drag = undefined;
  }
  const resize = new ResizeObserver(redraw);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  });
  resize.observe(room);
  visibility.observe(room);
  const input = new AbortController();
  const pointerOptions = { signal: input.signal };
  staticView.addEventListener("change", updateDisplay, pointerOptions);
  motion.addEventListener("change", updateDisplay);
  strip.addEventListener("pointerdown", hold, pointerOptions);
  strip.addEventListener("pointermove", pull, pointerOptions);
  strip.addEventListener("lostpointercapture", letGo, pointerOptions);
  window.addEventListener("pointerup", letGo, pointerOptions);
  window.addEventListener("pointercancel", letGo, pointerOptions);
  window.addEventListener(
    "scroll",
    () => {
      const { top, bottom } = room.getBoundingClientRect();
      if (
        (top < innerHeight && bottom > 0) ||
        room.hasAttribute("data-world-open")
      )
        request();
    },
    { ...pointerOptions, passive: true },
  );
  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    resize.disconnect();
    visibility.disconnect();
    input.abort();
    motion.removeEventListener("change", updateDisplay);
    signal.removeEventListener("abort", close);
    canvas.removeEventListener("webglcontextlost", close);
    directory?.dispose();
    for (const card of stock) {
      card.caption?.dispose();
      card.profile?.dispose();
    }
    title?.dispose();
    units.dispose();
    brass.dispose();
    face.dispose();
    darkEnamel.dispose();
    mixer.stopAllAction();
    mixer.uncacheRoot(model.scene);
    housing?.release();
    renderer.dispose();
    canvas.remove();
    room.dataset.companyStill = "";
    delete room.dataset.companyRoom;
    release();
  }
  signal.addEventListener("abort", close, { once: true });
  canvas.addEventListener("webglcontextlost", close, { once: true });
  void roomDirectory(room, scene, camera, request, signal, motion)
    .then((fixture) => {
      if (closed) fixture.dispose();
      else {
        directory = fixture;
        request();
      }
    })
    .catch(() => undefined);
  for (const card of stock) {
    const logo = card.element.querySelector("img");
    if (!logo) continue;
    void openPortraitRelief(logo, signal, true)
      .then((profile) => {
        if (closed) profile?.dispose();
        else {
          card.profile = profile;
          redraw();
        }
      })
      .catch(() => undefined);
  }
  void document.fonts.ready.then(redraw);
  retainScenePainter(canvas, () => {
    cancelAnimationFrame(frame);
    paint(performance.now());
  });
  updateDisplay();
}
