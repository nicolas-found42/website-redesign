import { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import type { MotionPreference } from "../motion-preference";

/**
 * The host every depth scene lives in.
 *
 * A stage owns the WebGL canvas and its lifecycle — sizing, visibility, the
 * render loop and disposal — and nothing else. The scene it builds owns the
 * world: what is drawn and how it answers the pointer. The page's motion
 * preference runs the loop: with motion reduced the scene is asked for its
 * complete still composition once, and the loop stays stopped.
 */

/** What a depth scene hands back to its stage. */
export type DepthScene = {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  /**
   * 1 when the world is fully present, easing to 0 as its host scrolls away;
   * the stage paints it onto the canvas after every render.
   */
  readonly fade: number;
  /** Advance the world: `elapsed` in seconds since mount, `delta` this frame. */
  update(elapsed: number, delta: number): void;
  /** Settle into the complete still composition, nothing left running. */
  still(): void;
  dispose(): void;
};

export type DepthStage = {
  /** Render one frame of the current world without starting the loop. */
  renderOnce(): void;
  dispose(): void;
};

/** Above this the extra pixels buy nothing visible on a paper background. */
const MAX_PIXEL_RATIO = 1.75;

export function createDepthStage(
  host: HTMLElement,
  motionPreference: MotionPreference,
  makeScene: () => DepthScene,
): DepthStage {
  const renderer = new WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.domElement.className = "depth-canvas";
  // The canvas is a picture, not a control; the page's own pointers stay live.
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.append(renderer.domElement);

  const scene = makeScene();
  const resize = () => {
    const { width, height } = host.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    scene.camera.aspect = width / height;
    scene.camera.updateProjectionMatrix();
  };

  let visible = false;
  let frame = 0;
  let last = 0;
  const running = () =>
    visible && !document.hidden && !motionPreference.matches;

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const delta = Math.min((now - last) / 1000, 0.05);
    last = now;
    scene.update(now / 1000, delta);
    renderer.render(scene.scene, scene.camera);
    applyFade();
  };
  /** The scene owns how present it is; the stage only paints that value. */
  const applyFade = () => {
    renderer.domElement.style.opacity = scene.fade.toFixed(3);
  };
  const stop = () => {
    if (!frame) return;
    cancelAnimationFrame(frame);
    frame = 0;
  };
  const sync = () => {
    if (!running()) {
      stop();
      return;
    }
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      sync();
    },
    { threshold: 0.05 },
  );
  observer.observe(host);
  const measure = new ResizeObserver(() => {
    resize();
    if (!running()) renderOnce();
  });
  measure.observe(host);
  const onVisibility = () => sync();
  const onPreference = () => {
    if (motionPreference.matches) {
      stop();
      scene.still();
      renderOnce();
    } else {
      sync();
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  motionPreference.addEventListener("change", onPreference);

  function renderOnce() {
    renderer.render(scene.scene, scene.camera);
    applyFade();
  }

  resize();
  // A reduced-motion visitor still gets the finished picture — once, still.
  if (motionPreference.matches) {
    scene.still();
    renderOnce();
  }

  return {
    renderOnce,
    dispose() {
      stop();
      observer.disconnect();
      measure.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motionPreference.removeEventListener("change", onPreference);
      scene.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
