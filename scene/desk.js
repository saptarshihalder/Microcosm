import { MeshBasicMaterial } from "three";
import { PI, group, box, egg, rod, beam, piece, shadow, honey, dark, wood, ivory, trim } from "./paint.js";
import { sites } from "./walk.js";

const teal = 0x167f7a,
  enamel = 0xfff6dd,
  ink = 0x122d3b,
  brass = 0xffae38,
  coral = 0xe55833;

export function desk(root) {
  const site = sites.ai;
  const g = group(root, site.x, 0, site.z - 3.7);
  g.userData.tag = site;
  shadow(g, 0, 0, 2.28, 1.61);
  box(g, 0xdcac73, 0, 0.095, 0, 3.37, 0.2, 2.41);
  box(g, wood, 0, 0.212, 0, 3.14, 0.13, 2.2);
  box(g, teal, 0, 0.616, 0.397, 2.85, 0.826, 0.96);
  box(g, brass, 0, 0.333, 0.397, 2.91, 0.115, 1);
  box(g, honey, 0, 1.016, 0.409, 3.19, 0.19, 1.216);
  box(g, wood, 0, 0.899, 0.405, 3, 0.083, 1.065);
  box(g, ink, 0, 0.629, 0.905, 1.103, 0.492, 0.092);
  beam(g, ivory, [-0.318, 0.472, 0.968], [-0.193, 0.78, 0.968], 0.039);
  beam(g, ivory, [-0.193, 0.78, 0.968], [-0.068, 0.472, 0.968], 0.039);
  box(g, ivory, -0.193, 0.578, 0.963, 0.166, 0.06, 0.063);
  box(g, ivory, 0.202, 0.628, 0.963, 0.073, 0.311, 0.063);
  for (const d of [-1, 1]) {
    box(g, ivory, 0.202, 0.628 + d * 0.142, 0.963, 0.22, 0.063, 0.063);
    for (let j = 0; j < 3; j++) rod(g, brass, d * (0.77 + 0.184 * j), 0.619, 0.9, 0.044, 0.044, PI / 2);
  }
  const sheet = group(g, 0.198, 1.119, 0.598, -0.15);
  box(sheet, enamel, 0, 0, 0, 0.67, 0.023, 0.581);
  for (let j = 0; j < 4; j++) box(sheet, 0x638897, -0.075, 0.014, -0.189 + 0.085 * j, 0.417 - 0.037 * j, 0.009, 0.026);
  const stamp = group(g, 0.837, 1.395, 0.619);
  rod(stamp, dark, 0, -0.191, 0, 0.136, 0.062);
  rod(stamp, brass, 0, -0.11, 0, 0.071, 0.145);
  egg(stamp, coral, 0, 0, 0, 0.123, 0.115, 0.123);
  for (let i = 0; i < 4; i++)
    box(
      g,
      [teal, trim, coral, enamel][i],
      -1.039,
      1.15 + 0.095 * i,
      0.37,
      0.754,
      0.093,
      0.573,
      0,
      0.16 * Math.cos(i * 2),
    );
  const eyesLight = new MeshBasicMaterial({ color: 0x86fff2 });
  const lamp = new MeshBasicMaterial({ color: 0xffc047 });
  const body = group(g, 0, 1.14, -0.356);
  rod(body, ink, 0, -0.51, 0, 0.335, 0.685);
  egg(body, teal, 0, 0.132, 0, 0.545, 0.56, 0.451);
  box(body, enamel, 0, 0.243, 0.351, 0.651, 0.378, 0.184);
  rod(body, brass, 0, 0.252, 0.479, 0.108, 0.08, PI / 2);
  rod(body, ink, 0, 0.608, 0, 0.235, 0.23);
  const head = group(body, 0, 1.123, 0);
  box(head, enamel, 0, 0, 0, 1.742, 1.11, 1.031);
  box(head, teal, 0, -0.014, 0.414, 1.592, 0.948, 0.358);
  box(head, ink, 0, -0.015, 0.499, 1.498, 0.846, 0.288);
  const eyes = group(head, 0, 0.05, 0.649);
  for (const d of [-1, 1]) {
    egg(eyes, eyesLight, 0.326 * d, 0, 0, 0.077, 0.155, 0.029);
    egg(head, coral, 0.513 * d, -0.116, 0.645, 0.087, 0.039, 0.025);
    rod(head, teal, 0.892 * d, 0, 0, 0.303, 0.188, 0, 0, PI / 2);
    rod(head, brass, 1.003 * d, 0, 0, 0.198, 0.067, 0, 0, PI / 2);
  }
  piece(head, "arc", eyesLight, 0, -0.109, 0.652, 0.119, 0.083, 0.096, 0, 0, PI * 1.13);
  rod(head, teal, 0, 0.591, 0, 0.172, 0.106);
  rod(head, brass, 0, 0.756, 0, 0.051, 0.279);
  const beacon = egg(head, lamp, 0, 0.939, 0, 0.143, 0.143, 0.143);
  beam(body, ink, [-0.436, 0.28, 0], [-0.728, 0.234, 0.428], 0.123);
  egg(body, enamel, -0.754, 0.234, 0.613, 0.178, 0.169, 0.198);
  const arm = group(g, 0.45, 1.413, -0.336);
  rod(arm, ink, 0.217, 0, 0.312, 0.113, 0.759, PI / 2, 0.597);
  egg(arm, teal, 0.425, 0, 0.593, 0.16, 0.155, 0.155);
  rod(arm, ink, 0.421, 0, 0.745, 0.098, 0.353, PI / 2);
  egg(arm, enamel, 0.408, 0, 0.902, 0.161, 0.151, 0.144);
  return (t, visit) => {
    const item = visit?.item;
    const press = item?.reward == null ? 0 : Math.max(0, 1 - ((visit.elapsed - 2.5) / 0.5) ** 2) ** 2;
    sheet.scale.setScalar(item ? 1 : 0);
    head.rotation.y = item ? -0.14 : 0;
    head.rotation.x = item ? 0.085 + 0.158 * press : 0;
    eyes.scale.y = (t + 0.44) % 3.76 < 0.116 ? 0.073 : 1;
    body.position.y = 1.14 + 0.023 * press;
    arm.rotation.x = 0.092 * press;
    stamp.position.y = 1.427 - 0.081 * press;
    beacon.scale.setScalar(0.139 + 0.014 * Math.sin(t * 3.2));
    lamp.color.setHex(
      !item ? 0x89dfef : visit.elapsed < 2.5 || item.reward == null ? 0xffc047 : item.reward ? 0x71ffbc : 0xff694b,
    );
  };
}
