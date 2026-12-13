import { addresses, homes, offices, hour } from "../public/streets.js";
import { freeTime } from "./leisure.js";
import { destination, route, deck, sites } from "./roads.js";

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

function trip(home, visits, speed, replay = false, pathTo = route) {
  const parts = [];
  let from = home,
    end = 0;
  for (const visit of [...visits, { site: home }]) {
    const { site, item } = visit;
    const path = pathTo(from, site);
    const travel = path.length() / speed;
    const duration = replay ? Math.max(1.6, Math.min(7, travel)) : travel;
    const start = end;
    end += duration;
    parts.push({
      start,
      end,
      path,
      site,
      stage:
        visit.onWay ||
        (site === home ? (from.purchase ? "Taking food home" : "Going home") : "Walking to " + site.title),
      basket: visit.meal || from.purchase,
      carrying: site.key === "ai" && !!item,
    });
    if (visit.wait) {
      const tip = path.getPoints().at(-1);
      const pos = { x: tip.x, z: tip.z, y: deck(tip.z) };
      const facingIn = site.key === "ai" || ["draw", "shop", "look"].includes(visit.gesture);
      pos.angle = site.angle ?? (facingIn ? Math.PI - 0.18 : 0.16);
      const start = end;
      end += visit.wait;
      parts.push({ start, end, pos, site, item, stage: visit.label, gesture: visit.gesture, meal: visit.meal });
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
      const dt = points[j].step * scale;
      if (dt < 1e-7) continue;
      out.push({ start, end: start + dt, x, z, dx: dx / dt, dz: dz / dt });
      start += dt;
    }
  }
  let left = Infinity,
    right = -Infinity,
    near = Infinity,
    far = -Infinity;
  for (const p of out) {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    near = Math.min(near, p.z);
    far = Math.max(far, p.z);
  }
  const last = journey.parts.at(-1);
  const tip = last.pos ?? last.path.getPoints().at(-1);
  return {
    out,
    left: Math.min(left, tip.x),
    right: Math.max(right, tip.x),
    near: Math.min(near, tip.z),
    far: Math.max(far, tip.z),
  };
}
function conflict(first, second) {
  if (
    first.left > second.right + 0.94 ||
    second.left > first.right + 0.94 ||
    first.near > second.far + 0.94 ||
    second.near > first.far + 0.94
  )
    return 0;
  const a = first.out,
    b = second.out;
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
export function familyLot(lot, j, index) {
  return { ...lot, base: lot, i: index, x: lot.x + (j ? 0.96 : -0.96), stop: 1.5 };
}

function calendar(homes) {
  const trips = homes.map(() => []);
  const blocks = Array.from({ length: Math.ceil(hour / 60) }, () => []);
  const paths = new Map();
  const pathTo = (a, b) => {
    const key = [a.x, a.z, a.stop ?? a.key, b.x, b.z, b.stop ?? b.key].join("/");
    if (!paths.has(key)) paths.set(key, route(a, b));
    return paths.get(key);
  };
  const overlapping = (i, start, end) => trips[i].find((t) => t.end + 2 > start && t.start - 2 < end);
  function register(journey, pieces) {
    const list = trips[journey.i];
    list.push(journey);
    list.sort((a, b) => a.start - b.start);
    if (!pieces) return;
    const record = { start: journey.start, end: journey.end, pieces };
    for (let n = Math.floor(journey.start / 60); n <= Math.floor(journey.end / 60); n++) blocks[n]?.push(record);
  }
  function book(i, visits, speed, earliest, latest = hour, host = null, patience = Infinity) {
    const journey = trip(homes[i], visits, speed, false, pathTo);
    const fixed = latest === null;
    if (!fixed && earliest + journey.duration >= latest) return null;
    const pieces = fixed ? null : segments(journey);
    const stop = journey.parts[1];
    let start = earliest;
    while (fixed || (start + journey.duration < latest && start - earliest <= patience)) {
      const end = start + journey.duration;
      const overlap = !fixed && overlapping(i, start, end);
      if (overlap) {
        start = overlap.end + 2;
        continue;
      }
      if (!fixed && host != null) {
        const unavailable = overlapping(host, start + stop.start, start + stop.end);
        if (unavailable) {
          start = unavailable.end + 2.01 - stop.start;
          continue;
        }
      }
      const dt = start - journey.start;
      journey.start = start;
      journey.end = end;
      if (pieces)
        for (const p of pieces.out) {
          p.start += dt;
          p.end += dt;
        }
      let delay = 0;
      for (let n = Math.floor(start / 60); !fixed && n <= Math.floor(end / 60) && !delay; n++) {
        for (const other of blocks[n]) {
          if (other.end <= start || other.start >= end || (n > Math.floor(start / 60) && other.start < n * 60))
            continue;
          delay = conflict(pieces, other.pieces);
          if (delay) break;
        }
      }
      if (delay) {
        start += delay;
        continue;
      }
      register(journey, pieces);
      if (host != null) {
        const site = homes[host],
          duration = stop.end - stop.start;
        const pos = { x: site.x, z: site.z - 1.74, angle: 0 };
        const stage = stop.meal ? "Receiving food from " + homes[i].title : "Chatting with " + homes[i].title;
        const part = { start: 0, end: duration, site, pos, stage, gesture: stop.meal ? "receive" : "chat" };
        const reception = { i: host, start: start + stop.start, end: start + stop.end, duration, parts: [part] };
        const still = segments(reception);
        still.out[0].start = reception.start;
        still.out[0].end = reception.end;
        register(reception, fixed ? null : still);
      }
      return journey;
    }
    return null;
  }
  function visit(i, host, at, until, meal = false) {
    const site = { ...homes[host], stop: 0.52, angle: Math.PI };
    const label = (meal ? "Sharing a meal with " : "Chatting at ") + site.title;
    const onWay = (meal ? "Delivering food to " : "Visiting ") + site.title;
    return book(
      i,
      [{ site, wait: meal ? 8 : 21, onWay, label, meal, gesture: "chat" }],
      meal ? 1.55 : 1.37,
      at,
      until,
      host,
      meal ? Infinity : 16,
    );
  }
  return { trips, book, visit };
}

export function createDay(town, items = [], plan = layout(town)) {
  const { lots, stalls } = plan;
  const homes = lots.slice(),
    people = town.people.slice();
  for (const p of town.people)
    for (const [j, x] of (p.family || []).entries()) {
      const i = homes.length;
      homes.push(familyLot(lots[p.i], j, i));
      people.push(x.acct ? { ...x, i, friend: p.friend, activity: x.job === "Rest" ? "Resting" : "Working" } : null);
    }
  const { trips, book, visit } = calendar(homes);
  let at = 3000;
  for (const item of items.slice().reverse()) {
    if (item.day !== town.day || !lots[item.citizen] || !Object.hasOwn(offices, item.kind)) continue;
    const journey = book(item.citizen, paperwork(item), 1.44, at);
    if (journey) at = journey.end + 45;
  }

  const groups = new Map();
  for (const p of people) {
    if (!p) continue;
    const target = destination(p, homes[p.i]);
    if (target === homes[p.i]) continue;
    if (!groups.has(target)) groups.set(target, []);
    groups.get(target).push(p);
  }
  for (const [target, workers] of groups) {
    const capacity = target.key === "ai" ? 1 : target.key === "power" ? 3 : 5;
    const shift = 1750 / Math.ceil(workers.length / capacity);
    for (const [index, p] of workers.entries()) {
      const offset = [0, 1, -1, 2, -2][index % capacity] * 1.08;
      const site = { ...target, x: target.x + offset };
      const variation = (p.i * 97 + town.day * 43 + (town.seed || 0) * 7) % 301;
      const start = 8 + Math.floor(index / capacity) * shift + Math.min(shift * 0.31, variation * 1.8);
      const wait = Math.max(20, shift * 0.74 - 100 - variation * 0.21);
      const label =
        target.key === "field" ? (p.activity === "Working" ? "Tending the fields" : p.activity) : "At " + target.title;
      const work = (when, length) =>
        book(p.i, [{ site, wait: length, label, gesture: "work" }], 1.22 + variation / 1100, when, 2100);
      if (wait > 460 && target.key !== "ai") {
        work(start, wait * 0.37);
        work(start + shift * 0.45 + variation * 0.35, wait * 0.36);
      } else work(start, wait);
    }
  }

  const deliveries = new Set();
  for (const e of town.events || []) {
    if (e.kind !== "care" || (e.action !== "meal" && !/^Shared a meal with home /.test(e.detail))) continue;
    if (!lots[e.i] || !lots[e.other] || e.i === e.other) continue;
    const key = e.i + "/" + e.other;
    if (deliveries.has(key)) continue;
    visit(e.i, e.other, 1790 + deliveries.size * 11, hour, true);
    deliveries.add(key);
  }

  const buyers = new Map(town.people.map((p) => [p.acct, p]));
  const counters = new Map(stalls.map((s) => [town.people[s.i].acct, s]));
  const purchases = new Map();
  for (const [src, dst, , kind, ref] of town.flows || []) {
    const p = buyers.get(src),
      stall = counters.get(dst);
    const paid = kind === "upi_out" && stall && ref?.endsWith(" " + stall.product);
    if (!p || (!paid && kind !== "trade" && kind !== "food")) continue;
    if (!purchases.has(p)) purchases.set(p, []);
    const site = stall
      ? {
          ...sites.market,
          x: stall.x + 1.07,
          stop: sites.market.z - stall.z - 0.96,
          title: stall.product + " stall",
          angle: -2.33,
        }
      : { ...sites.market, x: -1 + (((p.i + town.day) % 6) - 2.5) * 2.14 };
    site.purchase = true;
    purchases.get(p).push({ site, wait: 9, label: stall ? "Buying " + stall.product : "Buying food", gesture: "shop" });
  }
  let order = 0;
  for (const [p, stops] of purchases) {
    book(p.i, stops, 1.41, 2110 + order++ * 26);
  }
  return { trips, homes, ...freeTime(town, people, homes, { trips, book, visit }) };
}

export function schedule(town, items = [], plan = layout(town)) {
  const day = createDay(town, items, plan);
  day.advance(hour);
  return day.trips;
}
