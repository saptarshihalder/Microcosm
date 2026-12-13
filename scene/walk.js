import { homes as lots, offices } from "../public/streets.js";
import { Path3D, Curve3 } from "@babylonjs/core/Maths/math.path.js";
import { Vector3, Quaternion } from "@babylonjs/core/Maths/math.vector.js";

export const roads = [-29, -18, -7, 3.6, 19.5];
export const crossings = [-29, -8, 6.9, 27];
export const river = 9.85;
export const deck = (z) => Math.max(0, 1 - ((z - river) / 3.25) ** 2) * 0.48;
export { offices };
export const homes = lots.filter((h) => h.slot < 24);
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
const work = {
  Teacher: "hall",
  Shopkeeper: "market",
  Weaver: "market",
  Electrician: "power",
  "Rail worker": "rail",
};
export function field(lot) {
  lot = lot.base ?? lot;
  const hero = lot.slot === 0;
  const x = hero ? -3.52 : lot.x + (lot.slot % 2 ? -2.38 : 2.38);
  return { x, z: lot.z, stop: hero ? -1.02 : 1.28, key: "field", title: "Crop beds", angle: hero ? 0 : Math.PI };
}
export function destination(c, lot = lots[c.slot ?? c.i]) {
  if (c.activity === "Resting" || c.activity === "Home") return lot;
  if (c.activity === "At the service desk") return sites.ai;
  if (c.job === "Grower") return field(lot);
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
  const stop = (site) => site.stop ?? (site.key === "water" ? 1.16 : site.kind === "home" ? 1.74 : 1.52);
  add(a.x, a.z - stop(a));
  add(a.x, a.z + offset);
  if (a.z !== b.z) {
    const x = crossing(a, b) + offset;
    add(x, a.z + offset);
    add(x, b.z + offset);
  }
  add(b.x + parking, b.z + offset);
  add(b.x + parking, b.z - stop(b) + row);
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
