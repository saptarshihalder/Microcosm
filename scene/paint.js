import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const PI = Math.PI,
  TAU = 2 * PI;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function random(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
}
export const rng = random(7919);
export const pick = (a) => a[Math.floor(rng() * a.length)];
export const wood = 0x995330,
  dark = 0x603825,
  honey = 0xcc7941,
  trim = 0xffe1a2,
  ivory = 0xfff2cb;
export const leaf = [0x649c39, 0x82b93f, 0x4e9c58, 0x91bf3a, 0x5aab60];
export const petals = [0xfff7d5, 0xffd02e, 0xff926e, 0xfff8df, 0xffbfcd];

export function texture(size, draw) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d"), size);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function crown() {
  const g = new T.SphereGeometry(1, 27, 12);
  const v = g.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i),
      a = Math.atan2(z, x),
      w = Math.max(0, 1 - y * y);
    const r = 1 + w * (0.028 * Math.cos(9 * a) + 0.029 * Math.sin(4 * a)) - 0.09 * y;
    v.setXYZ(i, x * r, y + 0.095 * Math.cos(9 * a) * w * w, z * r);
  }
  g.computeVertexNormals();
  return g;
}

function arch() {
  const s = new T.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(-0.5, 0.65);
  s.bezierCurveTo(-0.5, 1.12, 0.5, 1.12, 0.5, 0.65);
  s.lineTo(0.5, 0);
  s.closePath();
  return new T.ExtrudeGeometry(s, {
    depth: 1,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 14,
  }).translate(0, 0, -0.5);
}
function gable() {
  const s = new T.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0, 1);
  s.lineTo(0.5, 0);
  s.closePath();
  return new T.ExtrudeGeometry(s, { depth: 1, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 }).translate(
    0,
    0,
    -0.5,
  );
}

const geo = {
  box: new RoundedBoxGeometry(1, 1, 1, 1, 0.115),
  ball: new T.SphereGeometry(1, 14, 9),
  pebble: new T.SphereGeometry(1, 8, 5),
  smooth: new T.SphereGeometry(1, 24, 16),
  crown: crown(),
  arch: arch(),
  gable: gable(),
  pot: new T.CylinderGeometry(1, 0.76, 1, 14),
  cone: new T.CylinderGeometry(0.55, 1, 1, 14),
  pole: new T.CylinderGeometry(1, 1, 1, 12),
  arc: new T.TorusGeometry(1, 0.07, 6, 16, PI * 0.74),
  disc: new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
};
const matte = new T.MeshStandardMaterial({ roughness: 0.74 });
const fade = texture(64, (c, n) => {
  const g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, "#42260fe0");
  g.addColorStop(0.55, "#3d2d1362");
  g.addColorStop(1, "#372b1300");
  c.fillStyle = g;
  c.fillRect(0, 0, n, n);
});
const shade = new T.MeshBasicMaterial({ map: fade, transparent: true, depthWrite: false, opacity: 0.744 });
export const glass = new T.MeshStandardMaterial({
  color: 0x76c5d7,
  roughness: 0.2,
  emissive: 0xffae55,
  emissiveIntensity: 0.06,
});
export const glow = new T.MeshBasicMaterial({ color: 0xffed9b });
export function group(parent, x = 0, y = 0, z = 0, ry = 0, scale = 1) {
  const g = new T.Group();
  g.position.set(x, y, z);
  g.rotation.y = ry;
  g.scale.setScalar(scale);
  if (parent) parent.add(g);
  return g;
}
export function piece(g, type, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  const o = new T.Object3D();
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  o.rotation.set(rx, ry, rz, "YXZ");
  o.userData = { type, color };
  g.add(o);
  return o;
}
export const box = (g, c, ...args) => piece(g, "box", c, ...args);
export const egg = (g, c, ...args) => piece(g, "ball", c, ...args);
export const dot = (g, c, ...args) => piece(g, "pebble", c, ...args);
export const rod = (g, c, x, y, z, r, h, rx = 0, ry = 0, rz = 0) => piece(g, "pole", c, x, y, z, r, h, r, rx, ry, rz);
export const shadow = (g, x, z, w, d, y = 0.025) => piece(g, "disc", shade, x, y, z, w, 1, d);
export function beam(g, color, a, b, r) {
  const u = new T.Vector3(...a),
    v = new T.Vector3(...b),
    p = u.clone().lerp(v, 0.5);
  const o = rod(g, color, p.x, p.y, p.z, r, u.distanceTo(v));
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.sub(u).normalize());
  return o;
}

export function bake(scene, root, dynamic = false) {
  const groups = new Map(),
    work = [];
  root.updateMatrixWorld(true);
  function walk(o, tag) {
    tag = o.userData.tag || tag;
    const { type, color } = o.userData;
    if (type) {
      const mat = color?.isMaterial ? color : matte;
      const k = type + "-" + mat.id;
      if (!groups.has(k)) groups.set(k, { geometry: geo[type], mat, items: [], tags: [] });
      const a = groups.get(k);
      a.items.push(o);
      a.tags.push(tag);
    }
    for (const child of o.children) walk(child, tag);
  }
  walk(root, null);
  for (const { geometry, mat, items, tags } of groups.values()) {
    const mesh = new T.InstancedMesh(geometry, mat, items.length);
    mesh.castShadow = mat === matte && geometry !== geo.pebble;
    mesh.receiveShadow = mat !== shade;
    mesh.frustumCulled = false;
    mesh.userData.tags = [];
    mesh.userData.shape = Object.keys(geo).find((key) => geo[key] === geometry);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const records = items.map((o, i) => {
      const matrix = dynamic ? o.matrixWorld : o.matrixWorld.clone();
      const pos = new T.Vector3().setFromMatrixPosition(matrix);
      const radius = matrix.getMaxScaleOnAxis() * (geometry === geo.box ? 0.866 : 1.15);
      const color = mat === matte ? new T.Color(o.userData.color) : null;
      mesh.setMatrixAt(i, matrix);
      return { matrix, color, pos, radius, tag: tags[i] };
    });
    work.push({ mesh, records, geometry });
    scene.add(mesh);
  }
  const clip = new T.Frustum(),
    matrix = new T.Matrix4(),
    last = new T.Matrix4();
  const small = new T.SphereGeometry(1, 7, 5);
  const simple = new T.BoxGeometry();
  const update = (camera, distance) => {
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!dynamic && last.equals(matrix)) return;
    last.copy(matrix);
    clip.setFromProjectionMatrix(matrix);
    for (const { mesh, records, geometry } of work) {
      const coarse = distance > 39;
      mesh.geometry =
        coarse && geometry === geo.box
          ? simple
          : coarse && [geo.crown, geo.smooth, geo.ball].includes(geometry)
            ? small
            : geometry;
      let n = 0;
      for (const o of records) {
        if (dynamic) {
          if (o.matrix.getMaxScaleOnAxis() < 1e-6) continue;
          o.pos.setFromMatrixPosition(o.matrix);
        }
        const r = o.radius;
        const depth = o.pos.distanceTo(camera.position);
        if (
          depth > distance + 49 + r ||
          (r < 0.47 && depth > distance * 1.14 + 9 && !dynamic) ||
          (coarse && r < (dynamic ? 0.103 : 0.26))
        )
          continue;
        const margin = r + (dynamic ? 0.17 : 1.922);
        if (clip.planes.some((p) => p.distanceToPoint(o.pos) < -margin)) continue;
        mesh.setMatrixAt(n, o.matrix);
        if (o.color) mesh.setColorAt(n, o.color);
        mesh.userData.tags[n++] = o.tag;
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, n * 16);
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) {
          mesh.instanceColor.clearUpdateRanges();
          mesh.instanceColor.addUpdateRange(0, n * 3);
          mesh.instanceColor.needsUpdate = true;
        }
      }
      mesh.boundingSphere = null;
    }
  };
  (scene.userData.prepare ??= []).push(update);
  const refresh = () => root.updateMatrixWorld(true);
  refresh.dispose = () => {
    const entries = scene.userData.prepare;
    entries.splice(entries.indexOf(update), 1);
    for (const { mesh } of work) {
      scene.remove(mesh);
      mesh.dispose();
    }
    small.dispose();
    simple.dispose();
  };
  return refresh;
}
