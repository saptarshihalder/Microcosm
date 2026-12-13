import { hour } from "../public/streets.js";
import { sites, field, crossing } from "./roads.js";

function stream(seed, day, i) {
  let s = (seed ^ Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const river = { x: -1, z: 3.6, stop: -2.65, title: "the riverbank", angle: 0, key: "river" };
const places = {
  river: [river, "Watching the river", "look"],
  water: [sites.water, "Drawing water", "draw"],
  market: [sites.market, "Browsing the market", "look"],
  hall: [sites.hall, "Checking the noticeboard", "look"],
  rail: [sites.rail, "Watching the trains", "look"],
  garden: [null, "Tending the garden", "garden"],
};
const distance = (a, b) => {
  if (a.z === b.z) return Math.abs(a.x - b.x);
  const x = crossing(a, b);
  return Math.abs(a.x - x) + Math.abs(b.x - x) + Math.abs(a.z - b.z);
};
function resident(p, town, home) {
  const random = stream(town.seed, town.day, p.i);
  const {
    energy = 60,
    social = 7,
    curiosity = 5,
    close = [],
    interests = {},
    last,
    targets = {},
    alone = 0,
  } = p.routine || {};
  const friends = [...new Set([p.friend, ...close])].filter((i) => town.people[i] && i !== (home.base || home).i);
  return {
    i: p.i,
    home,
    random,
    social,
    curiosity,
    friends,
    interests,
    targets,
    energy,
    last,
    rest: p.activity === "Resting",
    next: 2 + random() * 35,
    returned: 0,
    contact: -150 - 120 * Math.min(3, alone),
    recent: new Map(),
    contacts: new Map(),
    visits: {},
    satisfaction: {},
    walked: 0,
    outings: 0,
  };
}

export function freeTime(town, people, homes, { trips, book, visit }) {
  const weather = town.current?.weather;
  const saved = town.outings;
  const outings = [];
  function place(i, key) {
    return places[key][0] || field(homes[i]);
  }
  function arrange([i, at, stops, speed, reason], until = hour) {
    let journey;
    if (typeof stops === "number") journey = visit(i, stops, at, until);
    else {
      const visits = stops.map(([key, wait]) => ({
        site: place(i, key),
        wait,
        label: places[key][1],
        gesture: places[key][2],
      }));
      journey = book(i, visits, speed, at, until, null, 16);
    }
    if (journey) journey.reason = reason;
    return journey;
  }
  if (Array.isArray(saved)) {
    for (const plan of saved) arrange(plan, null);
    return { advance() {}, outings: saved };
  }
  const agents = people.map((p, i) => (p ? resident(p, town, homes[i]) : null));

  function decide(a) {
    const { next: now, random, i, home } = a,
      p = people[i];
    const pending = trips[i].find((t) => t.end + 2 > now);
    const until = (pending?.start ?? hour) - 2;
    const rested = Math.min(100, a.energy + Math.max(0, now - a.returned) * 0.29);
    if (until - now < 14) {
      const effort = pending?.parts.some((part) => part.gesture === "work") ? 12 : 3;
      a.energy = Math.max(0, rested - effort);
      a.returned = pending?.end ?? hour;
      a.next = a.returned + 1 + random() * 14;
      return;
    }
    const recovery = a.rest || a.targets.energy != null;
    const strain = a.walked / (a.rest ? 400 : recovery ? 850 : 1450);
    const fatigue = Math.max(0, 55 - rested) / 10 + Math.max(0, 65 - (p.health ?? 100)) / 10 + strain;
    const options = [];
    const explore = a.curiosity / 5;
    function weigh(key, site, bias, reason, host) {
      const recent = Math.max(0, 1 - (now - (a.recent.get(key) ?? -500)) / 390);
      const travel = distance(home, site);
      const cost = travel * (0.028 + 0.012 * fatigue + (weather === "Storm" ? 0.03 : 0));
      const novelty = explore / Math.sqrt(1 + (a.visits[key] || 0));
      const value = bias + novelty + (a.interests[key] || 0) - recent * 4 - (a.last === key ? 2 : 0);
      options.push({ key, host, site, reason, score: value - cost + random() * 3.2 });
    }
    const hot = weather === "Heat",
      harvest = a.targets.stock != null || p.job === "Grower";
    weigh("water", sites.water, hot ? 4 : 1.8, hot ? "Cooling off in the heat" : "Fetching water for home");
    weigh("garden", field(home), harvest ? 2.5 : 0.55, harvest ? "Checking the crops" : "Looking after the garden");
    weigh(
      "market",
      sites.market,
      p.stall || a.targets.sell != null || a.targets.stock != null ? 3.5 : 2.2,
      p.stall ? "Checking nearby stalls" : "Comparing prices",
    );
    weigh("river", river, 1.4 + (now > 2250 ? 1.3 : 0) + (a.rest ? 1.4 : 0), "Taking a quiet break");
    weigh("rail", sites.rail, 2 + explore * 0.6 + (town.departures?.length ? 1 : 0), "Watching the railway");
    weigh("hall", sites.hall, a.targets.earn || a.targets.save ? 3.25 : 1.9, "Looking for local news");

    if (now - a.contact > 110 && rested >= 19 && (p.health ?? 100) >= 45) {
      const candidates = new Set(a.friends);
      if (a.targets.give != null && town.people[a.targets.give] && a.targets.give !== (home.base || home).i)
        candidates.add(a.targets.give);
      const others = town.people.filter((q) => q.i !== (home.base || home).i && !candidates.has(q.i));
      if (others.length) candidates.add(others[Math.floor(random() * others.length)].i);
      for (const h of candidates) {
        const b = agents[h];
        if (now - b.contact < 115 || (a.contacts.get(h) || 0) >= 2) continue;
        const hostEnergy = Math.min(100, b.energy + Math.max(0, now - b.returned) * 0.29);
        const willing = b.social / 4 + Math.min(3, (now - b.contact) / 175) + (b.friends.includes(i) ? 1 : 0);
        if (hostEnergy < 18 || (people[h].health ?? 100) < 45 || willing < (b.rest ? 4 : 2.5)) continue;
        const known = a.friends.includes(h);
        const company = a.social / 5 + Math.min(3, (now - a.contact) / 155) + (known ? 0.5 : explore * 0.4);
        if (a.targets.give === h) weigh("chat", homes[h], company + 2, "Checking on a neighbour", h);
        else weigh("chat", homes[h], company, known ? "Catching up with a friend" : "Getting to know a neighbour", h);
      }
    }
    const limit = Math.min(until, now + 175);
    const rest = (a.rest ? 2.75 : recovery ? 1.2 : 0.35) + (weather === "Storm" ? 1 : 0) + fatigue + random() * 2;
    const speed = +(1.18 + random() * 0.34).toFixed(2);
    options.sort((a, b) => b.score - a.score);
    for (const opt of options) {
      if (opt.score < rest) break;
      const { key, host, reason, site } = opt;
      const stop = (k) => [k, 10 + Math.floor(random() * 21)];
      const stops = host ?? [stop(key)];
      if (host == null && rested > 40 && limit - now > 55) {
        const next = options.find(
          (o) =>
            o !== opt &&
            o.host == null &&
            o.score > rest &&
            distance(site, o.site) + distance(o.site, home) - distance(site, home) <= 10 + explore * 6,
        );
        if (next) stops.push(stop(next.key));
      }
      const plan = [i, now, stops, speed, reason];
      let journey = arrange(plan, limit);
      if (!journey && stops.length > 1) {
        stops.pop();
        journey = arrange(plan, limit);
      }
      if (!journey) continue;
      plan[1] = journey.start;
      outings.push(plan);
      const walked = journey.parts.reduce((n, p) => n + (p.path?.length() || 0), 0);
      a.walked += walked;
      a.outings++;
      if (host != null) {
        const b = agents[host];
        a.contact = b.contact = journey.start + journey.parts[1].start;
        a.contacts.set(host, (a.contacts.get(host) || 0) + 1);
        b.contacts.set(i, (b.contacts.get(i) || 0) + 1);
      }
      for (const k of host != null ? [key] : stops.map((s) => s[0])) {
        const relief =
          k === "chat"
            ? a.social / 6
            : k === "water" && hot
              ? 2
              : k === "garden" && harvest
                ? 1.6
                : k === "river" && rested < 50
                  ? 1.4
                  : 1;
        const reward = relief - walked / 90 - (weather === "Storm" ? 0.5 : 0) - (a.visits[k] || 0) * 0.2;
        a.satisfaction[k] = (a.satisfaction[k] || 0) + reward;
        a.visits[k] = (a.visits[k] || 0) + 1;
        a.recent.set(k, journey.end);
        a.last = k;
      }
      a.energy = Math.max(0, rested - walked * 0.18 - 3);
      a.returned = journey.end;
      a.next = a.returned + 12 + random() * 40 + strain * 12 + (a.rest ? 52 : recovery ? 12 : 0);
      return;
    }
    a.energy = rested;
    a.returned = now;
    a.next = now + 22 + random() * 34 + (a.rest ? 28 : 0);
  }
  function advance(seconds) {
    while (true) {
      let next = null;
      for (const a of agents) if (a && a.next < hour && a.next <= seconds && (!next || a.next < next.next)) next = a;
      if (!next) return;
      decide(next);
    }
  }
  return { advance, agents, outings };
}
