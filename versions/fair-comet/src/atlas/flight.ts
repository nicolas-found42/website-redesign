import { MathUtils, Quaternion, Vector3 } from "three";
import { copyPose, makePose, type Pose } from "./world";

const smoother = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
const lift = new Vector3(0, 1, 0);
const pitchAxis = new Vector3(1, 0, 0);

export interface Flight {
  /** Seconds the journey takes. */
  duration: number;
  /** Camera pose a fraction `u` of the way along; `haze` is how high it flies. */
  at(u: number, out: Pose): { pose: Pose; haze: number };
}

/**
 * The camera's journey from one room to another through the same world: it
 * leaves along the way it is facing, rises over the floor, crosses the space
 * between the rooms and settles into the next room's own camera.
 */
export function planFlight(from: Pose, to: Pose): Flight {
  const start = copyPose(makePose(), from);
  const end = copyPose(makePose(), to);
  const distance = start.position.distanceTo(end.position);
  const height = MathUtils.clamp(distance * 0.2, 4, 30);
  const reach = distance * 0.28;
  const heading = new Vector3(0, 0, -1).applyQuaternion(start.quaternion);
  const arrival = new Vector3(0, 0, -1).applyQuaternion(end.quaternion);
  const p1 = start.position
    .clone()
    .addScaledVector(heading, reach)
    .addScaledVector(lift, height);
  const p2 = end.position
    .clone()
    .addScaledVector(arrival, -reach)
    .addScaledVector(lift, height);
  const pitch = new Quaternion();
  const scratch = new Vector3();
  const travel = MathUtils.clamp(distance / 90, 0, 1);
  return {
    duration: MathUtils.clamp(1.45 + distance / 75, 1.6, 3.4),
    at(u, out) {
      const e = smoother(MathUtils.clamp(u, 0, 1));
      const f = 1 - e;
      out.position
        .copy(start.position)
        .multiplyScalar(f * f * f)
        .addScaledVector(p1, 3 * f * f * e)
        .addScaledVector(p2, 3 * f * e * e)
        .addScaledVector(end.position, e * e * e);
      out.quaternion.slerpQuaternions(start.quaternion, end.quaternion, e);
      // Look down at the floor while crossing, level again on arrival.
      const bump = Math.sin(Math.PI * e);
      pitch.setFromAxisAngle(pitchAxis, -0.42 * bump * travel);
      out.quaternion.multiply(pitch);
      out.fov = MathUtils.lerp(start.fov, end.fov, e) + 8 * bump * travel;
      out.zoom = MathUtils.lerp(start.zoom, end.zoom, e);
      void scratch;
      return { pose: out, haze: bump * travel };
    },
  };
}
