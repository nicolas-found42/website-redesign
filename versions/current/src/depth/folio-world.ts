import {
  AgXToneMapping,
  AmbientLight,
  DirectionalLight,
  OrthographicCamera,
  PCFShadowMap,
  Scene,
  WebGLRenderer,
} from "three";
import { sitePath } from "../paths";
import type { PageMotion } from "../motion-preference";
import { prepareModel, releaseModel } from "./model-view";
import { buildLettering, loadLettering } from "./solid-lettering";

const models = {
  wide: { name: "folio", width: 12.7, height: (12.7 * 9) / 16, front: 0.54 },
  narrow: { name: "leaf", width: (8.74 * 4) / 5, height: 8.74, front: 0.422 },
};

export async function openFolio(
  host: HTMLElement,
  title: HTMLElement,
  wide: boolean,
  motion: PageMotion,
  signal: AbortSignal,
  onLost: () => void,
) {
  const { name, width, height, front } = wide ? models.wide : models.narrow;
  const font = loadLettering().catch(() => undefined);
  const model = await prepareModel(sitePath(`assets/3d/${name}.glb`), signal);
  const [letters] = await Promise.all([font, document.fonts.ready]);
  if (signal.aborted) {
    releaseModel(model.scene);
    return;
  }

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "low-power",
    });
  } catch (error) {
    releaseModel(model.scene);
    throw error;
  }
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.37;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new OrthographicCamera(
    -width / 2,
    width / 2,
    height / 2,
    -height / 2,
    0.05,
    50,
  );
  camera.position.set(0, 18, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);

  const restingLight = [-3.8, 8, -3.0] as const;
  const key = new DirectionalLight(0xffedda, 2.7);
  key.position.set(...restingLight);
  key.castShadow = true;
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -7;
  key.shadow.normalBias = 0.017;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(model.scene, key, new AmbientLight(0xfff0db, 1.45));
  model.scene.traverse((object) => {
    object.castShadow = true;
    object.receiveShadow = true;
  });

  const surface = document.createElement("div");
  surface.className = "folio-surface";
  surface.setAttribute("aria-hidden", "true");
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", onLost);
  surface.append(canvas);
  host.append(surface);

  let lettering: ReturnType<typeof buildLettering> | undefined;
  let frame = 0;
  let lamp = 0;
  let lampY = 0;
  let aim = 0;
  let aimY = 0;
  let visible = true;
  let printedAt: number | undefined;
  let pressEnds: number | undefined;
  let previousLayout = "";

  const render = () => renderer.render(scene, camera);
  const rebuild = () => {
    const bounds = host.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const titleBounds = title.getBoundingClientRect();
    const layout = [
      bounds.width,
      bounds.height,
      titleBounds.width,
      titleBounds.height,
      titleBounds.left - bounds.left,
      titleBounds.top - bounds.top,
      getComputedStyle(title).fontSize,
      devicePixelRatio,
    ].join("/");
    if (layout === previousLayout) return;
    previousLayout = layout;
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.4,
        Math.sqrt(1_200_000 / (bounds.width * bounds.height)),
      ),
    );
    renderer.setSize(bounds.width, bounds.height, false);
    if (lettering) {
      scene.remove(lettering.lettering);
      lettering.dispose();
    }
    lettering = undefined;
    if (letters && bounds.width > 0 && bounds.height > 0) {
      try {
        lettering = buildLettering(
          title,
          letters,
          bounds,
          width,
          height,
          front + 0.04,
        );
      } catch {
        // An unusable glyph must not replace the native heading.
      }
      if (lettering) {
        scene.add(lettering.lettering);
        if (!printedAt && !motion.matches) {
          printedAt = performance.now();
          pressEnds = printedAt + 520;
        }
      }
    }
    render();
    host.classList.toggle(
      "has-solid-lettering",
      Boolean(lettering?.lettering.children.length),
    );
    host.classList.add("has-folio-world");
  };

  const relight = (now: number) => {
    frame = 0;
    lamp += (aim - lamp) * 0.18;
    lampY += (aimY - lampY) * 0.18;
    key.position.x = restingLight[0] + lamp;
    key.position.z = restingLight[2] + lampY;
    if (lettering && printedAt !== undefined && pressEnds !== undefined) {
      const elapsed = now - printedAt;
      lettering.lettering.children.forEach((line, index) => {
        const progress = Math.min(1, Math.max(0, (elapsed - 46 * index) / 330));
        const rest = 1 - progress;
        line.position.y = front + 0.04 + rest ** 3 * 0.24;
      });
      if (now >= pressEnds) pressEnds = undefined;
    }
    render();
    if (
      pressEnds !== undefined ||
      Math.abs(aim - lamp) + Math.abs(aimY - lampY) > 0.02
    )
      schedule();
  };
  const schedule = () => {
    if (!frame && visible && !motion.matches && !document.hidden)
      frame = requestAnimationFrame(relight);
  };
  const returnLight = () => {
    aim = 0;
    aimY = 0;
    schedule();
  };
  const pointer = (event: PointerEvent) => {
    if (event.pointerType === "touch" || motion.matches) return;
    const bounds = host.getBoundingClientRect();
    aim =
      Math.max(
        -1,
        Math.min(1, ((event.clientX - bounds.left) * 2) / bounds.width - 1),
      ) * 1.75;
    aimY =
      Math.max(
        -1,
        Math.min(1, ((event.clientY - bounds.top) * 2) / bounds.height - 1),
      ) * 1.15;
    schedule();
  };
  const settle = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    lamp = aim = 0;
    lampY = aimY = 0;
    key.position.set(...restingLight);
    pressEnds = undefined;
    lettering?.lettering.children.forEach((line) => {
      line.position.y = front + 0.04;
    });
    if (visible && !document.hidden) render();
  };

  rebuild();
  schedule();
  const resize = new ResizeObserver(rebuild);
  resize.observe(host);
  resize.observe(title);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) settle();
    else schedule();
  });
  intersection.observe(host);
  host.addEventListener("pointermove", pointer, { passive: true });
  host.addEventListener("pointerleave", returnLight);
  motion.addEventListener("change", settle);
  document.addEventListener("visibilitychange", settle);

  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    intersection.disconnect();
    document.removeEventListener("visibilitychange", settle);
    motion.removeEventListener("change", settle);
    host.removeEventListener("pointermove", pointer);
    host.removeEventListener("pointerleave", returnLight);
    canvas.removeEventListener("webglcontextlost", onLost);
    surface.remove();
    host.classList.remove("has-solid-lettering", "has-folio-world");
    lettering?.dispose();
    key.shadow.dispose();
    releaseModel(model.scene);
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
