import {
  PI,
  pick,
  wood,
  dark,
  honey,
  trim,
  ivory,
  group,
  piece,
  box,
  egg,
  dot,
  rod,
  shadow,
  glass,
  glow,
} from "./paint.js";
import { field } from "./walk.js";
import { tree, bush, flower, pumpkin, garden, fence, barrel, well, pot } from "./orchard.js";

const tiles = [
  [0xeb7542, 0xf59148, 0xe96238, 0xc7452c],
  [0x4eaba1, 0x66c2ae, 0x42978e, 0x2c716f],
  [0x5592b2, 0x63aac7, 0x4c82a6, 0x305e81],
  [0xe8a441, 0xffbd4a, 0xdf8532, 0xb34f29],
  [0xc65a53, 0xdf6861, 0xc34e44, 0xa43c31],
];
const plaster = [0xffe0ae, 0xffdab2, 0xffedc9, 0xfdbca2, 0xffe8b4];
function windowPane(g, x, y, z, s = 1) {
  const f = group(g, x, y, z, 0, s);
  box(f, 0xd59a69, 0, 0, 0, 1.11, 1.26, 0.18);
  box(f, dark, 0, 0, 0.082, 1, 1.14, 0.14);
  box(f, glass, 0, 0.02, 0.15, 0.815, 0.915, 0.071);
  box(f, trim, 0, 0.01, 0.2, 0.069, 0.98, 0.09);
  box(f, trim, 0, 0.06, 0.2, 0.902, 0.07, 0.09);
  box(f, honey, 0, -0.567, 0.14, 1.23, 0.14, 0.33);
  for (let i = -1; i <= 1; i++) dot(f, pick([0x47984b, 0x70a941]), i * 0.26, -0.384, 0.28, 0.236, 0.157, 0.128);
  for (let i = -1; i <= 1; i++) flower(f, i * 0.27, -0.532, 0.35, 0.66, i ? 0xff784d : ivory);
}
function roof(g, index) {
  const palette = tiles[index % tiles.length],
    width = 2.68,
    dy = 1.65,
    depth = 4.85;
  const angle = Math.atan2(dy, width),
    length = Math.hypot(width, dy);
  for (const dir of [-1, 1]) {
    const slope = group(g, (dir * width) / 2, 4.46 - dy / 2, 0);
    slope.rotation.z = -angle * dir;
    box(slope, wood, 0, -0.13, 0, length + 0.28, 0.26, depth);
    box(slope, palette[3], 0, 0.005, 0, length + 0.31, 0.239, depth + 0.05);
    for (let j = 0; j < 11; j++) {
      const z = (j - 5) * 0.445;
      const color = palette[(j + index) % 3 === 0 ? 0 : ((j % 3) + index) % 3];
      box(slope, color, 0, 0.119, z, length + 0.12, 0.22, 0.443);
      rod(slope, color, 0, 0.18, z + 0.181, 0.118, length + 0.18, 0, 0, PI / 2);
      for (let k = -1; k <= 1; k++) box(slope, color, k * 0.77 + dir * 0.35, 0.236, z, 0.078, 0.043, 0.321);
    }
    box(slope, honey, 0, 0.042, depth / 2 + 0.052, length + 0.41, 0.422, 0.239);
    box(slope, trim, 0, 0.087, depth / 2 + 0.175, length + 0.3, 0.109, 0.029);
    rod(slope, wood, dir * (length / 2 + 0.085), 0.003, 0, 0.181, depth + 0.31, PI / 2);
  }
  rod(g, palette[3], 0, 4.626, 0, 0.228, 5.067, PI / 2);
  for (let j = -3; j <= 3; j++) rod(g, palette[1], 0, 4.665, j * 0.709, 0.229, 0.67, PI / 2);
  box(g, 0xb96342, 1.22, 4.34, -0.91, 0.71, 1.64, 0.69);
  box(g, 0x974229, 1.22, 5.089, -0.91, 0.91, 0.219, 0.92);
  box(g, 0x663633, 1.22, 5.19, -0.91, 0.559, 0.078, 0.55);
}
export function cottage(root, lot, hero = false) {
  const { x, z, i } = lot,
    k = i % 5,
    sz = hero ? 1 : 0.81 + (i % 3) * 0.042;
  const g = group(root, x, 0, z - 3 - 2 * sz, hero ? -0.03 : ((i % 5) - 2) * 0.069, sz);
  g.userData.tag = lot;
  shadow(g, 0, 0.22, 4.8, 3.57);
  box(g, 0xba9574, 0, 0.234, 0, 4.89, 0.47, 4.09);
  box(g, plaster[k], 0, 1.58, 0, 4.69, 2.84, 4);
  piece(g, "gable", plaster[k], 0, 2.79, 0, 4.87, 1.594, 3.95);
  for (const d of [-1, 1]) {
    box(g, honey, d * 2.21, 1.54, 1.94, 0.186, 2.7, 0.17);
    windowPane(g, d * 1.435, 1.56, 2, 0.88);
    const side = group(g, d * 2.323, 1.54, 0, (d * PI) / 2);
    windowPane(side, 0, 0, 0, 0.96);
  }
  piece(g, "arch", 0xb37948, 0, 0.126, 2.045, 1.54, 2.31, 0.293);
  piece(g, "arch", dark, 0, 0.182, 2.187, 1.31, 2.105, 0.177);
  piece(g, "arch", [0xa7562d, 0x268885, 0x47838e, 0x9d5835, 0x8c5141][k], 0, 0.178, 2.277, 1.16, 2.015, 0.116);
  for (let j = -2; j <= 2; j++) {
    const h = 1.93 - 0.056 * j * j;
    box(g, k === 0 ? 0xbf6631 : 0xbd8b56, j * 0.21, 0.19 + h / 2, 2.33, 0.017, h, 0.028);
  }
  rod(g, dark, 0.337, 1.08, 2.362, 0.103, 0.046, PI / 2);
  egg(g, 0xffbe36, 0.337, 1.08, 2.461, 0.108, 0.108, 0.09);
  for (const [r, c, b] of [
    [0.55, wood, 2.041],
    [0.438, trim, 2.115],
    [0.353, glass, 2.143],
  ])
    rod(g, c, 0, 3.14, b, r, 0.161, PI / 2);
  box(g, wood, 0, 3.14, 2.23, 0.078, 0.758, 0.054);
  box(g, wood, 0, 3.14, 2.23, 0.758, 0.074, 0.054);
  box(g, 0xe9c796, 0, 0.109, 2.62, 1.99, 0.229, 0.57);
  box(g, 0xffe6af, 0, 0.214, 2.328, 1.77, 0.233, 0.47);
  pot(g, 0.992, 0.048, 2.52, 1.12);
  pot(g, -1.19, 0.025, 2.53, 0.84);
  rod(g, dark, 0.867, 2.276, 2.254, 0.055, 0.383, PI / 2);
  box(g, glow, 0.869, 2.151, 2.423, 0.194, 0.278, 0.172);
  box(g, dark, 0.869, 2.322, 2.423, 0.269, 0.078, 0.23);
  roof(g, k);
  if (hero) {
    barrel(g, -2.56, 1.97, 0.99, true);
    barrel(g, -3.17, 1.62, 0.874);
    barrel(g, 2.463, 2.015, 0.92, true);
    for (let j = 0; j < 3; j++) {
      const x = 2.927 + j * 0.39,
        y = 0.193;
      rod(g, wood, x, y, 0.38, 0.193, 1.18, PI / 2);
      rod(g, trim, x, y, 0.977, 0.147, 0.039, PI / 2);
    }
    const sign = group(g, -1.315, 0.01, 4.017, -0.25);
    rod(sign, wood, 0, 0.454, 0, 0.063, 0.945);
    box(sign, 0xb94c33, 0, 0.901, 0, 0.55, 0.391, 0.43);
    piece(sign, "gable", 0x9b482b, 0, 1.078, 0, 0.628, 0.184, 0.513);
    box(sign, dark, 0, 0.93, 0.234, 0.331, 0.059, 0.044);
    shadow(sign, 0, 0, 0.386, 0.331);
  }
}

export function yard(g, lot) {
  const { x, z, slot: i } = lot;
  if (i === 0) {
    tree(g, -5.136, -0.31, 1.23);
    tree(g, 4.339, -1.8, 1.17, 0xffb92e);
    tree(g, -4.98, -5.02, 0.974, 0xff7f36);
    tree(g, 2.665, -5.266, 0.858, 0xfeb729);
    const w = group(g);
    w.userData.tag = { kind: "site", key: "water", title: "Village well" };
    well(w, 3.407, 1.165);
    garden(g, -3.52, 5.586, 3, 2);
    garden(g, 2.668, 5.536, 4, 2);
    fence(g, -4.57, 6.89, 4.632);
    fence(g, 3.38, 6.89, 5.215);
    fence(g, -6.74, -0.831, 6.6, PI / 2);
    fence(g, 5.82, -0.915, 6.51, PI / 2);
    fence(g, -6.72, 5.65, 2.49, PI / 2);
    fence(g, 5.851, 5.66, 2.493, PI / 2);
    for (const [xx, zz] of [
      [-4.2, 0.74],
      [-5.65, 1.03],
      [4.877, 1.798],
      [4, 0.002],
      [-5.89, 5.86],
      [-2.08, -4.33],
    ])
      bush(g, xx, zz, 0.887);
    pumpkin(g, 2.201, 0.015, 1.36, 0.448);
    pumpkin(g, 2.622, 0.01, 1.96, 0.325, 0xffba17);
    barrel(g, -3.953, 1.882, 0.847, true);
    for (const [xx, zz] of [
      [-3.19, 1.884],
      [2.204, 2.143],
      [-5.91, 1.55],
      [4.967, 2.123],
      [-5.91, 5.1],
      [5.099, 4.982],
      [-6.093, 6.895],
      [0.088, 5.055],
    ]) {
      for (let j = -1; j <= 1; j++) flower(g, xx + 0.282 * j, zz + 0.15 * Math.cos(j * 3), j ? 0.75 : 1.14);
    }
    return;
  }
  const dir = i % 2 ? 1 : -1;
  tree(g, x + 3.14 * dir, z - 3.47, 0.746 + (i % 4) * 0.047, i % 4 ? 0xffb624 : 0xff7d36);
  bush(g, x - 2.48 * dir, z - 3.84, 0.914);
  garden(g, field(lot).x, z - 2.238, 2, 1);
  if (z < 0 || z > 5) tree(g, x - 3.606 * dir, z - 6.539, 0.82, i % 3 ? 0xff9d2f : 0);
  for (let j = 0; j < 3; j++) flower(g, x + dir * (2.176 + 0.326 * j), z - 1.76 + 0.231 * Math.cos(j * 4), 1);
}

export function stall(g, vendor) {
  const color = [0xd74a34, 0x168c89, 0xf09522, 0x8162ac, 0xcb4771][vendor.i % 5];
  const s = group(g, vendor.x, 0, vendor.z, 0, 0.44);
  s.userData.tag = vendor;
  shadow(s, 0, 0.1, 1.99, 1.152);
  box(s, honey, 0, 0.44, 0, 2.4, 0.884, 1.158);
  for (let i = -3; i <= 3; i++) box(s, wood, i * 0.322, 0.424, 0.58, 0.06, 0.815, 0.079);
  for (const d of [-1, 1]) box(s, wood, d * 1.054, 1.383, 0, 0.124, 2.891, 0.15);
  for (let j = -4; j <= 4; j++) {
    const c = j % 2 ? ivory : color;
    box(s, c, j * 0.323, 2.691, 0, 0.327, 0.198, 2.21, 0.266);
    egg(s, c, j * 0.323, 2.336, 1.028, 0.169, 0.231, 0.095);
  }
  for (let k = -1; k <= 1; k++) {
    const dx = k * 0.704;
    box(s, trim, dx, 0.97, 0, 0.68, 0.198, 0.97);
    for (let j = 0; j < 9; j++)
      dot(
        s,
        vendor.product.startsWith("milk")
          ? ivory
          : vendor.product.startsWith("grain")
            ? 0xffc64b
            : [0xf3502a, 0xffad2b, 0x7fbc36][k + 1],
        dx + ((j % 3) - 1) * 0.202,
        1.143 + (j === 4 ? 0.09 : 0),
        0.236 * (Math.floor(j / 3) - 1),
        0.128,
        0.127,
        0.127,
      );
  }
}
export function civic(g, key, site) {
  const { x, z } = site;
  const b = group(g, x, 0, z - 4.405);
  b.userData.tag = site;
  if (key === "market") {
    for (const side of [-1, 1]) {
      barrel(b, side * 5.31, 2.1, 0.49, true);
      box(b, wood, side * 4.377, 2.052, 1.871, 0.111, 4.104, 0.118);
    }
    for (let i = 0; i <= 22; i++) {
      const x = -4.4 + 0.4 * i,
        y = 3.43 + 0.032 * x * x;
      rod(b, dark, x, y, 1.879, 0.016, 0.423, 0, 0, PI / 2 + x * 0.064);
      piece(b, "pot", [0xe75344, 0xffc146, 0x3da39d, ivory][i % 4], x, y - 0.161, 1.873, 0.151, 0.301, 0.047);
    }
    return;
  }
  if (key === "power") {
    piece(b, "cone", ivory, 0, 2, 0, 1.61, 4, 1.61);
    piece(b, "cone", 0xb64c32, 0, 4.406, 0, 1.377, 1.459, 1.377);
    piece(b, "arch", wood, 0, 0, 1.481, 1, 1.799, 0.218);
    rod(b, honey, 0, 3.281, 1.43, 0.271, 1, PI / 2);
    fence(b, 2.998, 2.423, 2.83);
    tree(b, -3.23, -1.443, 0.94);
    return;
  }
  const station = key === "rail",
    hall = key === "hall",
    w = station ? 8.003 : 6.066;
  shadow(b, 0, 0.125, w * 0.85, 3.737);
  box(b, 0xcb9d72, 0, 0.217, 0, w + 0.451, 0.44, 4.425);
  box(b, station ? 0xffbd75 : hall ? 0xf6a773 : 0x99ccbe, 0, 1.772, 0, w, 3.068, 3.728);
  box(b, trim, 0, 3.156, 0, w + 0.201, 0.264, 4.02);
  for (const d of [-1, 1]) {
    windowPane(b, d * 1.92, 1.752, 1.865, 0.922);
    if (station) windowPane(b, d * 3.21, 1.752, 1.865, 0.925);
    else rod(b, ivory, d * 2.652, 1.724, 2.171, 0.169, 2.988);
  }
  piece(b, "arch", wood, 0, 0.224, 1.971, 1.554, 2.29, 0.245);
  piece(b, "arch", dark, 0, 0.192, 2.096, 1.31, 2.114, 0.159);
  piece(b, "arch", hall ? 0x398980 : 0xb96638, 0, 0.198, 2.196, 1.112, 1.935, 0.085);
  for (const d of [-1, 1]) {
    box(b, wood, d * 0.554, 1.021, 2.234, 0.068, 1.298, 0.107);
    box(b, glow, d * 1.076, 2.156, 1.996, 0.194, 0.311, 0.163);
    box(b, dark, d * 1.076, 2.333, 1.996, 0.295, 0.093, 0.245);
  }
  box(b, wood, 0, 1.122, 2.242, 0.069, 1.976, 0.097);
  for (const d of [-1, 1]) egg(b, 0xffcb47, d * 0.134, 1.097, 2.31, 0.078, 0.078, 0.078);
  box(b, trim, 0, 0.121, 2.415, 2.344, 0.241, 0.729);
  for (const d of [-1, 1]) box(b, hall ? 0x3d948e : 0xd56437, 0, 3.63, d * 1.047, w + 0.771, 0.309, 2.446, d * 0.388);
  if (hall || station) {
    box(b, ivory, 0, 4.249, 0, 2.161, 2.447, 2.161);
    piece(b, "cone", hall ? 0x368c82 : 0xca5b36, 0, 5.795, 0, 1.715, 0.92, 1.715, 0, PI / 4);
    rod(b, wood, 0, 4.577, 1.137, 0.756, 0.229, PI / 2);
    rod(b, ivory, 0, 4.577, 1.288, 0.624, 0.14, PI / 2);
    box(b, dark, 0, 4.798, 1.372, 0.052, 0.442, 0.067);
    box(b, dark, 0.147, 4.54, 1.372, 0.345, 0.051, 0.072, 0, 0, -0.374);
  }
  for (const s of [-1, 1]) bush(b, s * (w / 2 + 0.47), 1.921, 1.25);
}
