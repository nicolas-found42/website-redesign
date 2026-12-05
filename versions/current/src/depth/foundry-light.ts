import {
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PMREMGenerator,
  PropertyBinding,
  Scene,
  SpotLight,
  Texture,
  type AnimationClip,
  type Object3D,
  type WebGLRenderer,
} from "three";
import { sitePath } from "../paths";

export async function loadFoundryLight(
  asset: "foundry" | "service-floor",
  portrait: boolean,
  signal: AbortSignal,
) {
  if (typeof createImageBitmap !== "function") return;
  try {
    const layout = portrait ? "portrait" : "landscape";
    const response = await fetch(
      sitePath(`assets/3d/${asset}-light-${layout}.webp`),
      { signal },
    );
    if (response.ok)
      return await createImageBitmap(await response.blob(), {
        colorSpaceConversion: "none",
      });
  } catch {
    // The scene can render under its ordinary lights if the map fails.
  }
}

const softboxes = [
  { width: 4.6, height: 2.45, position: [-4, 5.45, 4], color: [5.1, 3, 1.45] },
  { width: 1.7, height: 4.8, position: [4, 4, -3], color: [0.45, 1.7, 4] },
  { width: 0.75, height: 3.1, position: [2, 0, 8], color: [2.3, 1.42, 0.75] },
] as const;

function environment(renderer: WebGLRenderer) {
  const stage = new Scene();
  stage.background = new Color(0.025, 0.049, 0.077);
  const reflectors = softboxes.map((box) => {
    const reflector = new Mesh(
      new PlaneGeometry(box.width, box.height),
      new MeshBasicMaterial({
        color: new Color(box.color[0], box.color[1], box.color[2]),
      }),
    );
    reflector.position.set(box.position[0], box.position[1], box.position[2]);
    reflector.lookAt(0, 0, 0);
    stage.add(reflector);
    return reflector;
  });
  const pmrem = new PMREMGenerator(renderer);
  try {
    return pmrem.fromScene(stage, 0, 0.1, 21, { size: 128 });
  } finally {
    pmrem.dispose();
    reflectors.forEach((reflector) => {
      reflector.geometry.dispose();
      reflector.material.dispose();
    });
  }
}

export function applyFoundryLight(
  renderer: WebGLRenderer,
  scene: Scene,
  model: Object3D,
  clip: AnimationClip,
  image: ImageBitmap,
  serviceFloor?: { peak: number },
) {
  const reflection = environment(renderer);
  const atlas = new Texture(image);
  atlas.channel = 1;
  atlas.colorSpace = LinearSRGBColorSpace;
  atlas.flipY = false;
  atlas.needsUpdate = true;
  scene.background = new Color(0x26323a);
  scene.fog = new Fog(0x26323a, 23, 38);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.51;

  const lamp = new SpotLight(0xffd8a9, 81, 13, 0.82, 0.55, 1.4);
  lamp.position.set(-2.85, 5.28, 2.15);
  lamp.target.position.set(0.25, 0.9, -0.2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.normalBias = 0.018;
  lamp.shadow.bias = -0.0003;
  const metalBounce = new DirectionalLight(0xffefd9, 1.25);
  metalBounce.position.set(-4, 9, 8);
  const coolEdge = new DirectionalLight(0x789cfa, 0.57);
  coolEdge.position.set(6, 6, -6);
  scene.add(
    new HemisphereLight(0xbcd8ff, 0xa47861, 0.36),
    lamp,
    lamp.target,
    metalBounce,
    coolEdge,
  );

  const animated = new Set(
    clip.tracks.map(
      (track) => PropertyBinding.parseTrackName(track.name).nodeName,
    ),
  );
  const casts = (part: Object3D) => {
    for (
      let piece: Object3D | null = part;
      piece && piece !== model;
      piece = piece.parent
    )
      if (animated.has(piece.name)) return true;
    return false;
  };
  const finishes: MeshStandardMaterial[] = [];
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    part.castShadow = serviceFloor
      ? casts(part) && !/^(Rigid_shutter|Shutter_joined)/.test(part.name)
      : casts(part) ||
        /^(Portal_column|Low_portal|Broad_glass)/.test(part.name);
    const shape: unknown = part.geometry;
    if (
      part.userData.lightmap !== true ||
      !(shape instanceof BufferGeometry) ||
      !shape.getAttribute("uv1") ||
      !(part.material instanceof MeshStandardMaterial)
    )
      return;
    const finish = part.material.clone();
    finish.lightMap = atlas;
    finish.lightMapIntensity = serviceFloor?.peak ?? 7.9;
    part.material = finish;
    finishes.push(finish);
  });
  return {
    draw(position: number, cameraX: number) {
      const station = serviceFloor ? cameraX : position * 18;
      lamp.position.x = -2.85 + station;
      lamp.target.position.x = 0.25 + station;
      lamp.target.updateMatrixWorld();
    },
    dispose() {
      lamp.shadow.dispose();
      reflection.dispose();
      atlas.dispose();
      image.close();
      finishes.forEach((finish) => finish.dispose());
    },
  };
}
