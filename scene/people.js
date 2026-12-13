import { PI, bake, group, piece, egg, dot, box, rod, shadow, ivory, trim, dark } from "./paint.js";
import { heading } from "./walk.js";
import { createDay, locate, replayTrip } from "./day.js";

const skin = [0xc47c50, 0xdf9769, 0x9b5338, 0xcb8154, 0xefaa72, 0xaf6743];
const clothes = [0x1c9591, 0xf16841, 0x6256a5, 0xd54e62, 0x267eb9, 0x6ca044, 0x91478e, 0xf5af29];
const scarves = [0xffc144, 0xffe6b9, 0xfa9365, 0xffbc45, 0xb5e1d6, 0xffda87, 0xf08174];
const ink = 0x311e21;
function face(g, i, female, tone, hair) {
  const head = group(g, 0, 1.389, 0.012);
  piece(head, "smooth", tone, 0, 0, 0, 0.366, 0.366, 0.348);
  for (const d of [-1, 1]) {
    egg(head, tone, d * 0.342, -0.036, 0, 0.069, 0.093, 0.067);
    if (female) egg(head, 0xffce55, d * 0.369, -0.105, 0.041, 0.037, 0.047, 0.036);
    egg(head, 0xd7614c, d * 0.201, -0.096, 0.264, 0.069, 0.031, 0.024, 0, d * 0.572);
    egg(head, hair, d * 0.137, 0.087, 0.314, 0.069, 0.016, 0.017, 0, d * 0.394, d * 0.12);
  }
  const eyes = group(head, 0, -0.019, 0);
  for (const d of [-1, 1]) {
    egg(eyes, ink, d * 0.132, 0, 0.318, 0.04, 0.058, 0.026, 0, d * 0.365);
    egg(eyes, 0xfff8dd, d * 0.132 - 0.01, 0.019, 0.342, 0.012, 0.014, 0.008);
  }
  dot(head, tone, 0, -0.065, 0.345, 0.033, 0.028, 0.03);
  piece(head, "arc", 0x673331, 0, -0.112, 0.335, 0.071, 0.049, 0.071, 0, 0, PI * 1.13);
  if (female) dot(head, 0xbf3c38, 0, 0.095, 0.339, 0.016, 0.019, 0.013);
  egg(head, hair, 0, 0.119, -0.066, 0.394, 0.336, 0.361);
  for (const d of [-1, 1]) egg(head, hair, d * 0.306, 0.123, 0.069, 0.078, 0.184, 0.139, 0, 0, d * 0.293);
  if (female) {
    egg(head, hair, -0.142, 0.257, 0.191, 0.237, 0.128, 0.145, 0, 0, 0.45);
    egg(head, hair, 0.172, 0.257, 0.174, 0.217, 0.136, 0.163, 0, 0, -0.47);
    if (i % 4 === 0) {
      egg(head, hair, 0, 0.361, -0.265, 0.183, 0.173, 0.164);
      egg(head, 0xffad31, 0.128, 0.378, -0.196, 0.082, 0.068, 0.071);
    } else {
      for (let n = 0; n < 4; n++)
        egg(
          head,
          hair,
          0.082 * Math.sin(n * 3),
          0.016 - n * 0.139,
          -0.297,
          0.126 - n * 0.012,
          0.148,
          0.142 - n * 0.013,
        );
      egg(head, 0xe64d46, 0, -0.455, -0.32, 0.107, 0.046, 0.093);
    }
  } else if (i % 3 === 1) {
    egg(head, hair, -0.084, 0.26, 0.202, 0.315, 0.139, 0.163, 0, 0, 0.254);
    egg(head, hair, 0.201, 0.237, 0.188, 0.118, 0.127, 0.115, 0, 0, -0.403);
    if (i % 4 === 1) egg(head, hair, 0.018, 0.419, 0.015, 0.131, 0.069, 0.094, 0, 0, 0.607);
  } else {
    for (let k = -2; k <= 2; k++)
      egg(head, hair, k * 0.112, 0.269 - 0.019 * k * k, 0.235 - 0.018 * k * k, 0.132, 0.143, 0.129);
    if (i % 3 === 0) {
      egg(head, 0xe69734, 0, 0.367, -0.042, 0.423, 0.199, 0.397);
      rod(head, 0xffcd64, 0, 0.301, 0, 0.517, 0.066);
      rod(head, 0xad562b, 0, 0.354, -0.002, 0.408, 0.083);
    }
  }
  return { head, eyes };
}
function resident(root, i, female, tag = { kind: "person", i }) {
  const tone = skin[(i * 5 + 1) % skin.length],
    hair = [0x382324, 0x2f2226, 0x452b27][i % 3];
  const shirt = clothes[i % clothes.length],
    scarf = scarves[(i * 3) % scarves.length];
  const pin = group(root),
    g = group(pin, 0, 0, 0, 0, 0.983 + (i % 4) * 0.027);
  g.userData.tag = tag;
  shadow(pin, 0, 0, 0.489, 0.31, 0.063);
  const body = group(g);
  const { head, eyes } = face(body, i, female, tone, hair),
    legs = [],
    arms = [];
  rod(body, tone, 0, 1.063, 0, 0.115, 0.19);
  egg(body, shirt, 0, 0.812, 0, 0.25, 0.295, 0.191);
  piece(body, "cone", shirt, 0, 0.71, 0, 0.283, 0.381, 0.211);
  if (female) {
    piece(body, "cone", shirt, 0, 0.56, 0, 0.317, 0.302, 0.257);
    piece(body, "cone", scarf, 0, 0.435, 0, 0.321, 0.053, 0.261);
    egg(body, scarf, 0, 0.997, 0.052, 0.252, 0.083, 0.19);
    box(body, scarf, 0.032, 0.815, 0.177, 0.148, 0.509, 0.066, 0, 0, -0.659);
    box(body, scarf, 0.145, 0.751, -0.183, 0.18, 0.567, 0.059, -0.139, 0, 0.125);
    dot(body, 0xffdc77, 0, 0.939, 0.251, 0.037, 0.038, 0.02);
  } else {
    rod(body, trim, 0, 1.038, 0, 0.144, 0.064);
    for (let j = 0; j < 3; j++) dot(body, ivory, 0, 0.942 - 0.092 * j, 0.193, 0.018, 0.019, 0.014);
    box(body, 0x754129, 0, 0.786, 0.188, 0.046, 0.649, 0.045, 0, 0, -0.682);
    box(body, 0x9e5025, 0.248, 0.571, 0.086, 0.19, 0.239, 0.261);
    box(body, 0xcf7435, 0.26, 0.629, 0.093, 0.201, 0.099, 0.272);
  }
  for (const d of [-1, 1]) {
    const arm = group(body, d * 0.224, 0.943, 0);
    arm.rotation.z = d * 0.181;
    egg(arm, shirt, 0, -0.102, 0, 0.099, 0.165, 0.106);
    const fore = group(arm, 0, -0.202, 0);
    rod(fore, tone, 0, -0.075, 0, 0.065, 0.165);
    if (female) rod(fore, 0xffc84a, 0, -0.123, 0, 0.081, 0.033);
    egg(fore, tone, 0, -0.183, 0.009, 0.082, 0.099, 0.08);
    arms.push({ arm, fore, d });
    const leg = group(g, d * 0.119, 0.561, 0);
    const pants = female ? 0xffe3b6 : 0x344462;
    egg(leg, pants, 0, -0.132, 0, 0.104, 0.189, 0.108);
    const calf = group(leg, 0, -0.25, 0);
    egg(calf, pants, 0, -0.091, 0, 0.096, 0.15, 0.1);
    egg(calf, dark, 0, -0.223, 0.042, 0.116, 0.083, 0.157);
    box(calf, 0x613523, 0, -0.265, 0.045, 0.228, 0.062, 0.31);
    legs.push({ leg, calf, d });
  }
  const paper = group(arms[1].fore, 0, -0.22, 0.12);
  box(paper, ivory, 0, 0, 0, 0.29, 0.41, 0.024);
  for (let j = 0; j < 3; j++) box(paper, 0x607175, 0, j * 0.061, 0.016, 0.184, 0.014, 0.009);
  const basket = group(body, 0, 0.765, 0.395);
  piece(basket, "pot", 0xab5b26, 0, 0, 0, 0.225, 0.17, 0.185);
  rod(basket, 0xffbb48, 0, 0.075, 0, 0.232, 0.042);
  dot(basket, 0xe95228, -0.107, 0.133, 0, 0.09, 0.089, 0.089);
  dot(basket, 0xffb819, 0.081, 0.136, 0.04, 0.102, 0.1, 0.103);
  egg(basket, 0x77ac32, 0.015, 0.184, -0.042, 0.073, 0.141, 0.066, 0, 0, 0.6);
  return { i: tag.i, pin, body, legs, arms, head, eyes, paper, basket, phase: i * 1.19, yaw: null, tag };
}

function pose(a, pos, time, dt) {
  const { pin, body, head, eyes, legs, arms, phase, paper } = a;
  const wanted = pos.moving ? pos.angle : pos.angle + Math.sin(phase + time * 0.72) * 0.137;
  a.yaw = heading(dt > 0 ? a.yaw : null, wanted, dt);
  pin.quaternion.set(a.yaw.x, a.yaw.y, a.yaw.z, a.yaw.w);
  pin.position.set(pos.x, pos.y || 0, pos.z);
  const pace = pos.moving ? 1 : 0,
    stride = (pos.distance || 0) * 5.62;
  const beat = Math.sin(stride),
    slow = Math.sin(time * 2.261 + phase);
  const chat = pos.gesture === "chat" || pos.gesture === "receive";
  const reach = pos.gesture === "work" || pos.gesture === "shop";
  const hop = pos.gesture === "play" && (time + phase) % 6 < 2 ? Math.abs(Math.sin((time + phase) * Math.PI * 2)) : 0;
  const tend = pos.field || pos.gesture === "draw" ? (0.5 + 0.5 * Math.sin(time * 2.1 + phase)) ** 2 : 0;
  const present = pos.carrying || (pos.item && pos.elapsed < 2.5);
  paper.scale.setScalar(present ? 1 : 0);
  a.basket.scale.setScalar(pos.basket ? 1 : 0);
  body.rotation.x = tend * 0.54 + (reach ? 0.075 * (1 + slow) : 0);
  body.position.z = -tend * 0.23;
  body.position.y = 0.045 * Math.abs(beat) * pace + 0.013 * slow - 0.084 * tend;
  body.rotation.z = beat * 0.034 * pace + (chat ? 0.055 * slow : 0);
  body.position.y += hop * 0.28;
  head.rotation.y = Math.sin(phase + time * 1.469) * 0.174;
  head.rotation.z = slow * 0.064;
  if (pos.gesture === "look") head.rotation.y += 0.39 * Math.sin(0.74 * time + phase);
  head.rotation.x = 0.28 * tend + (chat ? 0.13 * Math.sin(time * 4.2 + phase) : reach ? 0.14 : 0);
  eyes.scale.y = (time + phase + 0.35) % 4.193 < 0.117 ? 0.121 : 1;
  const wave = !pace && !pos.field && !pos.item && !pos.basket && !pos.gesture && (time + phase + 0.46) % 17 < 1.7;
  for (const { leg, calf, d } of legs) {
    leg.position.y = 0.561 + hop * 0.28;
    leg.rotation.x = pace * (-d * beat * 0.525 - 0.081) - 0.3 * tend;
    calf.rotation.x = pace * (0.154 + 0.49 * Math.max(0, -d * Math.cos(stride))) + 0.6 * tend;
  }
  for (const { arm, fore, d } of arms) {
    const talk = chat && slow * d > 0 ? Math.abs(slow) : 0;
    const lift = reach ? 0.54 + 0.3 * d * slow : talk;
    const greet = wave && d === 1,
      hold = present && d === 1;
    arm.rotation.x = pos.basket
      ? -0.77
      : hold
        ? -0.93
        : greet
          ? -0.65
          : pace * d * beat * 0.59 - 0.096 - tend * 1.36 - 0.78 * lift;
    arm.rotation.z = d * (greet ? 2.387 + 0.262 * Math.sin(time * 8) : 0.155 + 0.037 * slow + 1.17 * hop + 0.24 * talk);
    fore.rotation.x = pos.basket
      ? -0.69
      : hold
        ? -0.73
        : greet
          ? -0.317
          : -0.214 - pace * 0.14 - tend * 0.245 - 0.88 * lift;
  }
}
export function people(scene) {
  let actors = [],
    refresh,
    signature,
    trips,
    advance,
    walking = 0,
    lots,
    currentDay,
    households,
    active = null;
  function update(town, items, plan) {
    currentDay = town.day;
    households = town.people;
    lots = plan.lots;
    ({ trips, advance } = createDay(town, items, plan));
    const key = town.people.map((p) => p.family.map((x) => x.born).join(",")).join("|");
    if (signature === key) return;
    signature = key;
    refresh?.dispose();
    const tree = group();
    actors = town.people.map(({ i }) => resident(tree, i, (Math.floor(i / 10) + (i % 10)) % 2 === 0));
    for (const p of town.people)
      for (const [j, child] of p.family.entries()) {
        const actor = resident(tree, 24 + p.i * 2 + j, (p.i + j) % 2 === 1, {
          kind: "child",
          i: p.i,
          j,
          born: child.born,
        });
        actors.push(actor);
      }
    refresh = bake(scene, tree, true);
  }
  function replay(item) {
    active = replayTrip(item, lots);
    if (active) actors[active.i].yaw = null;
    return active;
  }
  function tick(seconds, time, dt, replayTime) {
    let desk;
    if (!active) advance(seconds);
    walking = 0;
    for (const [index, a] of actors.entries()) {
      const { i, tag, pin } = a,
        lot = lots[i];
      const hidden = active && (active.i !== i || tag.kind === "child");
      if (hidden) {
        pin.scale.setScalar(0);
        continue;
      }
      const child = tag.kind === "child";
      const scale = child
        ? 0.54 + 0.46 * (households[i].family[tag.j].growth ?? Math.min(1, Math.max(0, (currentDay - tag.born) / 180)))
        : 1;
      pin.scale.setScalar(scale);
      const playing = child && !households[i].family[tag.j].acct;
      const journey = active || trips[index].find((t) => t.start <= seconds && seconds < t.end);
      const pos = journey
        ? locate(journey, active ? replayTime : seconds)
        : {
            x: lot.x + (child ? (tag.j ? 0.96 : -0.96) : 0),
            z: lot.z - (child ? 1.5 : 1.74),
            angle: child ? (tag.j ? -0.48 : 0.48) : 0.17,
            stage: playing ? "Playing at home" : "At home",
            gesture: playing ? "play" : null,
          };
      if (pos.moving) walking++;
      if (pos.item) desk = pos;
      if (active) active.stage = pos.stage;
      a.stage = pos.stage;
      pose(a, pos, time, dt);
    }
    refresh();
    return desk;
  }
  return {
    get actors() {
      return actors;
    },
    update,
    tick,
    replay,
    cancel() {
      active = null;
    },
    get active() {
      return active;
    },
    get walking() {
      return walking;
    },
  };
}
