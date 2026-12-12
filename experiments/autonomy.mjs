import assert from "node:assert/strict";
import { advanceRegion } from "../region.js";
import { createWorld, auditWorld } from "../kernel.js";

const rows = [];
for (let seed = 2026; seed < 2034; seed++) {
  const w = createWorld(seed);
  let plans = 0,
    tickets = 0,
    food = 0,
    cancelled = 0,
    premiums = 0,
    attempts = 0,
    paid = 0;
  for (let day = 1; day <= 365; day++) {
    advanceRegion(w);
    const s = w.life.community;
    assert(auditWorld(w).conserved);
    plans += w.citizens.filter((c) => c.mind.policy?.give > 0).length;
    for (const [src, dst, amt, kind] of w.life.flows) {
      if (kind === "food") food += amt;
      if (kind === "ticket") tickets += amt;
      if (kind === "refund") cancelled += amt;
      if (kind === "upi_out") paid += amt;
      if (kind === "upi_out" || kind === "upi_fail") attempts++;
    }
    for (const c of w.citizens) {
      const m = c.mind;
      if (m.training?.job === c.job && m.training.until >= w.day && m.decision.outcome.income >= m.training.bonus)
        premiums += m.training.bonus;
    }
    if (s.sharedMeals)
      assert.equal(
        s.sharedMeals,
        w.citizens.reduce((n, c) => n + c.helped, 0),
      );
  }
  const s = w.life.community;
  const shared = w.citizens.reduce((n, c) => n + c.helped, 0);
  rows.push({
    seed,
    plans,
    shared,
    immediate: shared - (s.bufferMeals || 0),
    births: s.births,
    independent: s.nextAdult || 0,
    missed: w.life.missed,
    food,
    tickets,
    refunds: cancelled,
    premiums,
    attempts,
    upi: paid,
    trades: s.trades,
  });
}
const sum = Object.fromEntries(
  Object.keys(rows[0])
    .slice(1)
    .map((k) => [k, rows.reduce((s, r) => s + r[k], 0)]),
);
console.log(JSON.stringify({ days: 365, townsPerRegion: 3, scope: "Home town, no AI desk", rows, sum }, null, 2));
