import {
  AgXToneMapping,
  AnimationMixer,
  Box3,
  BoxGeometry,
  CanvasTexture,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LinearSRGBColorSpace,
  LoopOnce,
  MathUtils,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Matrix4,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PropertyBinding,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Sphere,
  SpotLight,
  Texture,
  Vector3,
  WebGLRenderer,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sitePath } from "../paths";
import { openWorldDirectory } from "../depth/world-directory";
import { styleModeledText } from "../depth/modeled-text-colors";
import { loadLettering } from "../depth/solid-lettering";
import { mountRoomLettering } from "../depth/world-copy";
import {
  followDispatchCase,
  openDispatchThreshold,
} from "../depth/dispatch-threshold";
import {
  workshop,
  floorY,
  stationOrigin,
  stationSpecs,
  type StationId,
  type StationSpec,
} from "./layout";
import { projectFace, readingConsoles } from "./reading-console";
import { fitMachineFace, hasMachineFace } from "./machine-faces";
import { stepKeys, type SelectorBounds, type StepBounds } from "./step-keys";

const railMaterial = new MeshStandardMaterial({
  color: 0x9a7650,
  roughness: 0.7,
  metalness: 0.2,
});

/** Tile joints carry through the walkways between the stations. */
function floorTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#cfc6c9";
  context.fillRect(0, 0, size, 3);
  context.fillRect(0, 0, 3, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(
    (workshop.right - workshop.left) / 5,
    (workshop.front - workshop.back) / 5,
  );
  texture.anisotropy = 4;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function buildWorkshop() {
  const room = new Group();
  room.name = "Found42 shared workshop";
  const { left, right, back, front, ceiling } = workshop;
  const width = right - left;
  const depth = front - back;
  const midpointX = (left + right) / 2;
  const midpointZ = (back + front) / 2;
  const geometry = new BoxGeometry();
  const iron = new MeshStandardMaterial({ color: 0x343a40, roughness: 0.75 });
  const girder = new MeshStandardMaterial({ color: 0x273d49, roughness: 0.62 });
  const wall = new MeshStandardMaterial({ color: 0x273839, roughness: 0.9 });
  const glass = new MeshStandardMaterial({
    color: 0x50737d,
    roughness: 0.48,
    emissive: 0x578395,
    emissiveIntensity: 0.35,
  });
  const practical = new MeshBasicMaterial({
    color: 0xffd6a0,
    toneMapped: false,
  });
  const batches = new Map<Material, Matrix4[]>();
  const shelves = new Set<InstancedMesh>();
  const cast = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish: Material,
  ) => {
    let batch = batches.get(finish);
    if (!batch) {
      batch = [];
      batches.set(finish, batch);
    }
    batch.push(new Matrix4().makeScale(w, h, d).setPosition(x, y, z));
  };

  cast(midpointX, ceiling + 0.4, midpointZ, width + 1, 0.8, depth + 1, iron);
  for (const z of [back, front])
    cast(midpointX, ceiling / 2, z, width, ceiling, 0.65, wall);
  for (const x of [left, right])
    cast(x, ceiling / 2, midpointZ, 0.65, ceiling, depth, wall);

  // Long walls with high, cool clerestory panels and a common brass datum.
  for (const z of [back + 0.4, front - 0.4]) {
    cast(midpointX, 4.4, z, width, 0.16, 0.21, railMaterial);
    for (let x = left + 7; x < right; x += 13.5) {
      cast(x, 8.9, z, 8.1, 4.7, 0.22, glass);
      cast(x, 8.9, z + (z > 0 ? -0.19 : 0.19), 0.13, 5.1, 0.35, girder);
      cast(x - 4.4, 8.6, z, 0.55, 17.2, 0.68, girder);
    }
  }
  for (const x of [left + 0.4, right - 0.4]) {
    cast(x, 4.4, midpointZ, 0.21, 0.16, depth, railMaterial);
    for (let z = back + 7; z < front; z += 14)
      cast(x, 8.8, z, 0.22, 4.4, 8.8, glass);
  }
  for (let x = left + 11; x < right; x += 23) {
    cast(x, ceiling - 0.55, midpointZ, 0.66, 0.9, depth, girder);
    for (const z of [-5, 16, 43, 68]) {
      cast(x, ceiling - 1.28, z, 2.1, 0.55, 0.75, iron);
      cast(x, ceiling - 1.58, z, 1.74, 0.08, 0.52, practical);
    }
  }

  // Bridges and grounded supply carts continue the press's visual vocabulary.
  for (const z of [12, 40, 67]) {
    cast(midpointX, floorY + 0.005, z, width, 0.012, 1.12, iron);
    for (const side of [-0.34, 0.34])
      cast(
        midpointX,
        floorY + 0.014,
        z + side,
        width,
        0.016,
        0.1,
        railMaterial,
      );
    for (let x = left + 2; x < right - 1; x += 1.65)
      cast(x, floorY + 0.014, z, 0.27, 0.016, 1.21, girder);
  }
  for (const [x, z] of [
    [17, 12],
    [49, 14],
    [71, 40],
    [41, 40],
    [55, 69],
    [81, 69],
  ]) {
    cast(x, floorY + 0.27, z, 2.55, 0.22, 1.24, iron);
    cast(x, floorY + 0.69, z, 2.03, 0.65, 0.95, girder);
    for (const side of [-0.86, 0.86]) {
      cast(x + side, floorY + 0.15, z, 0.32, 0.3, 1.02, iron);
      cast(
        x + side * 0.7,
        floorY + 0.71,
        z + 0.495,
        0.055,
        0.55,
        0.03,
        railMaterial,
      );
    }
  }
  for (const [x, z] of [
    [19, 16],
    [51, 16],
    [83, 16],
    [17, 43],
    [54, 43],
    [79, 43],
    [18, 69],
    [70, 69],
  ]) {
    cast(x, floorY + 0.94, z, 6.15, 0.16, 1.64, girder);
    for (const side of [-2.76, 2.76]) {
      cast(x + side, floorY + 0.44, z, 0.24, 0.88, 1.49, iron);
      cast(x + side, floorY + 0.04, z, 0.44, 0.08, 1.68, iron);
    }
    for (let index = 0; index < 3; index++) {
      cast(
        x - 1.85 + index * 1.82,
        floorY + 1.18,
        z,
        1.3,
        0.32,
        1.04,
        index % 2 === 0 ? girder : iron,
      );
      cast(
        x - 1.85 + index * 1.82,
        floorY + 1.29,
        z + 0.55,
        0.56,
        0.09,
        0.085,
        railMaterial,
      );
    }
  }

  for (const [material, transforms] of batches) {
    const bank = new InstancedMesh(geometry, material, transforms.length);
    transforms.forEach((matrix, index) => bank.setMatrixAt(index, matrix));
    bank.receiveShadow = true;
    room.add(bank);
    shelves.add(bank);
  }
  return {
    room,
    dispose() {
      shelves.forEach((bank) => bank.dispose());
      for (const part of [geometry, iron, girder, wall, glass, practical])
        part.dispose();
    },
  };
}

export interface Pose {
  position: Vector3;
  quaternion: Quaternion;
  fov: number;
  zoom: number;
}
export const makePose = (): Pose => ({
  position: new Vector3(),
  quaternion: new Quaternion(),
  fov: 30,
  zoom: 1,
});
export const copyPose = (to: Pose, from: Pose) => {
  to.position.copy(from.position);
  to.quaternion.copy(from.quaternion);
  to.fov = from.fov;
  to.zoom = from.zoom;
  return to;
};

export type KeyBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export interface Station {
  spec: StationSpec;
  group: Group;
  /** Centre of the station in the world, for distance culling. */
  centre: Vector3;
  radius: number;
  /** Camera pose, in the world, at a time in the station's authored shot. */
  pose(time: number, aspect: number, out: Pose): Pose;
  /** The 3D part a page control is physically attached to. */
  key(name: string): Object3D | undefined;
  faces: ReadonlyMap<string, Box3>;
  setLetteringVisible(visible: boolean): void;
  /** Casts room lettering into the model; replaces whatever was cast before. */
  cast(copy: Readonly<Record<string, string>> | undefined): Promise<void>;
  /** The model's own state for a time in its shot, without moving the camera. */
  settle(time: number): void;
  dispose(): void;
}

const plainBackground = new Color(0x2d2429);
const bakedBackground = new Color(0x26323a);
const archiveLook = new Quaternion().setFromAxisAngle(
  new Vector3(0, 1, 0),
  0.12,
);
const archiveTilt = new Quaternion().setFromAxisAngle(
  new Vector3(1, 0, 0),
  -0.1,
);
const rackLook = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.14);
const phoneMachineLook = new Quaternion().setFromAxisAngle(
  new Vector3(0, 1, 0),
  0.185,
);
const phoneScorecardLook = new Quaternion().setFromAxisAngle(
  new Vector3(0, 1, 0),
  0.138,
);
const readingDown = new Quaternion().setFromAxisAngle(
  new Vector3(1, 0, 0),
  -0.08,
);
const worldUp = new Vector3(0, 1, 0);
const roomSurrounds: Partial<Record<StationId, RegExp>> = {
  foundry:
    /^(Lower_factory_foundation|Deep_workshop_shell|Left_corridor_buttress|Right_corridor_buttress|Rear_vertical_steel_girder|Rear_wall_concealed_practical|Supply_rail_beyond_rear_wall|Window_fin_shadow_occluder)/,
  briefing:
    /^(Limestone_under_the_opening_press|Workshop_wall_behind_both_proof_presses)/,
  consultation:
    /^(Floor_through_the_outreach_room|Wall_behind_the_recorder|Tall_service_beam|Edge_of_the_working_room)/,
  "service-floor": /^(Continuous_factory_floor|Board-marked_factory_rear)/,
  departure: /^(Continuous_stone_floor|Far_workshop_wall)/,
};

function softboxEnvironment(renderer: WebGLRenderer) {
  const stage = new Scene();
  stage.background = new Color(0.025, 0.049, 0.077);
  const boxes = [
    { width: 4.6, height: 2.45, at: [-4, 5.45, 4], color: [5.1, 3, 1.45] },
    { width: 1.7, height: 4.8, at: [4, 4, -3], color: [0.45, 1.7, 4] },
    { width: 0.75, height: 3.1, at: [2, 0, 8], color: [2.3, 1.42, 0.75] },
  ] as const;
  const panes = boxes.map((box) => {
    const pane = new Mesh(
      new PlaneGeometry(box.width, box.height),
      new MeshBasicMaterial({
        color: new Color(box.color[0], box.color[1], box.color[2]),
      }),
    );
    pane.position.set(box.at[0], box.at[1], box.at[2]);
    pane.lookAt(0, 0, 0);
    stage.add(pane);
    return pane;
  });
  const pmrem = new PMREMGenerator(renderer);
  try {
    return pmrem.fromScene(stage, 0, 0.1, 21, { size: 128 });
  } finally {
    pmrem.dispose();
    for (const pane of panes) {
      pane.geometry.dispose();
      pane.material.dispose();
    }
  }
}

async function loadLightMap(
  id: "foundry" | "service-floor",
  portrait: boolean,
  signal: AbortSignal,
) {
  if (typeof createImageBitmap !== "function") return;
  try {
    const response = await fetch(
      sitePath(
        `assets/3d/${id}-light-${portrait ? "portrait" : "landscape"}.webp`,
      ),
      { signal },
    );
    if (response.ok)
      return await createImageBitmap(await response.blob(), {
        colorSpaceConversion: "none",
      });
  } catch {
    // The station still renders under the plain rig if its light map is missing.
  }
}

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

async function openStation(
  spec: StationSpec,
  portrait: boolean,
  signal: AbortSignal,
): Promise<Station> {
  const layout = spec.layouts ? (portrait ? "-portrait" : "-landscape") : "";
  const response = await fetch(
    sitePath(`assets/3d/${spec.file}${layout}.glb`),
    {
      signal,
    },
  );
  if (!response.ok) throw new Error(`The ${spec.id} model could not be read.`);
  const parsed = await gltf.parseAsync(await response.arrayBuffer(), "");
  signal.throwIfAborted();
  const model = parsed.scene;
  const authored = parsed.cameras[0];
  const shot: AnimationClip | undefined = parsed.animations.find(
    (clip: AnimationClip) => clip.name === "opening-to-workflows",
  );
  if (!(authored instanceof PerspectiveCamera))
    throw new Error(`The ${spec.id} model has no camera.`);

  const geometry = new Set<{ dispose(): void }>();
  const materials = new Set<{ dispose(): void }>();
  const keys = new Map<string, Object3D>();
  const lettering: Object3D[] = [];
  model.traverse((part) => {
    if (roomSurrounds[spec.id]?.test(part.name)) part.visible = false;
    if (typeof part.userData.lettering === "string") lettering.push(part);
    const action: unknown = part.userData.actionId;
    if (typeof action === "string") {
      if (
        ["footer-privacy", "footer-terms", "inquiry-contact"].includes(action)
      )
        part.visible = false;
      else keys.set(action, part);
    }
    if (!(part instanceof Mesh)) return;
    const shape: unknown = part.geometry;
    if (shape instanceof BufferGeometry) geometry.add(shape);
    const finish: unknown = part.material;
    for (const item of [finish].flat())
      if (item instanceof Material) materials.add(item);
    part.receiveShadow = true;
    part.castShadow = !/^(Ground|Room|Long_foundation|Back_wall)/.test(
      part.name,
    );
  });

  const origin = stationOrigin(spec.id);
  const group = new Group();
  group.name = `Station ${spec.id}`;
  group.position.set(origin.x, 0, origin.z);
  group.add(model);
  // Standalone mechanisms were authored around their origins. Move the
  // camera with each mechanism, keeping its authored framing.
  if (!spec.layouts) {
    const bottom = new Box3().setFromObject(model, true).min.y;
    if (Number.isFinite(bottom)) model.position.y += floorY - bottom;
  }
  group.updateMatrixWorld(true);
  const faces = new Map<string, Box3>();
  const mounted = hasMachineFace(spec.id)
    ? fitMachineFace(group, spec.id, portrait, await loadLettering())
    : undefined;
  if (mounted) {
    faces.set("reading", mounted.face);
    lettering.push(mounted.label);
  }
  if (spec.id === "consultation") {
    const upright = new RoundedBoxGeometry(0.22, 1, 0.32, 2, 0.055);
    const foot = new RoundedBoxGeometry(0.49, 0.12, 0.78, 2, 0.043);
    const enamel = new MeshStandardMaterial({
      color: 0x263939,
      roughness: 0.62,
    });
    geometry.add(upright);
    geometry.add(foot);
    materials.add(enamel);
    for (const [name, object] of [
      ["contact", "Bespoke_work_register_cotton_face"],
      ["receipt", "Inquiry_receipt_sorter_cotton_face"],
    ]) {
      const surface = model.getObjectByName(object);
      if (!surface)
        throw new Error(`The consultation cabinet has no ${name} face.`);
      const face = new Box3().setFromObject(surface, true);
      faces.set(name, face);
      const rise = face.min.y - floorY;
      for (const fraction of [0.21, 0.79]) {
        const x = MathUtils.lerp(face.min.x, face.max.x, fraction);
        const post = new Mesh(upright, enamel);
        post.name = "Consultation cabinet support";
        post.scale.y = rise;
        post.position.copy(
          model.worldToLocal(
            new Vector3(x, floorY + rise / 2, face.min.z - 0.37),
          ),
        );
        const shoe = new Mesh(foot, enamel);
        shoe.name = "Consultation floor shoe";
        shoe.position.copy(
          model.worldToLocal(new Vector3(x, floorY + 0.06, face.min.z - 0.37)),
        );
        post.castShadow = true;
        shoe.receiveShadow = true;
        model.add(post, shoe);
      }
    }
  }

  // Baked stations carry a light map, and only parts that animate cast shadows.
  let lightMap: Texture | undefined;
  const ownMaterials: Material[] =
    spec.id === "foundry" || spec.id === "consultation"
      ? styleModeledText(model)
      : [];
  if (spec.id === "foundry") {
    const buttons = new Box3();
    for (const id of ["contact", "resources", "workshops", "automations"]) {
      const button = keys.get(id);
      if (button) buttons.expandByObject(button);
    }
    if (!buttons.isEmpty()) {
      const size = buttons.getSize(new Vector3());
      const center = model.worldToLocal(buttons.getCenter(new Vector3()));
      const foot = new RoundedBoxGeometry(
        size.x + 0.22,
        0.23,
        size.z + 0.2,
        2,
        0.07,
      );
      const finish = new MeshStandardMaterial({
        color: 0x263c47,
        roughness: 0.55,
        metalness: 0.25,
        emissive: 0x1b2d34,
        emissiveIntensity: 0.35,
      });
      const tray = new Mesh(foot, finish);
      tray.name = "Machined selector fascia";
      tray.position.set(center.x, 0.309, center.z);
      tray.castShadow = true;
      tray.receiveShadow = true;
      model.add(tray);
      geometry.add(foot);
      ownMaterials.push(finish);
    }
    for (const part of model.children) {
      if (
        /^Text_(Train_teams|Build_useful_skills|Automate_the_work)/.test(
          part.name,
        )
      )
        part.position.y += 0.105;
    }
  }
  if (spec.baked && shot) {
    const image = await loadLightMap(
      spec.id as "foundry" | "service-floor",
      portrait,
      signal,
    );
    if (image) {
      lightMap = new Texture(image);
      lightMap.channel = 1;
      lightMap.colorSpace = LinearSRGBColorSpace;
      lightMap.flipY = false;
      lightMap.needsUpdate = true;
    }
    const animated = new Set(
      shot.tracks.map(
        (track) => PropertyBinding.parseTrackName(track.name).nodeName,
      ),
    );
    const moves = (part: Object3D) => {
      for (
        let node: Object3D | null = part;
        node && node !== model;
        node = node.parent
      )
        if (animated.has(node.name)) return true;
      return false;
    };
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.castShadow =
        spec.id === "service-floor"
          ? moves(part) && !/^(Rigid_shutter|Shutter_joined)/.test(part.name)
          : moves(part) ||
            /^(Portal_column|Low_portal|Broad_glass)/.test(part.name);
      const shape: unknown = part.geometry;
      if (
        lightMap &&
        part.userData.lightmap === true &&
        shape instanceof BufferGeometry &&
        shape.getAttribute("uv1") &&
        part.material instanceof MeshStandardMaterial
      ) {
        const finish = part.material.clone();
        finish.lightMap = lightMap;
        finish.lightMapIntensity =
          spec.id === "service-floor" ? (portrait ? 5.83 : 6.07) : 7.9;
        part.material = finish;
        ownMaterials.push(finish);
      }
    });
  }

  const mixer = new AnimationMixer(model);
  let action: AnimationAction | undefined;
  if (shot) {
    action = mixer.clipAction(shot).setLoop(LoopOnce, 0).play();
    action.paused = true;
  }

  // The foundry's dispatch crossing has a companion gate model and a chase camera.
  const carrier =
    spec.id === "foundry"
      ? model.getObjectByName("Red_transfer_case")
      : undefined;
  let gate: Awaited<ReturnType<typeof openDispatchThreshold>>;
  let gateAttached = false;
  if (carrier)
    void openDispatchThreshold(signal)
      .then((loaded) => {
        if (signal.aborted) loaded?.dispose();
        else gate = loaded;
      })
      .catch(() => undefined);
  const follow = carrier && followDispatchCase(carrier, portrait);
  const chase = new PerspectiveCamera();

  let cast: (() => void) | undefined;
  let castRevision = 0;
  const bounds = new Box3();
  const pieceBounds = new Box3();
  group.traverseVisible((part) => {
    if (part instanceof Mesh) bounds.union(pieceBounds.setFromObject(part));
  });
  const sphere = bounds.getBoundingSphere(new Sphere());
  const local = new Vector3();
  const facing = new Matrix4();
  let settled = Number.NaN;

  // Keep the outer press keys inside the visible portrait frame.
  const portraitFit =
    spec.id === "foundry" || spec.id === "services" ? 1.62 : 1.9;
  const baseZoom = (aspect: number) =>
    portrait
      ? Math.min(1, aspect * portraitFit)
      : Math.min(1, aspect / (spec.landscapeAspect ?? 1.4));

  function place(time: number) {
    if (time === settled) return;
    settled = time;
    const crossing = Math.max(0, (time - 0.54) / (1 - 0.54));
    if (gate && !gateAttached && (crossing === 0 || time === 1)) {
      model.add(gate.frame);
      gateAttached = true;
    }
    if (shot && action) {
      action.time = Math.min(shot.duration - 1e-6, shot.duration * time);
      mixer.update(0);
    }
    if (gateAttached) gate?.pose(crossing);
    group.updateMatrixWorld(true);
  }

  return {
    spec,
    group,
    centre: sphere.center,
    radius: sphere.radius,
    faces,
    setLetteringVisible(visible) {
      for (const marker of lettering) marker.visible = visible;
    },
    settle: place,
    pose(time, aspect, out) {
      place(time);
      const crossing = Math.max(0, (time - 0.54) / (1 - 0.54));
      // Evaluate the chase in the model's own frame, then move it to the world.
      authored.getWorldPosition(out.position);
      authored.getWorldQuaternion(out.quaternion);
      out.fov = authored.fov;
      if (spec.id === "scorecard") {
        out.position.x -= portrait ? 1.45 : 2.85;
        out.position.z -= portrait ? 4.7 : 5.15;
        out.quaternion.premultiply(portrait ? phoneScorecardLook : archiveLook);
        out.quaternion.multiply(archiveTilt);
        out.fov += 3;
      } else if (spec.id === "dispatch") {
        local.set(0, 0, portrait ? 1.5 : 2.4).applyQuaternion(out.quaternion);
        out.position.add(local);
        out.quaternion.premultiply(portrait ? phoneMachineLook : rackLook);
        out.fov += 6;
      } else if (spec.id === "archive" || spec.id === "testimonials") {
        out.quaternion.multiply(readingDown);
        out.fov += 4;
      }
      out.zoom = baseZoom(aspect);
      if (
        portrait &&
        (spec.id === "testimonials" || spec.id === "company") &&
        mounted
      ) {
        mounted.face.getCenter(local);
        facing.lookAt(out.position, local, worldUp);
        out.quaternion.setFromRotationMatrix(facing);
        const faceWidth = mounted.face.max.x - mounted.face.min.x;
        const available =
          2 *
          out.position.distanceTo(local) *
          Math.tan(MathUtils.degToRad(out.fov / 2)) *
          aspect *
          0.85;
        out.zoom = Math.min(out.zoom, available / faceWidth);
      }
      if (follow && gateAttached) {
        local.copy(group.position);
        out.position.sub(local);
        chase.position.copy(out.position);
        chase.quaternion.copy(out.quaternion);
        chase.zoom = 1;
        // The chase reads the carrier's world position; undo the offset for it.
        group.position.set(0, 0, 0);
        group.updateMatrixWorld(true);
        follow(chase, crossing);
        group.position.copy(local);
        group.updateMatrixWorld(true);
        out.position.copy(chase.position).add(local);
        out.quaternion.copy(chase.quaternion);
        out.zoom *= chase.zoom;
      }
      return out;
    },
    key: (name) => keys.get(name),
    async cast(copy) {
      const revision = ++castRevision;
      cast?.();
      cast = undefined;
      if (!copy || !Object.keys(copy).length) return;
      const font = await loadLettering();
      if (revision !== castRevision || signal.aborted) return;
      cast = mountRoomLettering(model, copy, font);
      settled = Number.NaN;
    },
    dispose() {
      cast?.();
      mounted?.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      gate?.dispose();
      lightMap?.dispose();
      group.removeFromParent();
      for (const shape of geometry) shape.dispose();
      for (const material of [...materials, ...ownMaterials])
        material.dispose();
    },
  };
}

export interface FrameState {
  pose: Pose;
  /** 0 at rest, 1 mid-flight: lifts the fog so the other rooms show. */
  haze: number;
  /** How far open the site directory is, 0 to 1. */
  directory: number;
  width: number;
  height: number;
  ratio: number;
  steps?: readonly (StepBounds | undefined)[];
  selector?: SelectorBounds;
}

export async function createWorld(
  container: HTMLElement,
  portrait: boolean,
  signal: AbortSignal,
) {
  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: "low-power",
  });
  const graphics = renderer.getContext();
  const debug = graphics.getExtension("WEBGL_debug_renderer_info");
  const adapter: unknown = debug
    ? graphics.getParameter(debug.UNMASKED_RENDERER_WEBGL)
    : undefined;
  const software =
    typeof adapter === "string" &&
    /swiftshader|llvmpipe|softpipe/i.test(adapter);
  const budget = software
    ? portrait
      ? 440_000
      : 620_000
    : portrait
      ? 750_000
      : 2_000_000;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.className = "atlas-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);

  const scene = new Scene();
  scene.background = plainBackground.clone();
  scene.fog = new Fog(plainBackground.getHex(), 20, 33);
  const camera = new PerspectiveCamera(30, 1, 0.1, 400);
  const setupCamera = new PerspectiveCamera(30, 1, 0.1, 400);
  scene.add(camera);
  const roomKeys = stepKeys(camera);

  // Ground under every station, so the space between rooms is a floor, not a void.
  const floor = floorTexture();
  const groundGeometry = new PlaneGeometry(
    workshop.right - workshop.left + 1,
    workshop.front - workshop.back + 1,
  );
  const groundMaterial = new MeshStandardMaterial({
    color: 0x58555a,
    map: floor,
    roughness: 0.95,
    metalness: 0,
  });
  const ground = new Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(
    (workshop.right + workshop.left) / 2,
    floorY,
    (workshop.front + workshop.back) / 2,
  );
  ground.receiveShadow = true;
  scene.add(ground);
  const hall = buildWorkshop();
  scene.add(hall.room);

  const environment = softboxEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0;

  const hemisphere = new HemisphereLight(0xe7edfd, 0xa77e64, 1.2);
  const key = new DirectionalLight(0xffe7bc, 3.05);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.033;
  Object.assign(key.shadow.camera, {
    left: -9,
    right: 9,
    top: 9,
    bottom: -9,
    far: 60,
  });
  const edge = new DirectionalLight(0xb0c9ff, 1.9);
  const bench = new DirectionalLight(0xffe5c3, 2.4);
  const lamp = new SpotLight(0xffd8a9, 0, 13, 0.82, 0.55, 1.4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(512, 512);
  lamp.shadow.normalBias = 0.018;
  lamp.shadow.bias = -0.0003;
  scene.add(
    hemisphere,
    key,
    key.target,
    edge,
    edge.target,
    bench,
    bench.target,
    lamp,
    lamp.target,
  );

  const directory = await openWorldDirectory(scene, camera, signal).catch(
    () => undefined,
  );

  const stations = new Map<StationId, Station>();
  const terminals = readingConsoles();
  const consoles = new Map<StationId, ReturnType<typeof terminals.create>>();
  const loading = new Map<StationId, Promise<Station>>();
  const copies = new Map<
    StationId,
    Readonly<Record<string, string>> | undefined
  >();
  const lifecycle = new AbortController();
  const stop = AbortSignal.any([signal, lifecycle.signal]);

  function ensure(id: StationId) {
    const existing = stations.get(id);
    if (existing) return Promise.resolve(existing);
    let request = loading.get(id);
    if (!request) {
      request = openStation(stationSpecs.get(id)!, portrait, stop).then(
        async (station) => {
          stations.set(id, station);
          scene.add(station.group);
          await station.cast(copies.get(id));
          return station;
        },
      );
      request.finally(() => loading.delete(id)).catch(() => undefined);
      loading.set(id, request);
    }
    return request;
  }

  const frameSize = { width: 1, height: 1, ratio: 1 };
  const probe = new Vector3();
  const aim = new Vector3();
  const rig = new Vector3();
  const white = new Color();
  const corner = new Vector3();
  const projected = new Box3();
  const measured = new Box3();
  const background = new Color();

  function bakedWeight(from: Vector3) {
    let baked = Infinity;
    let plain = Infinity;
    for (const station of stations.values()) {
      const distance = Math.max(
        0,
        station.centre.distanceTo(from) - station.radius * 0.35,
      );
      if (station.spec.baked) baked = Math.min(baked, distance);
      else plain = Math.min(plain, distance);
    }
    if (!Number.isFinite(baked)) return 0;
    if (!Number.isFinite(plain)) return 1;
    return MathUtils.smoothstep(
      (plain - baked) / Math.max(1, plain + baked),
      -0.25,
      0.25,
    );
  }

  function light(
    weight: number,
    focus: Vector3,
    nearest?: Station,
    pose?: Pose,
  ) {
    hemisphere.intensity = MathUtils.lerp(1.2, 0.36, weight);
    key.intensity = MathUtils.lerp(3.05, 1.25, weight);
    edge.intensity = MathUtils.lerp(1.9, 0.57, weight);
    bench.intensity = MathUtils.lerp(2.4, 0, weight);
    hemisphere.color.setHex(weight > 0.5 ? 0xbcd8ff : 0xe7edfd);
    key.color.lerpColors(white.setHex(0xffe7bc), new Color(0xffefd9), weight);
    edge.color.setHex(weight > 0.5 ? 0x789cfa : 0xb0c9ff);
    key.position.set(focus.x - 4, 9, focus.z + 8);
    key.target.position.copy(focus);
    edge.position.set(focus.x + 7, 6, focus.z - 6);
    edge.target.position.copy(focus);
    bench.position.set(focus.x + 9, 8, focus.z + 7);
    bench.target.position.copy(focus);
    scene.environmentIntensity = 0.51 * weight;
    // The rail lamp rides with the camera along the baked stations.
    lamp.intensity = 81 * weight;
    if (nearest && pose) {
      const along =
        nearest.spec.id === "foundry"
          ? lampAlong
          : pose.position.x - nearest.group.position.x;
      lamp.position.set(
        nearest.group.position.x - 2.85 + along,
        5.28,
        nearest.group.position.z + 2.15,
      );
      lamp.target.position.set(
        nearest.group.position.x + 0.25 + along,
        0.9,
        nearest.group.position.z - 0.2,
      );
    }
    key.target.updateMatrixWorld();
    lamp.target.updateMatrixWorld();
  }
  let lampAlong = 0;

  function poseCamera(view: PerspectiveCamera, pose: Pose, aspect: number) {
    view.position.copy(pose.position);
    view.quaternion.copy(pose.quaternion);
    view.fov = pose.fov;
    view.zoom = pose.zoom;
    view.aspect = aspect;
    view.updateProjectionMatrix();
    view.updateMatrixWorld(true);
  }

  function consoleAt(
    id: StationId,
    view: PerspectiveCamera,
    clearance: number,
  ) {
    let terminal = consoles.get(id);
    if (!terminal) {
      terminal = terminals.create(id);
      consoles.set(id, terminal);
      scene.add(terminal.group);
    }
    return terminal.layout(view, frameSize.width, frameSize.height, clearance);
  }

  return {
    scene,
    camera,
    canvas,
    portrait,
    stations,
    ensure,
    station: (id: StationId) => stations.get(id),
    /** Sets the lettering a station will cast, now or when it finishes loading. */
    describe(
      id: StationId,
      copy: Readonly<Record<string, string>> | undefined,
    ) {
      copies.set(id, copy);
      return stations.get(id)?.cast(copy);
    },
    resize(width: number, height: number, ratio: number) {
      Object.assign(frameSize, { width, height, ratio });
      renderer.setPixelRatio(
        Math.min(1.5, ratio, Math.sqrt(budget / Math.max(1, width * height))),
      );
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    aspect: () => camera.aspect,
    prepareConsole(station: StationId, pose: Pose, clearance: number) {
      if (stations.get(station)?.faces.size) return;
      poseCamera(setupCamera, pose, camera.aspect);
      consoleAt(station, setupCamera, clearance);
    },
    authoredFace(station: StationId, name: string) {
      const box = stations.get(station)?.faces.get(name);
      if (!box) return;
      box.getCenter(corner);
      corner.z = box.max.z;
      const depth = -probe.copy(corner).applyMatrix4(camera.matrixWorldInverse)
        .z;
      const scale =
        (frameSize.height * camera.projectionMatrix.elements[5]) / (2 * depth);
      const w = (box.max.x - box.min.x) * 0.94;
      const h = (box.max.y - box.min.y) * 0.92;
      return projectFace(
        camera,
        new Matrix4().makeTranslation(corner),
        frameSize.width,
        frameSize.height,
        w,
        h,
        Math.round(w * scale),
        Math.round(h * scale),
      );
    },
    draw(
      state: FrameState,
      display?: { station: StationId; clearance: number },
    ) {
      const { pose } = state;
      poseCamera(camera, pose, camera.aspect);
      roomKeys.place(
        state.steps ?? [],
        state.width,
        state.height,
        state.selector,
      );
      const face =
        display &&
        !stations.get(display.station)?.faces.size &&
        consoleAt(display.station, camera, display.clearance);

      let nearest: Station | undefined;
      let nearestDistance = Infinity;
      for (const station of stations.values()) {
        const distance =
          station.centre.distanceTo(pose.position) - station.radius;
        station.group.visible = distance < 48 + 100 * state.haze;
        if (station.faces.size)
          station.setLetteringVisible(
            display?.station !== station.spec.id || state.directory > 0,
          );
        const terminal = consoles.get(station.spec.id);
        if (terminal) terminal.group.visible = station.group.visible;
        if (station.spec.baked && distance < nearestDistance) {
          nearestDistance = distance;
          nearest = station;
        }
      }
      aim.set(0, 0, -7).applyQuaternion(pose.quaternion).add(pose.position);
      aim.y = Math.max(0.5, aim.y);
      const weight = bakedWeight(pose.position);
      light(weight, rig.copy(aim), nearest, pose);

      background.lerpColors(plainBackground, bakedBackground, weight);
      (scene.background as Color).copy(background);
      const fog = scene.fog as Fog;
      fog.color.copy(background);
      fog.near = MathUtils.lerp(41, 46, weight) + 25 * state.haze;
      fog.far = MathUtils.lerp(74, 86, weight) + 55 * state.haze;

      directory?.draw(
        {
          width: frameSize.width,
          height: state.haze > 0.02 ? frameSize.height : frameSize.height,
        },
        state.directory,
      );
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      return face;
    },
    /** Marks the foundry's rail position so the lamp follows its case. */
    followRail(time: number) {
      lampAlong = time * 18;
    },
    /** Screen box of a page control's 3D part, or nothing if it is not showing. */
    locate(id: StationId, name: string): KeyBox | undefined {
      const object = stations.get(id)?.key(name) ?? directory?.locate(name);
      if (!object?.visible) return;
      for (let node: Object3D | null = object; node; node = node.parent)
        if (!node.visible) return;
      const surface = object.children.find(
        (child) => child.userData.hitSurface === true,
      );
      const measure = (target: Object3D) => {
        measured.setFromObject(target);
        projected.makeEmpty();
        if (measured.isEmpty()) return projected;
        for (const x of [measured.min.x, measured.max.x])
          for (const y of [measured.min.y, measured.max.y])
            for (const z of [measured.min.z, measured.max.z])
              projected.expandByPoint(corner.set(x, y, z).project(camera));
        return projected;
      };
      const box = measure(surface ?? object).clone();
      if (box.isEmpty()) return;
      if (surface) {
        const whole = measure(object);
        box.min.x = whole.min.x;
        box.max.x = whole.max.x;
      }
      const { width, height } = frameSize;
      if (box.max.x < -1 || box.min.x > 1 || box.max.y < -1 || box.min.y > 1)
        return;
      probe.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, 0);
      const keyWidth = Math.max(44, ((box.max.x - box.min.x) * width) / 2.24);
      const keyHeight = Math.max(
        id === "departure" && name.startsWith("footer-") ? 32 : 44,
        ((box.max.y - box.min.y) * height) / 2.24,
      );
      return {
        left: ((probe.x + 1) * width - keyWidth) / 2,
        top: ((1 - probe.y) * height - keyHeight) / 2,
        width: keyWidth,
        height: keyHeight,
      };
    },
    dispose() {
      lifecycle.abort();
      for (const station of stations.values()) station.dispose();
      stations.clear();
      directory?.dispose();
      environment.dispose();
      groundGeometry.dispose();
      groundMaterial.dispose();
      floor.dispose();
      hall.dispose();
      terminals.dispose();
      roomKeys.dispose();
      railMaterial.dispose();
      key.shadow.dispose();
      lamp.shadow.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

export type World = Awaited<ReturnType<typeof createWorld>>;
