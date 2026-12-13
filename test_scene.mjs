import assert from "node:assert/strict";
import test from "node:test";
import { homes, sites, offices, route, sample, river, crossings, deck, destination, heading } from "./scene/walk.js";
import { clock, hour, trainRun, addresses } from "./public/streets.js";
import { createDay, familyLot, layout, schedule, locate, replayTrip, residentAt } from "./scene/day.js";
import { createWorld } from "./kernel.js";
import { advanceRegion } from "./region.js";
import { fixture } from "./test_db.mjs";
import worker, { cycle } from "./worker.js";
import { liveDay, residents } from "./activities.js";
import { replayMap } from "./public/map.js";

test("every household has a distinct doorstep and every case has an office", () => {
  assert.equal(homes.length, 24);
  assert.equal(new Set(homes.map((h) => [h.x, h.z].join(","))).size, homes.length);
  for (const kind of ["balance", "bill", "water", "refund", "canary_refund"]) assert.ok(sites[offices[kind]]);
  assert.equal(destination({ i: 5, activity: "Resting" }), homes[5]);
  assert.equal(destination({ activity: "At the service desk" }), sites.ai);
  assert.equal(destination({ job: "Rail worker" }), sites.rail);
  assert.equal(destination({ job: "Electrician" }), sites.power);
});
test("all journeys have continuous positions and use the raised bridge decks", () => {
  let crossingsSeen = 0;
  for (const home of homes)
    for (const site of Object.values(sites)) {
      const lane = ((home.i % 5) - 2) * 0.184;
      const path = route(home, site, lane);
      const start = sample(path, -1),
        end = sample(path, path.length() + 1);
      assert.equal(start.x, home.x);
      assert.ok(Math.abs(end.x - site.x) < 0.001 && end.z < site.z);
      let prev = start;
      for (let d = 0; d < path.length(); d += 0.25) {
        const pos = sample(path, d);
        assert.ok(Number.isFinite(pos.angle));
        assert.ok(Math.hypot(pos.x - prev.x, pos.z - prev.z) <= 0.2501);
        if (Math.abs(pos.z - river) < 2.35) {
          assert.ok(crossings.some((x) => Math.abs(x - pos.x) < 0.42));
          assert.ok(pos.y > 0);
          assert.equal(pos.y, deck(pos.z));
          crossingsSeen++;
        }
        prev = pos;
      }
    }
  assert.ok(crossingsSeen > 0);
});
test("turning across the yaw boundary takes the short way around", () => {
  const start = heading(null, Math.PI - 0.1, 0);
  const midpoint = heading(start, -Math.PI + 0.1, Math.log(2) / 11);
  assert.ok(Math.abs(midpoint.y) > 0.999);
  assert.ok(Math.abs(midpoint.w) < 1e-5);
});

test("day time is absolute, ends once, and detects a stalled feed", () => {
  const base = Date.UTC(2026, 11, 13);
  const updated = new Date(base).toISOString();
  assert.deepEqual(clock(updated, base + 93000), { seconds: 93, status: "" });
  assert.equal(clock(updated, base - 1000).seconds, 0);
  assert.equal(clock(updated, base + hour * 1000).seconds, hour);
  assert.equal(clock(updated, base + 86 * 60000).status, "Update overdue");
  assert.equal(clock(null, base).status, "Awaiting first day");
  const departures = [{ no: 1 }, { no: 2 }];
  assert.equal(trainRun([], 193).x, trainRun([], 215).x);
  assert.equal(trainRun(departures, 1200).train.no, 1);
  assert.equal(trainRun(departures, 2400).train.no, 2);
  assert.ok(trainRun(departures, 1215).x > 35);
  assert.ok(trainRun(departures, 2419).x > 50);
  assert.ok(trainRun(departures, hour).x > 50);
});

test("a household moving districts takes its members and stall identity with it", () => {
  const people = homes.map((h) => ({ i: h.i, district: h.district }));
  const before = addresses(people);
  people[0].district = people[6].district;
  people[0].stall = { product: "fruit box" };
  people[0].family = [{ born: 5 }];
  const { lots, stalls } = layout({ people });
  assert.notEqual(lots[0].slot, before[0]);
  assert.equal(lots[0].z, lots[6].z);
  assert.equal(new Set(lots.map((l) => l.slot)).size, 24);
  assert.deepEqual(
    stalls.map((s) => s.i),
    [0],
  );
  people[0].stall = null;
  assert.equal(layout({ people }).stalls.length, 0);
});

test("every replay collects its document, visits the clerk, shows the recorded outcome and goes home", () => {
  for (const home of homes)
    for (const [kind, key] of Object.entries(offices)) {
      const item = { kind, day: 1, citizen: home.i, reward: home.i % 2 };
      const journey = replayTrip(item, homes);
      const [, office, toDesk, desk, back] = journey.parts;
      assert.equal(office.site.key, key);
      assert.equal(toDesk.site, sites.ai);
      assert.ok(locate(journey, toDesk.start + 0.1).carrying);
      const arrival = locate(journey, desk.start);
      assert.equal(arrival.item, item);
      assert.equal(arrival.x, sites.ai.x);
      assert.equal(arrival.stage, "At the AI desk");
      assert.equal(locate(journey, desk.end - 1).stage, "At the AI desk · " + (item.reward ? "Correct" : "Incorrect"));
      assert.equal(locate(journey, back.end).x, home.x);
      for (const part of journey.parts.slice(1)) {
        const p = locate(journey, part.start - 1e-5),
          q = locate(journey, part.start);
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) < 0.001);
      }
    }
  const past = replayTrip({ citizen: 2, slot: 0, kind: "bill", reward: null }, homes);
  assert.equal(locate(past, 0).x, homes[0].x);
  assert.match(locate(past, past.parts[3].end - 1).stage, /No reply/);
  assert.equal(replayTrip({ citizen: 0, kind: "unknown" }, homes), null);
});

test("full seeded days keep residents separated across crossings, doorsteps, fields and stalls", () => {
  const w = createWorld(2026);
  for (let day = 1; day <= 218; day++) {
    advanceRegion(w);
    if (![10, 12, 120, 218].includes(day)) continue;
    const people = w.citizens.map((c) => ({ ...c, stall: c.mind.enterprise, family: c.mind.family }));
    const t = {
      people,
      day,
      seed: w.seed,
      flows: w.life.flows,
      events: w.life.events,
      current: { weather: w.life.weather },
    };
    const items = [
      { id: 2, kind: "water", day, citizen: 1 },
      { id: 1, kind: "refund", day, citizen: 4 },
    ];
    const plan = layout(t),
      routes = schedule(t, items, plan);
    assert.deepEqual(
      routes.map((r) => r.map((t) => t.start)),
      schedule(t, items).map((r) => r.map((t) => t.start)),
    );
    assert.equal(routes.flat().filter((t) => t.parts.some((p) => p.item)).length, 2);
    assert.equal(plan.stalls.length, people.filter((p) => p.stall).length);
    assert.ok(routes.flat().every((r) => r.end < hour));
    const homes = plan.lots.slice();
    for (const lot of plan.lots) {
      for (const [j, member] of people[lot.i].family.entries()) {
        const i = homes.length;
        homes.push(familyLot(lot, j, i));
        assert.equal(routes[i].length > 0, !!member.acct);
      }
    }
    assert.equal(homes.length, w.life.community.population);
    assert.equal(routes.length, homes.length);
    for (const p of people)
      if (/^Harvested|Tending/.test(p.activity)) {
        const shifts = routes[p.i].filter((t) => t.parts[1]?.gesture === "work");
        assert.ok(shifts.length && shifts.every((t) => t.parts[1].site.key === "field"));
      }
    for (let t = 0; t < hour; t += 0.25) {
      const positions = homes
        .map((l) => residentAt(l, routes[l.i], t, l.i >= people.length && !routes[l.i].length))
        .filter((p) => !p.indoors);
      for (let i = 0; i < positions.length; i++)
        for (let j = 0; j < i; j++) {
          const a = positions[i],
            b = positions[j];
          if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 0.9 ** 2)
            assert.fail("Collision on day " + day + " at " + t + " between " + i + " and " + j);
        }
    }
  }
});

test("the earliest growers can take a break before the last shift starts", () => {
  const people = Array.from({ length: 24 }, (_, i) => ({ i, job: "Grower", activity: "Tending", family: [] }));
  const routes = schedule({ day: 104, seed: 3401, people, current: { weather: "Storm" } });
  const shifts = routes.map((trips) => trips.find((t) => t.parts[1]?.gesture === "work"));
  assert.ok(Math.min(...shifts.map((t) => t.end)) < Math.max(...shifts.map((t) => t.start)));
});

test("successful purchases use the right stall and only recorded meals change hands", () => {
  const people = Array.from({ length: 4 }, (_, i) => ({ i, acct: "C" + i, activity: "Resting", family: [] }));
  people[1].stall = { product: "fruit basket" };
  const town = {
    day: 19,
    seed: 2026,
    people,
    flows: [
      ["C0", "C1", 40, "upi_out", "U1 fruit basket"],
      ["C2", "@BANK", 40, "upi_fail", "U2 fruit basket"],
      ["@BANK", "C2", 40, "reversal", "U2 fruit basket"],
      ["C3", "C1", 100, "upi_out", "U3"],
      ["C2", "C1", 40, "upi_out", "U4 milk parcel"],
    ],
    events: [{ kind: "care", action: "meal", i: 2, other: 3 }],
  };
  const snapshot = structuredClone(town);
  const trips = schedule(town);
  assert.deepEqual(town, snapshot);
  const orders = trips.flat().filter((t) => t.parts[1]?.site.purchase);
  assert.equal(orders.length, 1);
  const [order] = orders;
  assert.equal(order.i, 0);
  assert.equal(order.parts[1].site.title, "fruit basket stall");
  assert.ok(!locate(order, order.start + 0.2).basket);
  assert.ok(locate(order, order.end - 0.2).basket);
  const delivery = trips[2].find((t) => t.parts[1]?.meal);
  const host = trips[3].find((t) => t.parts[0].gesture === "receive");
  assert.equal(host.start, delivery.start + delivery.parts[1].start);
  assert.equal(host.end, delivery.start + delivery.parts[1].end);
  for (const [t, given] of [
    [host.start + 1, false],
    [host.end - 1, true],
  ]) {
    const a = locate(delivery, t),
      b = locate(host, t);
    assert.equal(!!a.basket, !given);
    assert.equal(!!b.basket, given);
    assert.ok(Math.abs(a.z - b.z) < 1.3 && a.x === b.x);
  }
  assert.ok(!locate(delivery, delivery.end - 0.2).basket);
});

test("the village feed keeps both cases, household membership, stall ownership and a fresh clock", async () => {
  const env = { ...fixture(), REGION: "1", FORGE_ROUNDS: "0" };
  for (let d = 1; d <= 19; d++) await cycle(env, "village-" + d);
  const response = await worker.fetch(new Request("https://town.test/api/feed?lite=1"), env);
  assert.ok(Math.abs(Number(response.headers.get("X-Town-Time")) - Date.now()) < 10000);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const { town, items } = await response.json();
  assert.equal(
    town.people.reduce((n, p) => n + 1 + p.family.length, 0),
    town.current.population,
  );
  assert.equal(town.people.filter((p) => p.stall).length, town.current.stalls);
  assert.ok(town.people.every((p) => !p.mind && !p.statement));
  assert.ok(town.people.every((p) => Number.isFinite(p.routine.energy) && p.routine.close.length <= 3));
  assert.equal(items.length, 2);
  for (const item of items) {
    assert.equal(item.day, town.day);
    assert.equal(item.slot, town.people[item.citizen].slot);
  }
  assert.ok(town.outings?.length);
  const live = createDay(town, items);
  const positions = (day, t) => {
    day.advance(t);
    return day.trips.map((routes) => {
      const current = routes.find((r) => r.start <= t && t < r.end);
      if (current) return locate(current, t);
    });
  };
  for (let t = 0; t < 2975; t += 19) live.advance(t);
  const evening = positions(live, 2975);
  assert.ok(evening.filter((p) => p?.moving).length >= 2);
  assert.deepEqual(positions(createDay(town, items), 2975), evening);
  live.advance(hour);
  assert.deepEqual(positions(live, 2975), evening);
  const chats = live.trips.flat().filter((t) => t.parts[1]?.gesture === "chat" && !t.parts[1].meal);
  assert.ok(chats.length);
  for (const trip of chats) {
    const stop = trip.parts[1],
      host = live.trips[stop.site.i];
    assert.ok(
      host.some(
        (r) => r.start === trip.start + stop.start && r.end === trip.start + stop.end && r.parts[0].gesture === "chat",
      ),
    );
  }
  const old = await (await worker.fetch(new Request("https://town.test/api/case?id=1"), env)).json();
  assert.equal(old.day, 1);
  assert.ok(Number.isInteger(old.slot));
});

test("empty time is spent indoors with a walk through the door at both ends of an outing", () => {
  const home = homes[0];
  const town = { seed: 2026, day: 1, people: [{ i: 0, job: "Teacher", activity: "Working" }], outings: [] };
  const [trips] = schedule(town);
  const { start, end } = trips[0];
  const at = (t) => residentAt(home, trips, t);
  assert.ok(at(start - 2).indoors);
  assert.equal(at(start - 2).next, trips[0]);
  assert.equal(at(start - 0.5).stage, "Leaving home");
  assert.equal(at(end + 0.5).stage, "Going inside");
  assert.ok(at(end + 1).indoors);
  for (const t of [start, end]) {
    const a = at(t - 0.0001),
      b = at(t + 0.0001);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.001);
  }
  assert.ok(residentAt(home, [], hour, true).indoors);
});

test("saved outings reproduce the server day and change later choices without changing the books", () => {
  const w = createWorld(2026);
  for (let i = 0; i < 6; i++) advanceRegion(w);
  const before = structuredClone(w);
  const makeTown = (w) => ({
    people: residents(w.citizens, w.day),
    day: w.day,
    seed: w.seed,
    events: w.life.events,
    flows: w.life.flows,
    current: { weather: w.life.weather },
    departures: w.life.departures,
    outings: w.life.outings,
  });
  const cases = [{ day: w.day, citizen: 3, kind: "refund" }];
  const original = createDay(makeTown(w), cases);
  original.advance(hour);
  liveDay(w, cases);
  assert.deepEqual(w.life.outings, original.outings);
  const saved = JSON.parse(JSON.stringify(w));
  const after = createDay(makeTown(saved), cases);
  const times = (day) => day.trips.map((ts) => ts.map((t) => [t.start, t.end, t.reason, t.parts.map((p) => p.stage)]));
  assert.deepEqual(times(after), times(original));
  assert.ok(w.life.outings.some((o) => o[2].length > 1));
  assert.ok(w.citizens.some((c) => c.mind.leisure.energy !== 0));
  assert.ok(
    w.citizens.some((c) => c.mind.leisure.met.some((i) => !before.citizens[c.i].mind.ties[i] && c.mind.ties[i])),
  );
  assert.ok(w.citizens.every((c) => c.mind.energy >= 0 && c.mind.energy <= 100));
  assert.deepEqual(w.bal, before.bal);
  assert.deepEqual(w.life.flows, before.life.flows);
  assert.deepEqual(w.rng, before.rng);
  liveDay(w, cases);
  assert.deepEqual(w.life.outings, saved.life.outings);
  assert.deepEqual(
    w.citizens.map((c) => c.mind.energy),
    saved.citizens.map((c) => c.mind.energy),
  );
  advanceRegion(w);
  advanceRegion(saved);
  assert.ok(!w.life.outings);
  liveDay(w, []);
  liveDay(saved, []);
  assert.deepEqual(w.life.outings, saved.life.outings);
  assert.ok(w.citizens.every((c) => c.mind.leisure.day === 7));
});

test("remembered preferences affect destination choice, and a host can decline", () => {
  function plan(interests, health = 95) {
    const town = {
      seed: 902,
      day: 50,
      current: { weather: "Clear" },
      people: [
        { i: 0, friend: 1, activity: "Home", health: 95, routine: { interests, energy: 75, social: 12 } },
        { i: 1, friend: 0, activity: "Home", health, routine: { energy: 60, social: 12 } },
      ],
    };
    const day = createDay(town);
    day.advance(hour);
    return day;
  }
  const garden = plan({ garden: 2, rail: -2 });
  const rail = plan({ garden: -2, rail: 2 });
  assert.ok(garden.agents[0].visits.garden > (rail.agents[0].visits.garden || 0));
  assert.ok(garden.outings.some(([i, , host]) => i === 0 && host === 1));
  const sick = plan({}, 30);
  assert.ok(!sick.outings.some(([i, , host]) => i === 0 && host === 1));
});

test("residents conserving energy walk less than when free to explore", () => {
  const town = {
    seed: 109,
    day: 47,
    people: Array.from({ length: 24 }, (_, i) => ({ i, activity: "Home", health: 90, friend: (i + 5) % 24 })),
  };
  function distance(activity) {
    const day = createDay({ ...town, people: town.people.map((p) => ({ ...p, activity })) });
    day.advance(hour);
    return day.agents.reduce((sum, a) => sum + a.walked, 0);
  }
  assert.ok(distance("Resting") < distance("Home"));
});

test("water bills pass through the water board and finish at the AI desk", () => {
  const layer = {};
  const previous = globalThis.document;
  try {
    globalThis.document = { getElementById: () => layer, querySelector: () => null };
    replayMap(0, "water");
    assert.match(layer.innerHTML, /L155 327/);
    assert.doesNotMatch(layer.innerHTML, /L479 177/);
    assert.match(layer.innerHTML, /L572 355/);
    replayMap(0, "canary_refund");
    assert.match(layer.innerHTML, /L479 177/);
  } finally {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  }
});
