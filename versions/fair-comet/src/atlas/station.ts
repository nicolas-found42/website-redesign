import {
  AnimationMixer,
  Box3,
  Group,
  LinearSRGBColorSpace,
  LoopOnce,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PropertyBinding,
  Quaternion,
  Sphere,
  Texture,
  Vector3,
  type AnimationAction,
  BufferGeometry,
  Material,
  type Object3D,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { sitePath } from "../paths";
import { styleModeledText } from "../depth/modeled-text-colors";
import { loadLettering } from "../depth/solid-lettering";
import { mountRoomLettering } from "../depth/world-copy";
import {
  followDispatchCase,
  openDispatchThreshold,
} from "../depth/dispatch-threshold";
import { floorY, type StationId, type StationSpec } from "./layout";
import { fitMachineFace, hasMachineFace } from "./machine-faces";
import type { Pose } from "./pose";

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

async function loadLightMap(
  id: StationId,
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

export async function openStation(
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
  const shot = parsed.animations.find(
    (clip) => clip.name === "opening-to-workflows",
  );
  if (!(authored instanceof PerspectiveCamera))
    throw new Error(`The ${spec.id} model has no camera.`);

  const resources = new Set<{ dispose(): void }>();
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
    if (shape instanceof BufferGeometry) resources.add(shape);
    const finish: unknown = part.material;
    for (const material of Array.isArray(finish) ? finish : [finish])
      if (material instanceof Material) resources.add(material);
    part.receiveShadow = true;
    part.castShadow = !/^(Ground|Room|Long_foundation|Back_wall)/.test(
      part.name,
    );
  });

  const [x, z] = spec.position;
  const group = new Group();
  group.name = `Station ${spec.id}`;
  group.position.set(x, 0, z);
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
    resources.add(upright);
    resources.add(foot);
    resources.add(enamel);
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
  if (spec.id === "foundry" || spec.id === "consultation")
    for (const material of styleModeledText(model)) resources.add(material);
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
      resources.add(foot);
      resources.add(finish);
    }
    for (const part of model.children) {
      if (
        /^Text_(Train_teams|Build_useful_skills|Automate_the_work)/.test(
          part.name,
        )
      )
        part.position.y += 0.105;
      // The companion shutter sweeps through X = 15.68 at the proof height.
      // Keep the stand, plate and lettering together beyond the open leaf.
      if (/^(Inspection_|Text_Start_with_the_w)/.test(part.name))
        part.position.x += portrait ? 0.85 : 1.2;
    }
    const drawer = keys.get("course");
    const oldLabel = drawer?.getObjectByName("Text_Strategic_Adviso");
    const font = oldLabel
      ? await loadLettering().catch(() => undefined)
      : undefined;
    if (
      font &&
      drawer &&
      oldLabel instanceof Mesh &&
      oldLabel.material instanceof Material
    ) {
      signal.throwIfAborted();
      const geometry = new TextGeometry("Strategic Advisor setup", {
        font,
        size: 1,
        depth: 0.06,
        bevelEnabled: true,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        bevelSegments: 1,
        curveSegments: 5,
      });
      geometry.computeBoundingBox();
      const ink = geometry.boundingBox!;
      const previous = new Box3().setFromObject(oldLabel, true);
      const height = previous.max.y - previous.min.y;
      const width = previous.max.x - previous.min.x;
      const scale = Math.min(
        height / (ink.max.y - ink.min.y),
        width / (ink.max.x - ink.min.x),
      );
      const anchor = new Vector3(
        previous.min.x,
        previous.min.y + 0.055,
        previous.max.z,
      );
      geometry.translate(-ink.min.x, -ink.min.y, -ink.max.z);
      const label = new Mesh(geometry, oldLabel.material);
      label.name = "Strategic Advisor setup label";
      label.position.copy(drawer.worldToLocal(anchor));
      label.scale.setScalar(scale);
      oldLabel.visible = false;
      drawer.add(label);
      resources.add(geometry);
    }
  }
  if (spec.baked && shot) {
    const image = await loadLightMap(spec.id, portrait, signal);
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
        shape.hasAttribute("uv1") &&
        part.material instanceof MeshStandardMaterial
      ) {
        const finish = part.material.clone();
        finish.lightMap = lightMap;
        finish.lightMapIntensity =
          spec.id === "service-floor" ? (portrait ? 5.83 : 6.07) : 7.9;
        part.material = finish;
        resources.add(finish);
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
      for (const resource of resources) resource.dispose();
    },
  };
}
