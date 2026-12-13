import { createDay } from "./scene/itinerary.js";
import { addresses, hour } from "./public/streets.js";
import { ADULTHOOD } from "./generations.js";
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const round = (x) => Math.round(100 * x) / 100;

function routine(m) {
  if (!m) return;
  const { last, interests, alone } = m.leisure || {};
  return {
    energy: m.energy,
    social: m.solidarity ?? m.preferences?.[3],
    curiosity: m.preferences?.[5] ?? m.risk,
    targets: Object.fromEntries(m.project?.targets ?? []),
    last,
    interests,
    alone,
    close: Object.entries(m.ties || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([i]) => Number(i)),
  };
}

export function residents(people, day) {
  const slots = addresses(people);
  return people.map(({ mind, statement, ...c }) => ({
    ...c,
    slot: slots[c.i],
    stall: mind?.enterprise || null,
    routine: routine(mind),
    family: (mind?.family || []).map((x) => ({
      born: x.born,
      health: x.health,
      acct: x.acct,
      job: x.job,
      balance: x.balance,
      generation: x.generation,
      goal: x.goal,
      growth: Math.min(1, (day - x.born) / ADULTHOOD),
      routine: x.acct ? routine(x) : undefined,
    })),
  }));
}

function remember(day, m, a, homes) {
  const prior = m.leisure || {};
  const interests = {};
  for (const [key, v] of Object.entries(prior.interests || {})) interests[key] = round(v * 0.85);
  for (const [key, value] of Object.entries(a.satisfaction)) {
    interests[key] = round(clamp((interests[key] || 0) + (0.38 * value) / a.visits[key], -2, 2));
  }
  const ties = (m.ties ??= {});
  if (day % 3 === 0) for (const id of Object.keys(ties)) if (--ties[id] <= 0) delete ties[id];
  const met = new Set();
  for (const i of a.contacts.keys()) {
    const h = homes[i].base ?? homes[i];
    if (met.has(h.i)) continue;
    met.add(h.i);
    ties[h.i] = Math.min(20, (ties[h.i] || 0) + 1);
  }
  const energy = clamp(m.energy + clamp(4 - Math.round(a.walked / 245), -5, 3), 0, 100);
  m.leisure = {
    day,
    interests,
    last: a.last,
    alone: met.size ? 0 : (prior.alone || 0) + 1,
    outings: a.outings,
    visits: a.visits,
    met: [...met],
    energy: energy - m.energy,
  };
  m.energy = energy;
}

export function liveDay(w, cases, publish = true) {
  const { life, day } = w;
  if (!life.community || w.citizens[0].mind.leisure?.day === day) return;
  const town = {
    day,
    seed: w.seed,
    people: residents(w.citizens, day),
    current: { weather: life.weather },
    departures: life.departures,
    flows: life.flows,
    events: life.events,
  };
  const plan = createDay(town, cases);
  plan.advance(hour);
  const members = w.citizens.map((c) => c.mind);
  for (const c of w.citizens) members.push(...c.mind.family);
  for (const a of plan.agents) if (a) remember(day, members[a.i], a, plan.homes);
  if (publish) life.outings = plan.outings;
}
