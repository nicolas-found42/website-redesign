import { Quaternion, Vector3 } from "three";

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
