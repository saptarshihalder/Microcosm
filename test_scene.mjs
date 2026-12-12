import assert from "node:assert/strict";
import test from "node:test";
import { homes, sites, offices, route, sample, river, crossings, deck, destination, heading } from "./scene/walk.js";

test("every household has a distinct doorstep and every case has an office", () => {
  assert.equal(homes.length, 24);
  assert.equal(new Set(homes.map((h) => [h.x, h.z].join(","))).size, homes.length);
  for (const kind of ["balance", "bill", "water", "refund", "canary_refund"]) assert.ok(sites[offices[kind]]);
  assert.equal(destination({ i: 5, activity: "Resting" }), homes[5]);
  assert.equal(destination({ activity: "At the service desk" }), sites.hall);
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
