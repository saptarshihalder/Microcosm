import assert from "node:assert/strict";
import test from "node:test";
import { homes, sites, offices, route, sample, river, crossings, deck, destination, heading } from "./scene/walk.js";
import { clock, hour, trainRun, addresses } from "./public/streets.js";
import { layout, schedule, locate, replayTrip } from "./scene/day.js";
import { createWorld } from "./kernel.js";
import { advanceRegion } from "./region.js";
import { fixture } from "./test_db.mjs";
import worker, { cycle } from "./worker.js";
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
  for (let day = 1; day <= 120; day++) {
    advanceRegion(w);
    if (![10, 12, 120].includes(day)) continue;
    const people = w.citizens.map((c) => ({ ...c, stall: c.mind.enterprise, family: c.mind.family }));
    const t = { people, day, seed: w.seed, flows: w.life.flows };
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
    const family = plan.lots.flatMap((l) =>
      people[l.i].family.map((_, j) => ({ x: l.x + (j ? 0.96 : -0.96), z: l.z - 1.5 })),
    );
    assert.equal(family.length + people.length, w.life.community.population);
    for (const p of people)
      if (/^Harvested|Tending/.test(p.activity)) {
        assert.equal(routes[p.i][0].parts[1].site.key, "field");
      }
    for (let t = 0; t < hour; t += 0.25) {
      const positions = plan.lots
        .map((l) => {
          const route = routes[l.i].find((r) => r.start <= t && t <= r.end);
          return route ? locate(route, t) : { x: l.x, z: l.z - 1.74 };
        })
        .concat(family);
      for (let i = 0; i < positions.length; i++)
        for (let j = 0; j < i; j++) {
          const a = positions[i],
            b = positions[j];
          if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 0.9 ** 2) assert.fail("Collision on day " + day + " at " + t);
        }
    }
  }
});

test("the village feed keeps both cases, household membership, stall ownership and a fresh clock", async () => {
  const env = { ...fixture(), REGION: "1", FORGE_ROUNDS: "0" };
  for (let d = 1; d <= 14; d++) await cycle(env, "village-" + d);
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
  assert.equal(items.length, 2);
  for (const item of items) {
    assert.equal(item.day, town.day);
    assert.equal(item.slot, town.people[item.citizen].slot);
  }
  const old = await (await worker.fetch(new Request("https://town.test/api/case?id=1"), env)).json();
  assert.equal(old.day, 1);
  assert.ok(Number.isInteger(old.slot));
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
