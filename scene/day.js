import { sample } from "./walk.js";
export * from "./itinerary.js";

const verdict = (item) => (item.reward == null ? "No reply" : item.reward ? "Correct" : "Incorrect");
export function locate(journey, seconds) {
  const t = Math.max(0, seconds - journey.start);
  const part = journey.parts.find((p) => t < p.end) || journey.parts.at(-1);
  const elapsed = t - part.start;
  if (part.path) {
    const distance = part.path.length() * Math.min(1, elapsed / (part.end - part.start));
    return {
      ...sample(part.path, distance),
      moving: true,
      distance,
      stage: part.stage,
      carrying: part.carrying,
      basket: part.basket,
    };
  }
  if (part.site.key === "field" && part.gesture === "work") {
    const cycle = (elapsed + journey.i) % 12;
    const ease = Math.max(-1, Math.min(1, (cycle < 6 ? cycle - 3 : 9 - cycle) * 1.6));
    const offset = 0.36 * ease * Math.min(1, elapsed, part.end - t);
    const moving = Math.abs(ease) < 1 && elapsed > 1 && part.end - t > 1;
    return {
      ...part.pos,
      x: part.pos.x + offset,
      angle: moving ? ((cycle < 6 ? 1 : -1) * Math.PI) / 2 : part.pos.angle,
      stage: part.stage,
      field: !moving,
      gesture: "work",
      moving,
      distance: elapsed,
    };
  }
  const result = part.item && elapsed >= 2.5 ? verdict(part.item) : "";
  return {
    ...part.pos,
    field: part.site.key === "field",
    gesture: part.gesture,
    basket:
      (part.meal && elapsed < (part.end - part.start) / 2) ||
      (part.gesture === "receive" && elapsed >= (part.end - part.start) / 2) ||
      (part.site.purchase && elapsed >= 4),
    item: part.item,
    elapsed,
    stage: part.stage + (result ? " · " + result : ""),
  };
}

export function residentAt(home, trips, seconds, play = false) {
  const index = trips.findIndex((t) => t.end > seconds);
  const next = trips[index];
  if (next && next.start <= seconds) {
    const pos = locate(next, seconds);
    if (next.reason && seconds < next.start + next.parts[1].end) pos.reason = next.reason;
    return pos;
  }
  const prior = trips[index < 0 ? trips.length - 1 : index - 1];
  const out = next ? next.start - seconds : Infinity;
  const back = prior ? seconds - prior.end : Infinity;
  const entering = back < out;
  const elapsed = Math.min(out, back);
  const stop = home.stop ?? 1.74;
  if (elapsed < 0.95) {
    const u = elapsed / 0.95;
    return {
      x: home.x,
      z: home.z - stop - (2.72 - stop) * u,
      y: 0.16 * u,
      angle: entering ? Math.PI : 0,
      distance: entering ? elapsed : 0.95 - elapsed,
      moving: true,
      stage: entering ? "Going inside" : "Leaving home",
    };
  }
  if (play && seconds > 150 && seconds < 3150) {
    const phase = (seconds + home.i * 41) % 167;
    if (phase < 42) {
      const u = Math.min(1, phase, 42 - phase);
      return {
        x: home.x,
        z: home.z - 2.72 + u * (2.72 - stop),
        y: 0.16 * (1 - u),
        angle: phase > 41 ? Math.PI : 0.41 * Math.sin(phase),
        gesture: "play",
        moving: u < 1,
        distance: phase,
        stage: "Playing in the yard",
      };
    }
  }
  return {
    x: home.x,
    z: home.z - 2.72,
    indoors: true,
    stage: play && seconds > 150 && seconds < 3150 ? "Playing indoors" : "Resting indoors",
    next,
  };
}
