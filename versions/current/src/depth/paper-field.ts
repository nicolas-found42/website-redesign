import {
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  TorusGeometry,
  TorusKnotGeometry,
  Vector3,
} from "three";
import type { DepthScene } from "./stage";

/**
 * The hero's depth field: a cloud of working cards — paper, with ink edges and
 * a few signal-red ones — around a slow strand-red plait knot, echoing the
 * drawings' card-and-outline language one layer deeper than the page.
 *
 * It answers the pointer the way the flagship drawings do (a lean toward the
 * cursor, fine pointers only), can be spun by dragging empty hero space, and
 * rises away and fades as the opening scrolls off. None of it is content:
 * the host stays empty until script and WebGL both arrive, and the canvas is
 * aria-hidden decoration behind the text.
 *
 * Every transform is a function of elapsed time, so a paused visitor, a
 * reduced-motion visitor and a finished frame all share one settled state.
 */

/** Deterministic layout: the field reads the same on every visit. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PAPER_TONES = [0xfaf9f6, 0xf1eee6, 0xe9e5da] as const;
const INK = 0x20201f;
const STRAND_RED = 0xc42323;

const CARDS = 46;
const RED_CARDS = 4;
/** The pose a reduced-motion visitor gets: a finished, balanced composition. */
const STILL_POSE = 3.7;

type Card = {
  position: Vector3;
  scale: Vector3;
  tilt: { x: number; y: number; z: number };
  spin: { x: number; y: number };
  bob: number;
  bobAmp: number;
  red: boolean;
};

/* Frame-loop scratch objects: the render loop allocates nothing per frame. */
const helper = new Object3D();
const backing = new Object3D();
const quaternion = new Quaternion();
const offset = new Vector3();
const tone = new Color();

export function createPaperField(section: HTMLElement): DepthScene {
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 60);
  camera.position.set(2.2, 0.9, 10.5);

  const field = new Group();
  field.position.set(3.2, 0.5, 0);
  scene.add(field);

  scene.add(new HemisphereLight(0xfffdf8, 0xe9e5da, 1.35));
  const key = new DirectionalLight(0xfffdf8, 1.1);
  key.position.set(-3, 5, 6);
  scene.add(key);

  const ink = new MeshBasicMaterial({ color: INK });
  const red = new MeshBasicMaterial({ color: STRAND_RED });

  /* ── The cards: one instanced mesh of paper, one instanced ink backing ── */
  const rng = mulberry32(42);
  const cards: Card[] = [];
  for (let i = 0; i < CARDS; i += 1) {
    // Most cards cluster right of the reading column; a few paper strays
    // drift wider. Red is reserved for the cluster, never behind the copy.
    const clustered = i < CARDS - RED_CARDS * 2 || rng() < 0.5;
    const inCopyZone = !clustered;
    const width = clustered ? 0.34 + rng() * 0.3 : 0.24 + rng() * 0.22;
    cards.push({
      position: new Vector3(
        clustered
          ? MathUtils.lerp(-0.5, 6.5, rng())
          : MathUtils.lerp(-9.5, 8.5, rng()),
        MathUtils.lerp(-3.2, 3.8, rng()),
        clustered
          ? MathUtils.lerp(-5.5, 1.5, rng())
          : MathUtils.lerp(-8, 3, rng()),
      ),
      scale: new Vector3(
        inCopyZone ? width * 0.8 : width,
        0.012,
        width * (1.25 + rng() * 0.2),
      ),
      tilt: {
        x: MathUtils.lerp(-0.5, 0.5, rng()),
        y: MathUtils.lerp(-Math.PI, Math.PI, rng()),
        z: MathUtils.lerp(-0.24, 0.24, rng()),
      },
      spin: {
        x: MathUtils.lerp(0.02, 0.1, rng()) * (rng() > 0.5 ? 1 : -1),
        y: MathUtils.lerp(0.03, 0.14, rng()) * (rng() > 0.5 ? 1 : -1),
      },
      bob: rng() * Math.PI * 2,
      bobAmp: 0.14 + rng() * 0.2,
      red: !clustered ? false : i >= CARDS - RED_CARDS,
    });
  }

  const cardMesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    // White multiplies the per-instance colours, so the tones stay true.
    new MeshLambertMaterial({ color: 0xffffff }),
    CARDS,
  );
  cardMesh.frustumCulled = false;
  const backingMesh = new InstancedMesh(new BoxGeometry(1, 1, 1), ink, CARDS);
  backingMesh.frustumCulled = false;
  for (let i = 0; i < CARDS; i += 1) {
    const card = cards[i];
    tone.setHex(card.red ? STRAND_RED : PAPER_TONES[i % PAPER_TONES.length]);
    cardMesh.setColorAt(i, tone);
  }

  /* ── The plait knot and its quiet orbit lines ── */
  const knot = new Mesh(new TorusKnotGeometry(2.1, 0.13, 120, 12), red);
  knot.position.set(1.4, 0.3, -2.4);
  knot.rotation.set(0.7, 0.4, 0);
  field.add(knot);
  const orbit = new Mesh(
    new TorusGeometry(3.3, 0.014, 6, 120),
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.32 }),
  );
  orbit.position.copy(knot.position);
  orbit.rotation.set(Math.PI / 2.1, 0.3, 0);
  field.add(orbit);
  const orbitInner = new Mesh(
    new TorusGeometry(1.4, 0.012, 6, 90),
    new MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.24 }),
  );
  orbitInner.position.set(-2.5, 1.6, -4.5);
  orbitInner.rotation.set(1.2, 0.5, 0.2);
  field.add(orbitInner);

  field.add(cardMesh, backingMesh);
  // Everything this scene allocated, for disposal without a typed traverse.
  const meshes: Mesh[] = [cardMesh, backingMesh, knot, orbit, orbitInner];

  /* ── Pointer lean and drag spin, fine pointers only ── */
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const lean = { x: 0, y: 0 };
  const leanTarget = { x: 0, y: 0 };
  const spin = { x: 0, y: 0 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  /** How far the opening has scrolled away: 0 at rest, past 1 when gone. */
  let progress = 0;
  let fade = 1;

  const onInteractive = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(target.closest("a, button, p, h1, h2, h3, figure, blockquote"));

  const onPointerMove = (event: PointerEvent) => {
    if (!fine.matches || dragging) return;
    const box = section.getBoundingClientRect();
    leanTarget.y = ((event.clientX - box.left) / box.width - 0.5) * 0.16;
    leanTarget.x = ((event.clientY - box.top) / box.height - 0.5) * 0.1;
  };
  const onPointerLeave = () => {
    leanTarget.x = 0;
    leanTarget.y = 0;
  };
  const onPointerDown = (event: PointerEvent) => {
    if (!fine.matches || onInteractive(event.target)) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onDragMove = (event: PointerEvent) => {
    if (!dragging) return;
    spin.y += (event.clientX - lastX) * 0.00035;
    spin.x += (event.clientY - lastY) * 0.00022;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerUp = () => {
    dragging = false;
  };
  const readProgress = () => {
    const top = section.getBoundingClientRect().top;
    progress = Math.min(
      Math.max(-top / Math.max(section.offsetHeight, 1), 0),
      1.15,
    );
  };

  const onWindowPointerUp = () => {
    dragging = false;
  };
  section.addEventListener("pointermove", onPointerMove);
  section.addEventListener("pointerleave", onPointerLeave);
  section.addEventListener("pointerdown", onPointerDown);
  section.addEventListener("pointermove", onDragMove);
  section.addEventListener("pointerup", onPointerUp);
  section.addEventListener("pointercancel", onPointerUp);
  addEventListener("pointerup", onWindowPointerUp);
  addEventListener("pointercancel", onWindowPointerUp);
  addEventListener("scroll", readProgress, { passive: true });

  function compose(elapsed: number) {
    cards.forEach((card, i) => {
      helper.position.copy(card.position);
      helper.position.y += Math.sin(elapsed * 0.6 + card.bob) * card.bobAmp;
      helper.rotation.set(
        card.tilt.x + elapsed * card.spin.x,
        card.tilt.y + elapsed * card.spin.y,
        card.tilt.z,
      );
      helper.scale.copy(card.scale);
      helper.updateMatrix();
      cardMesh.setMatrixAt(i, helper.matrix);
      // The ink backing is the card's silhouette: a hair larger, behind.
      quaternion.setFromEuler(helper.rotation);
      backing.position.copy(helper.position);
      offset.set(0, 0, -0.014).applyQuaternion(quaternion);
      backing.position.add(offset);
      backing.rotation.copy(helper.rotation);
      backing.scale.set(card.scale.x * 1.07, 0.012, card.scale.z * 1.09);
      backing.updateMatrix();
      backingMesh.setMatrixAt(i, backing.matrix);
    });
    cardMesh.instanceMatrix.needsUpdate = true;
    backingMesh.instanceMatrix.needsUpdate = true;
    field.rotation.x = lean.x + spin.x + progress * 0.35;
    field.rotation.y = lean.y + spin.y;
    field.position.y = 0.5 + progress * 2.6;
    knot.rotation.z = elapsed * 0.12;
    orbit.rotation.z = -elapsed * 0.05;
    orbitInner.rotation.x = 1.2 + elapsed * 0.04;
    fade = Math.max(0, 1 - progress * 1.25);
  }

  return {
    scene,
    camera,
    get fade() {
      return fade;
    },
    update(elapsed) {
      lean.x += (leanTarget.x - lean.x) * 0.08;
      lean.y += (leanTarget.y - lean.y) * 0.08;
      spin.x *= 0.94;
      spin.y *= 0.94;
      compose(elapsed);
    },
    still() {
      leanTarget.x = 0;
      leanTarget.y = 0;
      lean.x = 0;
      lean.y = 0;
      spin.x = 0;
      spin.y = 0;
      progress = 0;
      compose(STILL_POSE);
    },
    dispose() {
      section.removeEventListener("pointermove", onPointerMove);
      section.removeEventListener("pointerleave", onPointerLeave);
      section.removeEventListener("pointerdown", onPointerDown);
      section.removeEventListener("pointermove", onDragMove);
      section.removeEventListener("pointerup", onPointerUp);
      section.removeEventListener("pointercancel", onPointerUp);
      removeEventListener("pointerup", onWindowPointerUp);
      removeEventListener("pointercancel", onWindowPointerUp);
      removeEventListener("scroll", readProgress);
      meshes.forEach((mesh) => {
        mesh.geometry.dispose();
        const materials = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        materials.forEach((material) => material.dispose());
      });
    },
  };
}
