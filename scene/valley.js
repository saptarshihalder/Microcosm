import * as T from "three";
import {
  PI,
  TAU,
  pick,
  rng,
  random,
  wood,
  dark,
  honey,
  trim,
  ivory,
  group,
  box,
  egg,
  dot,
  rod,
  shadow,
  glow,
  beam,
  bake,
  texture,
} from "./paint.js";
import { homes, trainRun } from "../public/streets.js";
import { sites, river, roads, crossings, deck } from "./walk.js";
import { tree, flower, bush, windlass } from "./orchard.js";
import { desk } from "./desk.js";
import { cottage, civic, yard, stall } from "./buildings.js";

function fields(scene) {
  const map = texture(2048, (c, n) => {
    const rand = random(917),
      side = 96;
    c.scale(n / side, n / side);
    c.translate(48, 48);
    c.fillStyle = "#aad767";
    c.fillRect(-48, -48, 96, 96);
    for (let i = -32; i < 32; i++)
      for (let j = -32; j < 32; j++) {
        c.fillStyle = ["#abda65", "#a5d361", "#b1d968", "#aed863", "#b3db6c"][Math.floor(rand() * 5)];
        c.fillRect(i * 1.5, j * 1.5, 1.56, 1.56);
      }
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const [width, color] of [
      [0.24, "#a2c35d"],
      [0.095, "#e2ba76"],
      [0, "#f7d38b"],
    ]) {
      const path = (a, b, d, e, s) => {
        c.strokeStyle = color;
        c.lineWidth = s + width;
        c.beginPath();
        c.moveTo(a, b);
        c.lineTo(d, e);
        c.stroke();
      };
      for (const z of roads) path(-36, z, 37, z, 1.88);
      for (const x of crossings) path(x, -31, x, 22, 1.687);
      for (const lot of [...homes, ...Object.values(sites)])
        path(lot.x, lot.z, lot.x, lot.z - 3.68, lot.kind === "home" ? 1.399 : 2.399);
      path(-6, -12, 4, -12, 8.39);
      path(-1, 3.6, -1, 8, 1.358);
    }
    for (let i = 0; i < 19700; i++) {
      c.fillStyle = rand() > 0.56 ? "rgba(255,255,192,.28)" : "rgba(87,86,18,.082)";
      c.beginPath();
      c.ellipse(rand() * 79 - 38, rand() * 73 - 42, 0.037 + rand() * 0.052, 0.025 + rand() * 0.014, 0, 0, TAU);
      c.fill();
    }
  });
  const geo = new T.PlaneGeometry(96, 96, 1, 192).rotateX(-PI / 2),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i),
      d = Math.abs(z - river);
    p.setY(i, d < 2.16 ? -1.12 : d < 2.47 ? -0.079 : 0);
  }
  geo.computeVertexNormals();
  const grass = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: 1 }));
  grass.receiveShadow = true;
  scene.add(grass);
  const water = new T.Mesh(
    new T.PlaneGeometry(96, 5.002).rotateX(-PI / 2),
    new T.MeshStandardMaterial({ color: 0x4ecbc8, roughness: 0.275, metalness: 0.05 }),
  );
  water.position.set(0, -0.092, river);
  water.receiveShadow = true;
  scene.add(water);
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(600, 600).rotateX(-PI / 2),
    new T.MeshStandardMaterial({ color: 0xa9d273 }),
  );
  backdrop.position.y = -1.191;
  scene.add(backdrop);
}

function bridge(g, x, z) {
  for (let i = -10; i <= 10; i++) {
    const dz = i * 0.316;
    box(g, i % 2 ? 0xd59150 : 0xe6a75d, x, deck(z + dz) - 0.098, z + dz, 2.249, 0.2, 0.319, dz * 0.09);
  }
  for (const d of [-1, 1]) {
    const xx = x + d * 1.07;
    for (let j = -3; j <= 3; j++) {
      const zz = z + j * 1.01,
        yy = deck(zz);
      box(g, wood, xx, yy + 0.31, zz, 0.134, 1.084, 0.161);
      rod(g, trim, xx, yy + 0.811, zz, 0.11, 0.083);
      if (j < 3) beam(g, honey, [xx, yy + 0.67, zz], [xx, deck(zz + 1.01) + 0.67, zz + 1.01], 0.078);
    }
  }
}

const tracks = -39.5;
function landscape(scene) {
  const outer = group();
  for (let j = 0; j < 28; j++) tree(outer, j * 3.16 - 42, -43 - rng() * 2, 0.82 + rng() * 0.63, 0);
  for (let i = 0; i < 78; i++) {
    const a = i * 2.4,
      r = 49 + rng() * 17;
    const h = 5 + 12 * rng();
    egg(
      outer,
      pick([0x7bb58e, 0x78ac84, 0x7fa79c, 0x92ba72]),
      1.15 * r * Math.sin(a),
      0,
      1.05 * r * Math.cos(a) - 7,
      7 + rng() * 7,
      h,
      9,
    );
  }
  for (let i = 0; i < 62; i++) {
    const a = (i * TAU) / 62,
      r = 40 + rng() * 3.133;
    const x = 42 * Math.cos(a),
      z = Math.sin(a) * r - 7;
    if (Math.abs(z - tracks) > 2.8 && !(Math.abs(x) < 38 && z > -37 && z < 21))
      tree(outer, x, z, 0.771 + rng() * 0.716, 0);
  }
  const root = group();
  root.add(outer);
  for (const z of roads) {
    const batch = group();
    if (z === 3.6) yard(batch, homes[0]);
    for (const [key, site] of Object.entries(sites))
      if (site.z === z && key !== "water" && key !== "ai") civic(batch, key, site);
    for (const x of crossings) {
      const b = group(batch, x - 1.158, 0, z - 1.235);
      shadow(b, 0, 0, 0.4, 0.37);
      rod(b, wood, 0, 1.073, 0, 0.061, 2.179);
      rod(b, 0x486155, 0, 0.228, 0, 0.104, 0.473);
      box(b, glow, 0, 2.333, 0, 0.302, 0.402, 0.286);
      box(b, 0x4a6354, 0, 2.561, 0, 0.442, 0.124, 0.438);
      rod(b, 0x546f65, 0, 2.669, 0, 0.064, 0.167);
    }
    root.add(batch);
  }
  const ground = group();
  for (const x of crossings) bridge(ground, x, river);
  for (let i = 0; i < 530; i++) {
    const x = rng() * 67 - 31,
      z = rng() * 60 - 35;
    if (
      crossings.some((a) => Math.abs(x - a) < 1.31) ||
      roads.some((a) => Math.abs(z - a) < 1.28) ||
      Math.abs(z - river) < 2.24
    )
      continue;
    const h = 0.091 + 0.187 * rng();
    for (let j = -1; j <= 1; j++)
      dot(
        ground,
        pick([0x69af49, 0x92bc35, 0x84b744]),
        x + j * 0.101,
        h * 0.499,
        z,
        0.056,
        h * (j ? 0.73 : 1),
        0.06,
        0,
        0,
        -j * 0.337,
      );
    if (i % 4 === 0) flower(ground, x + 0.16, z + 0.111, 0.79);
    if (Math.abs(z - river) < 3.12) dot(ground, pick([0xb6ae98, 0xd6bd96]), x, 0.061, z, 0.393, 0.159, 0.32);
  }
  for (let i = 0; i < 500; i++) {
    const x = rng() * 65 - 30,
      z = pick(roads) + (rng() - 0.5) * 1.683;
    dot(
      ground,
      pick([0xffe5ae, 0xedc37d, 0xe9b97a]),
      x,
      -0.012,
      z,
      0.064 + 0.131 * rng(),
      0.032,
      0.062 + 0.059 * rng(),
      0,
      rng() * PI,
    );
  }
  for (let j = 0; j < 6; j++)
    box(
      ground,
      pick([0xffdfac, 0xf6c787, 0xfbe1aa]),
      -1 + 0.159 * Math.sin(j * 35),
      0.022,
      0.642 + j * 0.527,
      0.673,
      0.067,
      0.347,
      0,
      j % 2 ? 0.072 : -0.17,
    );
  for (let i = 0; i < 97; i++) {
    const x = i * 0.724 - 34;
    box(ground, wood, x, 0.03, tracks, 0.219, 0.145, 2.011);
    if (i % 6 === 0) bush(ground, x, tracks - 2.1, 0.94);
  }
  for (const z of [tracks - 0.63, tracks + 0.63]) box(ground, 0x5e6767, 2, 0.158, z, 76, 0.134, 0.132);
  root.add(ground);
  bake(scene, root);
}

function train(root) {
  const g = group(root, 0, 0.144, tracks);
  g.userData.tag = { kind: "train", title: "Railway" };
  for (let i = 0; i < 4; i++) {
    const b = group(g, -i * 3.894, 0, 0),
      c = i ? 0x39878a : 0xd75731;
    shadow(b, 0, 0, 2.237, 1.153);
    box(b, dark, 0, 0.524, 0, 3.869, 0.275, 1.457);
    for (const x of [-1.221, 1.221])
      for (const d of [-1, 1]) {
        rod(b, 0x394044, x, 0.331, d * 0.712, 0.334, 0.195, PI / 2);
        rod(b, 0xba7445, x, 0.331, d * 0.834, 0.169, 0.074, PI / 2);
      }
    box(b, c, 0, 1.157, 0, 3.613, 1.153, 1.545);
    box(b, trim, 0, 1.09, 0, 3.635, 0.131, 1.589);
    if (i) for (let k = -2; k <= 2; k++) box(b, 0x344b54, k * 0.634, 1.45, 0, 0.517, 0.454, 1.581);
    else {
      box(b, 0x41616e, -0.841, 1.772, 0, 1.254, 0.837, 1.496);
      rod(b, 0x424340, 0.961, 2.048, 0, 0.254, 0.88);
      rod(b, 0x324043, 0.961, 2.469, 0, 0.367, 0.174);
      rod(b, glow, 1.834, 1.187, 0, 0.247, 0.181, 0, 0, PI / 2);
    }
    box(b, 0x425c58, i ? 0 : -0.841, i ? 1.874 : 2.201, 0, i ? 3.771 : 1.711, 0.278, 1.763);
  }
  return g;
}

export function valley(scene) {
  fields(scene);
  landscape(scene);
  const motion = group(),
    bucket = group(motion),
    lift = windlass(bucket),
    clerk = desk(motion);
  bucket.userData.tag = sites.water;
  const mill = group(motion, sites.power.x, 3.281, sites.power.z - 2.515);
  mill.userData.tag = sites.power;
  for (let j = 0; j < 4; j++) {
    const blade = group(mill);
    blade.rotation.z = (j * PI) / 2;
    box(blade, honey, 0, 1.108, 0, 0.094, 2.37, 0.081);
    box(blade, ivory, -0.219, 1.578, 0, 0.392, 1.454, 0.06);
  }
  rod(mill, dark, 0, 0, 0, 0.209, 0.3, PI / 2);
  const locomotive = train(motion),
    ripples = [],
    smoke = [];
  for (let i = 0; i < 85; i++)
    ripples.push(
      box(motion, 0xbefff4, rng() * 75 - 34, -0.086, river + (rng() - 0.5) * 4.012, 0.24 + 0.61 * rng(), 0.017, 0.074),
    );
  for (let i = 0; i < 4; i++) smoke.push(egg(motion, 0xfff6de, 0, 0, 0, 0.17, 0.16, 0.17));
  const update = bake(scene, motion, true);
  let houses, booths, addresses, products, chimney;
  function rebuild(plan) {
    const layout = plan.lots.map((l) => l.slot).join(",");
    if (layout !== addresses) {
      houses?.dispose();
      const buildings = group();
      for (const lot of plan.lots) {
        cottage(buildings, lot, lot.slot === 0);
        if (lot.slot !== 0) yard(buildings, lot);
      }
      houses = bake(scene, buildings);
      addresses = layout;
      chimney = plan.lots.some((l) => l.slot === 0);
    }
    const market = plan.stalls.map((s) => s.i + s.product).join(",");
    if (products !== market) {
      booths?.dispose();
      const square = group();
      for (const vendor of plan.stalls) stall(square, vendor);
      booths = bake(scene, square);
      products = market;
    }
  }
  function tick(time, live, seconds, visit) {
    clerk(time, visit);
    lift(time);
    mill.rotation.z = -time * 0.43 - 0.34;
    locomotive.position.x = trainRun(live.departures, seconds).x;
    for (let i = 0; i < ripples.length; i++) ripples[i].scale.x = 0.082 + 0.51 * (1 + Math.sin(time * 1.614 + i));
    for (let i = 0; i < smoke.length; i++) {
      const v = (time * 0.247 + i * 0.25) % 1;
      smoke[i].position.set(0.25 + 1.29 * v * v, 5.207 + v * 1.995, -2.258 + 0.13 * Math.cos(v * 15));
      smoke[i].scale.setScalar(chimney ? 0.196 * Math.sin(PI * v) + 0.001 : 0);
    }
    update();
  }
  return { rebuild, tick };
}
