import { Path3D } from "@babylonjs/core/Maths/math.path.js";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector.js";
import { deck } from "./roads.js";
export * from "./roads.js";

const curves = new WeakMap();
export function sample(route, distance) {
  let path = curves.get(route);
  if (!path) {
    path = new Path3D(
      route.getPoints().map((p) => new Vector3(p.x, 0, p.z)),
      new Vector3(0, 1, 0),
    );
    curves.set(route, path);
  }
  const t = Math.min(1, Math.max(0, distance / route.length()));
  const p = path.getPointAt(t),
    v = path.getTangentAt(t, true);
  return { x: p.x, z: p.z, y: deck(p.z), angle: Math.atan2(v.x, v.z) };
}
export const heading = (prev, angle, dt) => {
  const target = Quaternion.RotationYawPitchRoll(angle, 0, 0);
  return prev ? Quaternion.Slerp(prev, target, 1 - Math.exp(-11 * dt)) : target;
};
