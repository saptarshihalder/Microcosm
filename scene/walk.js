import { Path3D, Curve3 } from "@babylonjs/core/Maths/math.path.js";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector.js";

export const roads = [-29, -18, -7, 3.6, 19.5];
export const crossings = [-29, -8, 6.9, 27];
export const river = 9.85;
export const deck = (z) => Math.max(0, 1 - ((z - river) / 3.25) ** 2) * 0.48;
const lots = [
  [-1, 3.6],
  [12, 3.6],
  [-15, 3.6],
  [32, -7],
];
for (const z of [3.6, -18, -29, 19.5])
  for (const x of [-24, -15, -1, 12, 22, 32]) {
    if ((z === -29 && x === -1) || lots.some((p) => p[0] === x && p[1] === z)) continue;
    lots.push([x, z]);
  }
export const homes = lots.map(([x, z], i) => ({ x, z, kind: "home", i, title: "Home " + (i + 1) }));
export const sites = {
  market: { x: -1, z: -7, title: "Market square" },
  ai: { x: 16.84, z: -7, title: "AI desk" },
  hall: { x: 12, z: -7, title: "Town hall" },
  bank: { x: -14, z: -7, title: "Bank" },
  power: { x: 22, z: -7, title: "Power mill" },
  water: { x: 3.6, z: 3.6, title: "Village well" },
  rail: { x: -1, z: -29, title: "Railway station" },
};
for (const [key, v] of Object.entries(sites)) Object.assign(v, { kind: "site", key });
export const offices = { refund: "rail", canary_refund: "rail", balance: "bank", bill: "power", water: "water" };
const work = {
  Grower: "market",
  Teacher: "hall",
  Shopkeeper: "market",
  Weaver: "market",
  Electrician: "power",
  "Rail worker": "rail",
};
export function destination(c) {
  if (c.activity === "Resting" || c.activity === "Home") return homes[c.i];
  if (c.activity === "At the service desk") return sites.ai;
  return sites[work[c.job] || "market"];
}
export function crossing(a, b) {
  const cost = (x) => Math.abs(a.x - x) + Math.abs(b.x - x) + Math.abs(x - (a.x + b.x) / 2) * 0.02;
  return crossings.reduce((best, x) => (cost(x) < cost(best) ? x : best));
}
export function route(a, b, offset = 0, parking = 0, row = 0) {
  const points = [];
  const add = (x, z) => {
    const p = new Vector3(x, 0, z);
    if (!points.length || Vector3.Distance(points.at(-1), p) > 0.05) points.push(p);
  };
  add(a.x, a.z - 1.74);
  add(a.x, a.z + offset);
  if (a.z !== b.z) {
    const x = crossing(a, b) + offset;
    add(x, a.z + offset);
    add(x, b.z + offset);
  }
  const stop = b.key === "water" ? 1.16 : 1.77;
  add(b.x + parking, b.z + offset);
  add(b.x + parking, b.z - stop + row);
  const smooth = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i],
      l = points[i - 1],
      r = points[i + 1];
    const start = Vector3.Lerp(p, l, Math.min(0.46, 0.58 / Vector3.Distance(p, l)));
    const end = Vector3.Lerp(p, r, Math.min(0.46, 0.58 / Vector3.Distance(p, r)));
    smooth.push(...Curve3.CreateQuadraticBezier(start, p, end, 6).getPoints());
  }
  smooth.push(points.at(-1));
  return new Path3D(smooth, new Vector3(0, 1, 0));
}

export function sample(path, distance) {
  const t = Math.min(1, Math.max(0, distance / path.length()));
  const p = path.getPointAt(t),
    v = path.getTangentAt(t, true);
  return { x: p.x, z: p.z, y: deck(p.z), angle: Math.atan2(v.x, v.z) };
}
export const heading = (prev, angle, dt) => {
  const target = Quaternion.RotationYawPitchRoll(angle, 0, 0);
  return prev ? Quaternion.Slerp(prev, target, 1 - Math.exp(-11 * dt)) : target;
};
