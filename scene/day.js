import { addresses, homes, offices } from "../public/streets.js";
import { destination, route, sample, sites } from "./walk.js";

export function layout(town) {
  const slots = addresses(town.people);
  const lots = town.people.map((p) => ({
    ...homes[p.slot ?? slots[p.i]],
    i: p.i,
    district: p.district,
    title: "Home " + (p.i + 1),
  }));
  const vendors = town.people.filter((p) => p.stall);
  const stalls = vendors.map((p, k) => {
    const row = Math.floor(k / 6),
      width = Math.min(6, vendors.length);
    const x = -1 + ((k % 6) - (width - 1) / 2) * 2.14;
    return { kind: "stall", i: p.i, x, z: -9.86 - row * 2.04, product: p.stall.product };
  });
  return { lots, stalls };
}

const verdict = (item) => (item.reward == null ? "No reply" : item.reward ? "Correct" : "Incorrect");
function trip(home, visits, speed, replay = false) {
  const parts = [];
  let from = home,
    end = 0;
  for (const visit of [...visits, { site: home }]) {
    const { site, item } = visit;
    const path = route(from, site);
    const travel = path.length() / speed;
    const duration = replay ? Math.max(1.6, Math.min(7, travel)) : travel;
    const start = end;
    end += duration;
    parts.push({
      start,
      end,
      path,
      site,
      stage: site === home ? "Going home" : "Walking to " + site.title,
      carrying: site.key === "ai" && !!item,
    });
    if (visit.wait) {
      const pos = sample(path, path.length());
      pos.angle = site.angle ?? (site.key === "ai" ? Math.PI - 0.18 : 0.16);
      const start = end;
      end += visit.wait;
      parts.push({ start, end, pos, site, item, stage: visit.label });
    }
    from = site;
  }
  return { i: home.i, start: 0, duration: end, parts };
}
function paperwork(item) {
  return [
    { site: sites[offices[item.kind]], wait: 2, label: "Collecting paperwork" },
    { site: sites.ai, wait: 5, item, label: "At the AI desk" },
  ];
}
export function replayTrip(item, lots) {
  const home = lots[item?.citizen];
  if (!home || !Object.hasOwn(offices, item.kind)) return null;
  const original = homes[item.slot] || home;
  return { ...trip({ ...original, i: item.citizen }, paperwork(item), 3.2, true), item };
}
export function locate(journey, seconds) {
  const t = Math.max(0, seconds - journey.start);
  const part = journey.parts.find((p) => t < p.end) || journey.parts.at(-1);
  const elapsed = t - part.start;
  if (part.path) {
    const distance = part.path.length() * Math.min(1, elapsed / (part.end - part.start));
    return { ...sample(part.path, distance), moving: true, distance, stage: part.stage, carrying: part.carrying };
  }
  const result = part.item && elapsed >= 2.5 ? verdict(part.item) : "";
  return {
    ...part.pos,
    field: part.site.key === "field",
    item: part.item,
    elapsed,
    stage: part.stage + (result ? " · " + result : ""),
  };
}

function segments(journey) {
  const out = [];
  for (const part of journey.parts) {
    if (!part.path) {
      out.push({ start: part.start, end: part.end, x: part.pos.x, z: part.pos.z, dx: 0, dz: 0 });
      continue;
    }
    const points = part.path.getPoints(),
      scale = (part.end - part.start) / part.path.length();
    let start = part.start;
    for (let j = 1; j < points.length; j++) {
      const { x, z } = points[j - 1],
        dx = points[j].x - x,
        dz = points[j].z - z;
      const dt = Math.hypot(dx, dz) * scale;
      if (dt < 1e-7) continue;
      out.push({ start, end: start + dt, x, z, dx: dx / dt, dz: dz / dt });
      start += dt;
    }
  }
  return out;
}
function conflict(a, b) {
  let i = 0,
    j = 0;
  while (i < a.length && j < b.length) {
    const u = a[i],
      v = b[j],
      s = Math.max(u.start, v.start),
      e = Math.min(u.end, v.end);
    if (e >= s) {
      const x = u.x + (s - u.start) * u.dx - v.x - (s - v.start) * v.dx;
      const z = u.z + (s - u.start) * u.dz - v.z - (s - v.start) * v.dz;
      const dx = u.dx - v.dx,
        dz = u.dz - v.dz;
      const t = Math.max(0, Math.min(e - s, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
      if ((x + t * dx) ** 2 + (z + t * dz) ** 2 < 0.94 ** 2) return v.end - s + 1;
    }
    if (u.end < v.end) i++;
    else j++;
  }
  return 0;
}
export function schedule(town, items = [], plan = layout(town)) {
  const { lots, stalls } = plan;
  const trips = lots.map(() => []),
    reserved = [];
  function book(journey, start) {
    const pieces = segments(journey);
    let delay = Math.max(start, trips[journey.i].at(-1)?.end + 2 || 0);
    while (delay > 0) {
      journey.start += delay;
      journey.end = journey.start + journey.duration;
      for (const p of pieces) {
        p.start += delay;
        p.end += delay;
      }
      delay = 0;
      for (const other of reserved) {
        if (other.end <= journey.start || other.start >= journey.end) continue;
        delay = conflict(pieces, other.pieces);
        if (delay) break;
      }
    }
    reserved.push({ start: journey.start, end: journey.end, pieces });
    trips[journey.i].push(journey);
  }
  const groups = new Map();
  for (const p of town.people) {
    const target = destination(p, lots[p.i]);
    if (target === lots[p.i]) continue;
    if (!groups.has(target)) groups.set(target, []);
    groups.get(target).push(p);
  }
  for (const [target, workers] of groups) {
    const capacity = target.key === "ai" ? 1 : target.key === "power" ? 3 : 5;
    const shift = 1900 / Math.ceil(workers.length / capacity);
    for (const [index, p] of workers.entries()) {
      const home = lots[p.i],
        offset = [0, 1, -1, 2, -2][index % capacity] * 1.08;
      const site = { ...target, x: target.x + offset };
      const variation = (p.i * 97 + town.day * 43 + (town.seed || 0) * 7) % 301;
      const start = 10 + Math.floor(index / capacity) * shift + Math.min(shift * 0.2, variation);
      const wait = Math.max(20, shift * 0.77 - 100 - variation * 0.21);
      book(
        trip(
          home,
          [{ site, wait, label: target.key === "field" ? p.activity : "At " + target.title }],
          1.22 + variation / 1100,
        ),
        start,
      );
    }
  }
  const buyers = new Map(town.people.map((p) => [p.acct, p]));
  const counters = new Map(stalls.map((s) => [town.people[s.i].acct, s]));
  let order = 0;
  const purchases = new Map();
  for (const [src, dst, , kind] of town.flows || []) {
    if (kind !== "trade" && kind !== "food") continue;
    const p = buyers.get(src);
    if (!p) continue;
    const stall = counters.get(dst);
    if (!purchases.has(p)) purchases.set(p, []);
    const stops = purchases.get(p);
    const site = stall
      ? {
          ...sites.market,
          x: stall.x + 1.07,
          stop: sites.market.z - stall.z - 0.96,
          title: stall.product + " stall",
          angle: -2.33,
        }
      : { ...sites.market, x: -1 + (((p.i + town.day) % 6) - 2.5) * 2.14 };
    stops.push({ site, wait: 9, label: "Buying food" });
  }
  for (const [p, stops] of purchases) {
    book(trip(lots[p.i], stops, 1.41), 1990 + order++ * 34);
  }
  let at = 3000;
  for (const item of items.slice().reverse()) {
    const lot = lots[item.citizen];
    if (item.day !== town.day || !lot || !Object.hasOwn(offices, item.kind)) continue;
    const journey = trip(lot, paperwork(item), 1.44);
    book(journey, at);
    at = journey.end + 45;
  }
  return trips;
}
