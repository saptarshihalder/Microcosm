import {
  PI,
  TAU,
  pick,
  rng,
  wood,
  dark,
  honey,
  leaf,
  petals,
  ivory,
  group,
  piece,
  box,
  egg,
  dot,
  rod,
  shadow,
  beam,
} from "./paint.js";

export function tree(root, x, z, size = 1, fruit = 0xffa22d) {
  const g = group(root, x, 0, z, rng() * TAU, size);
  const green = pick([
    [0x388044, 0x62ad39, 0x8ac746],
    [0x34764a, 0x4a9c46, 0x70b944],
    [0x4e9036, 0x76b637, 0x9bca4c],
  ]);
  shadow(g, 0, 0, 1.9, 1.55);
  piece(g, "cone", wood, 0, 1.19, 0, 0.49, 2.38, 0.49);
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    egg(g, wood, 0.36 * Math.sin(a), 0.19, 0.36 * Math.cos(a), 0.22, 0.19, 0.4, 0, a);
    dot(g, green[0], 0.42 * Math.sin(a), 0.18, 0.42 * Math.cos(a), 0.2, 0.24, 0.23);
  }
  beam(g, honey, [-0.05, 1, 0], [0.85, 2.26, 0.12], 0.16);
  beam(g, wood, [0.1, 1.2, 0.02], [-0.85, 2.28, -0.03], 0.18);
  piece(g, "crown", green[0], 0, 2.49, 0, 1.61, 1.19, 1.57);
  piece(g, "crown", green[1], 0, 2.91, 0, 1.65, 1.2, 1.61, 0, 0.34);
  piece(g, "crown", green[2], -0.06, 3.35, 0.06, 1.34, 1.06, 1.33, 0, 0.11);
  if (!fruit) return;
  for (let i = 0; i < 10; i++) {
    const a = i * 2.4,
      b = (i % 3) * 0.43 + 2.38,
      r = b > 3 ? 1.52 : 1.63;
    const dx = Math.cos(a) * r,
      dz = Math.sin(a) * r;
    egg(g, fruit, dx, b, dz, 0.215, 0.247, 0.211, -0.08, a, 0.1);
    dot(g, 0x346f31, dx + 0.075, b + 0.22, dz, 0.14, 0.039, 0.069, 0, a, 0.42);
  }
}
export function bush(g, x, z, k = 1) {
  shadow(g, x, z, 0.83 * k, 0.54 * k);
  const col = pick(leaf);
  for (let j = -1; j <= 1; j++)
    dot(g, col, x + j * k * 0.32, k * 0.22, z, 0.35 * k, (j === 0 ? 0.48 : 0.34) * k, 0.38 * k);
}
export function flower(g, x, z, k = 1, col = pick(petals)) {
  const y = k * 0.26;
  dot(g, 0x589c38, x, y * 0.4, z, 0.06 * k, y * 0.58, 0.06 * k);
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5;
    dot(
      g,
      col,
      x + k * 0.107 * Math.sin(a),
      y + k * 0.059 * Math.cos(a),
      z - k * 0.084 * Math.cos(a),
      k * 0.088,
      k * 0.063,
      k * 0.093,
    );
  }
  dot(g, 0xffa41f, x, y + 0.046 * k, z + 0.03 * k, 0.065 * k, 0.06 * k, 0.065 * k);
}
export function pumpkin(g, x, y, z, s, c = 0xff8926) {
  for (let j = 0; j < 7; j++) {
    const a = (j * TAU) / 7;
    dot(g, c, x + Math.cos(a) * s * 0.4, y + s * 0.54, z + Math.sin(a) * s * 0.4, s * 0.37, s * 0.56, s * 0.37);
  }
  rod(g, 0x678432, x + 0.02, y + s * 1.17, z, s * 0.11, s * 0.33, 0, 0, -0.22);
}
export function garden(g, x, z, cols = 3, rows = 2) {
  const plot = group(g, x, 0, z);
  const h = 0.93 * rows;
  for (let i = 0; i < cols; i++) {
    const dx = (i - (cols - 1) / 2) * 1.01;
    box(plot, 0x976139, dx, 0.048, 0, 0.96, 0.18, h - 0.05);
    for (let j = 0; j < rows; j++) {
      const dz = j * 0.93 - (rows - 1) * 0.465;
      shadow(plot, dx, dz, 0.48, 0.41, 0.15);
      if ((i + 1) % 3 === 1) {
        pumpkin(plot, dx, 0.13, dz, 0.49, j % 2 ? 0xff8c21 : 0xffb82e);
        continue;
      }
      const carrot = i % 3 === 1;
      if (carrot) piece(plot, "pot", 0xff7920, dx, 0.23, dz, 0.2, 0.22, 0.2);
      for (let v = 0; v < 6; v++) {
        const a = (TAU * v) / 6,
          dy = carrot ? 0.44 : 0.28;
        dot(
          plot,
          carrot ? pick([0x368440, 0x6cb331]) : pick([0x579e3f, 0x8bc638]),
          dx + 0.138 * Math.sin(a),
          dy,
          dz + 0.138 * Math.cos(a),
          0.123,
          carrot ? 0.26 : 0.24,
          0.12,
          carrot ? 0.69 : 1.1,
          a,
        );
      }
      if (!carrot) egg(plot, 0x9ccc3e, dx, 0.39, dz, 0.195, 0.205, 0.195);
    }
  }
}
export function fence(g, x, z, length, ry = 0) {
  const f = group(g, x, 0, z, ry),
    n = Math.ceil(length / 1.32);
  for (const h of [0.26, 0.57]) box(f, 0xc78247, 0, h, 0, length, 0.145, 0.113);
  for (let i = 0; i <= n; i++) {
    const dx = length * (i / n - 0.5);
    box(f, 0xb26a38, dx, 0.43, 0, 0.21, 0.9, 0.2);
    piece(f, "cone", 0xe69a53, dx, 0.89, 0, 0.164, 0.13, 0.164, 0, PI / 4);
    dot(f, 0xffcf7c, dx, 0.57, 0.111, 0.045, 0.045, 0.025);
    shadow(f, dx, 0, 0.33, 0.25);
  }
}
export function barrel(g, x, z, s = 1, fruit = false) {
  const b = group(g, x, 0, z, 0, s);
  shadow(b, 0, 0, 0.64, 0.59);
  piece(b, "pot", honey, 0, 0.35, 0, 0.44, 0.65, 0.44);
  for (const y of [0.12, 0.53]) rod(b, 0x527076, 0, y, 0, y > 0.4 ? 0.454 : 0.39, 0.082);
  rod(b, dark, 0, 0.67, 0, 0.392, 0.026);
  if (fruit)
    for (let i = 0; i < 11; i++)
      dot(
        b,
        pick([0xffb12e, 0xf95435, 0xaccf35]),
        0.26 * Math.cos(i * 2.4),
        i < 7 ? 0.74 : 0.86,
        0.24 * Math.sin(i * 2.4),
        0.133,
        0.14,
        0.126,
      );
  else rod(b, 0xb36638, 0, 0.693, 0, 0.37, 0.023);
}

export function well(g, x, z) {
  const w = group(g, x, 0, z, -0.15);
  shadow(w, 0, 0, 1.52, 1.23);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 12; i++) {
      const a = ((i + j * 0.5) * TAU) / 12,
        r = 0.808 + j * 0.035;
      box(
        w,
        pick([0xd9c6a2, 0xefdbbb, 0xb9b39e]),
        r * Math.sin(a),
        0.18 + j * 0.31,
        r * Math.cos(a),
        0.46,
        0.34,
        0.33,
        0,
        a,
      );
    }
  rod(w, 0x418d9e, 0, 0.49, 0, 0.715, 0.07);
  for (const i of [-1, 1]) {
    box(w, wood, i * 0.838, 1.43, 0, 0.16, 1.68, 0.16);
    box(w, 0x92492d, i * 0.53, 2.28, 0, 1.31, 0.18, 1.27, 0, 0, -i * 0.49);
    for (let j = -2; j <= 2; j++) box(w, 0xd67640, i * 0.55, 2.37, j * 0.266, 1.26, 0.154, 0.257, 0, 0, -i * 0.49);
  }
  rod(w, wood, 0, 2.68, 0, 0.126, 1.46, PI / 2);
  rod(w, dark, 0, 1.62, 0, 0.08, 2.24, 0, 0, PI / 2);
  rod(w, 0xf5cd8b, 0, 1.61, 0, 0.154, 0.43, 0, 0, PI / 2);
}
export function windlass(root) {
  const w = group(root, 3.407, 0, 1.165, -0.15);
  const rope = rod(w, 0xedbc68, 0, 1.22, 0, 0.028, 0.72);
  const bucket = group(w);
  piece(bucket, "pot", wood, 0, 0, 0, 0.25, 0.36, 0.25);
  rod(bucket, 0x647579, 0, 0.176, 0, 0.255, 0.061);
  rod(bucket, dark, 0, 0.21, 0, 0.21, 0.028);
  return (t) => {
    bucket.position.y = 0.84 + 0.234 * Math.sin(t * 0.83);
    rope.scale.y = 1.61 - bucket.position.y - 0.186;
    rope.position.y = 1.61 - rope.scale.y / 2;
  };
}

export function pot(g, x, y, z, s = 1) {
  const b = group(g, x, y, z, 0, s);
  piece(b, "pot", 0xd06436, 0, 0.2, 0, 0.267, 0.39, 0.267);
  rod(b, 0xffa05b, 0, 0.37, 0, 0.304, 0.105);
  for (let i = 0; i < 6; i++)
    dot(b, pick(leaf), Math.sin(i) * 0.145, 0.55, Math.cos(i) * 0.145, 0.118, 0.26, 0.11, 0.64, i);
  flower(b, 0, 0.57, 0.02, 1.21, ivory);
}
