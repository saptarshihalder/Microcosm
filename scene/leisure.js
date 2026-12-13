import { hour } from "../public/streets.js";
import { sites, field } from "./walk.js";

function stream(seed, day, i) {
  let s = (seed ^ Math.imul(day + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function resident(p, town) {
  const random = stream(town.seed, town.day, p.i);
  const { energy = 60, social = 7, curiosity = 5, close = [] } = p.routine || {};
  const friends = [...new Set([p.friend, ...close])].filter((i) => town.people[i] && i !== p.i);
  return {
    i: p.i,
    random,
    friends,
    social,
    curiosity,
    energy,
    rest: p.activity === "Resting",
    next: 1 + random() * 68,
    last: "",
    contact: -200,
    returned: 0,
  };
}

const river = { x: -1, z: 3.6, stop: -2.65, title: "the riverbank", angle: 0, key: "river" };
const destinations = [
  [river, "Watching the river", "look"],
  [sites.water, "Drawing water", "draw"],
  [sites.market, "Browsing the market", "look"],
  [sites.hall, "Checking the noticeboard", "look"],
  [sites.rail, "Watching the trains", "look"],
];

export function freeTime(town, people, homes, { trips, book, visit }) {
  const agents = people.map((p) => (p ? resident(p, town) : null));
  const weather = town.current?.weather;
  function decide(a) {
    const { next: now, random, i } = a;
    const pending = trips[i].find((t) => t.end + 2 > now);
    const until = Math.min(pending?.start ?? hour, hour) - 2;
    if (until - now < 20 || (!a.returned && people[i].job === "Grower" && pending?.parts[1]?.site.key === "field")) {
      if (pending?.parts.some((part) => part.gesture === "work")) a.energy = Math.max(10, a.energy - 12);
      a.returned = pending?.end ?? hour;
      a.next = a.returned + 5 + random() * 37;
      return;
    }
    const rested = Math.min(100, a.energy + Math.max(0, now - a.returned) * 0.38);
    const options = [];
    function weigh(key, bias, attempt) {
      options.push({ key, score: bias + random() * 5 - (a.last === key ? 3 : 0), attempt });
    }
    const limit = Math.min(until, now + 150);
    for (const h of a.friends) {
      if (trips[h][0]?.parts[1]?.site.key === "field" && trips[h][0].start > now) continue;
      if (now - agents[h].contact < 120 || now - a.contact < 100) continue;
      const social = (a.social + agents[h].social) / 6;
      weigh("chat", social + Math.min(2, (now - a.contact) / 250), () => visit(i, h, now, limit));
    }
    const walk = (site, label, gesture) =>
      book(i, [{ site, label, gesture, wait: 9 + random() * 20 }], 1.16 + random() * 0.34, now, limit);
    for (const [site, label, gesture] of destinations) {
      const thirst = site === sites.water && weather === "Heat" ? 2 : 0;
      const familiar = site === sites.rail && people[i].job === "Rail worker" ? 1 : 0;
      const evening = site === river && now > 2250 ? 2 : 0;
      weigh(site.key, a.curiosity / 4 + thirst + evening + familiar, () => walk(site, label, gesture));
    }
    weigh("garden", rested < 45 ? 3 : 1, () => walk(field(homes[i]), "Tending the garden", "garden"));
    weigh("rest", (a.rest ? 2 : 0) + (weather === "Storm" ? 2 : 0) + Math.max(0, 55 - rested) / 9, () => null);
    for (const { key, attempt } of options.sort((a, b) => b.score - a.score)) {
      const journey = attempt();
      if (!journey && key !== "rest") continue;
      if (key === "chat") {
        const host = agents[journey.parts[1].site.i];
        a.contact = host.contact = journey.start + journey.parts[1].start;
      }
      a.last = key;
      a.energy = Math.max(0, rested - (journey?.duration || 0) * 0.34);
      a.returned = journey?.end ?? now;
      a.next = a.returned + 22 + random() * 76 + (a.rest ? 32 : 0);
      return;
    }
  }
  return (seconds) => {
    while (true) {
      let next = null;
      for (const a of agents) if (a && a.next < hour && a.next <= seconds && (!next || a.next < next.next)) next = a;
      if (!next) return;
      decide(next);
    }
  };
}
