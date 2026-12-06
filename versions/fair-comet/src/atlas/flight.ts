import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { workshop } from "./layout";
import { copyPose, makePose, type Pose } from "./world";

const smoother = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);
const lift = new Vector3(0, 1, 0);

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
  const height = MathUtils.clamp(distance * 0.19, 6.8, 11);
  const reach = MathUtils.clamp(distance * 0.14, 2.5, 4.8);
  const heading = new Vector3(0, 0, -1).applyQuaternion(start.quaternion);
  const arrival = new Vector3(0, 0, -1).applyQuaternion(end.quaternion);
  const p1 = start.position
    .clone()
    .addScaledVector(heading, -reach)
    .addScaledVector(lift, height);
  const p2 = end.position
    .clone()
    .addScaledVector(arrival, -reach)
    .addScaledVector(lift, height);
  p1.y = Math.min(p1.y, workshop.ceiling - 2);
  p2.y = Math.min(p2.y, workshop.ceiling - 2);
  const leveled = new Quaternion();
  const routeView = new Quaternion();
  const routeMatrix = new Matrix4();
  const aboveArrival = end.position.clone().addScaledVector(arrival, 4);
  const forward = new Vector3();
  const travel = MathUtils.clamp(distance / 65, 0, 1);
  return {
    duration: MathUtils.clamp(1.22 + distance / 95, 1.45, 2.65),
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
      const bump = Math.sin(Math.PI * e);
      routeMatrix.lookAt(out.position, aboveArrival, lift);
      routeView.setFromRotationMatrix(routeMatrix);
      out.quaternion.slerp(routeView, 0.78 * bump ** 0.72 * travel);
      forward.set(0, 0, -1).applyQuaternion(out.quaternion).add(out.position);
      routeMatrix.lookAt(out.position, forward, lift);
      leveled.setFromRotationMatrix(routeMatrix);
      out.quaternion.slerp(leveled, 0.85 * bump);
      out.fov = MathUtils.lerp(start.fov, end.fov, e) + 8 * bump * travel;
      out.zoom = MathUtils.lerp(start.zoom, end.zoom, e);
      return { pose: out, haze: bump * travel };
    },
  };
}
