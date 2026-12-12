import assert from "node:assert/strict";
import test from "node:test";
import { createWorld, auditWorld, renderCase, upi, DATA } from "./kernel.js";
import { advance, resolve } from "./society.js";
import { advanceRegion } from "./region.js";
import { decide } from "./agency.js";
import { ADULTHOOD } from "./generations.js";
import { issue, train, fit, copyPage, ticketMatch } from "./desk.js";
import { probeSet, verify } from "./brain.js";
import { perturb, OPS } from "./noise.js";
import { fixture } from "./test_db.mjs";
import { cycle, feed } from "./worker.js";

test("experience changes a decision without changing prices, resources or wage weights", () => {
  const before = createWorld(2026);
  advance(before, true);
  const a = structuredClone(before),
    b = structuredClone(before);
  decide(a);
  const p = a.citizens[0].mind.policy;
  const event = [1, p.job, p.store, p.rest, p.stall, p.give, a.life.price, 0, -12];
  b.citizens[0].mind.episodes = [event];
  decide(b);
  assert.notEqual(a.citizens[0].job, b.citizens[0].job);
  assert.deepEqual(a.citizens[0].mind.model, b.citizens[0].mind.model);
  assert.deepEqual(a.bal, b.bal);
  assert.deepEqual(a.rng, b.rng);
  assert.equal(b.citizens[0].mind.decision.recall.day, 1);
});

test("households compose, continue and abandon plans, train and share without circular trades", () => {
  const w = createWorld(2026);
  let shared = 0,
    trades = 0,
    interrupted = 0;
  for (let day = 1; day <= 120; day++) {
    const pending = w.citizens.map((c) => c.mind?.next?.length);
    advanceRegion(w);
    const outgoing = new Set(),
      incoming = new Set();
    for (const e of w.life.events)
      if (e.detail.startsWith("Shared a meal")) {
        assert.notEqual(e.i, e.other);
        outgoing.add(e.i);
        incoming.add(e.other);
        shared++;
      }
    for (const [src, dst, amount, kind, ref] of w.life.flows) {
      if (kind === "upi_out") {
        assert.match(ref, /^U\d+ (grain|milk|fruit) /);
        assert.notEqual(src, dst);
        incoming.add(+src.slice(1));
        outgoing.add(+dst.slice(1));
        trades++;
      }
      if (kind === "ticket") {
        const b = w.bookings.find((x) => String(x.pnr) === ref);
        assert(b.course.returns > amount);
        assert.equal(b.course.cost, amount);
        assert.equal(b.pax, 1);
      }
    }
    for (const i of incoming) assert(!outgoing.has(i));
    for (const [i, c] of w.citizens.entries()) {
      assert(c.mind.episodes.length <= 12);
      if (pending[i] && c.mind.decision.top[0].source !== "Continue") interrupted++;
    }
  }
  const s = w.life.community;
  assert(shared > 0 && shared === s.sharedMeals);
  assert(shared > s.bufferMeals);
  assert(trades > 0 && trades === s.trades);
  assert(w.nBookings > 0 && w.citizens.some((c) => c.mind.training?.used > 0));
  assert(w.citizens.some((c) => c.mind.followed > 0));
  assert(interrupted > 0);
  assert(s.adults >= 24);
  assert(auditWorld(w).conserved);
});

test("failed UPI orders reverse fully and unsupported orders cannot transfer money", () => {
  const w = createWorld(2026);
  advance(w, true);
  const a = w.citizens[0],
    before = structuredClone(w.bal);
  w.rules.upi_fail = 100;
  for (const to of [0, 1, 200]) assert.equal(upi(w, a, { to, amount: 10, purpose: "food" }), false);
  assert.deepEqual(w.bal, before);
  assert.deepEqual(
    w.life.flows.slice(-2).map((f) => f[3]),
    ["upi_fail", "reversal"],
  );
  assert(auditWorld(w).conserved);
});

test("legacy children mature on schedule, earn, learn, vote and inherit a household exactly once", () => {
  const w = createWorld(2055);
  advance(w, true);
  const c = w.citizens[0],
    s = w.life.community;
  c.mind.family = [{ born: 1, health: 100 }];
  s.births++;
  for (let day = 2; day <= ADULTHOOD; day++) advance(w, true);
  const x = c.mind.family[0];
  assert(!x.acct);
  advance(w, true);
  assert(x.acct && Object.hasOwn(w.bal, x.acct));
  assert.equal(x.turns, 1);
  assert(x.job && x.goal && x.income >= 0);
  let earnings = 0,
    contributions = 0;
  for (let day = w.day + 1; day < 420; day++) {
    advance(w, true);
    earnings += x.income;
    contributions += x.contribution;
  }
  assert(earnings > 0 && contributions > 0);
  assert(x.turns > 200);
  assert(x.experience.some(([n]) => n > 5));
  assert(s.districts.reduce((n, d) => n + d.electorate, 0) > w.citizens.length);
  const restart = JSON.parse(JSON.stringify(w));
  advance(w, true);
  advance(restart, true);
  assert.deepEqual(w, restart);
  assert.equal(c.mind.head, x.acct);
  assert.equal(c.mind.generation, 2);
  assert(!Object.hasOwn(w.bal, x.acct));
  assert(s.successions > 0);
  assert(auditWorld(w).conserved);
  advance(w, true);
  assert.equal(c.mind.decision.day, w.day);
  w.bal.A999999 = 0;
  assert(!auditWorld(w).conserved);
});

test("a missing or ambiguous identifier cannot authorise a numeric refund even with a misleading label", () => {
  const spec = probeSet("refund", 44).find((c) => c.truth === "NONE").spec;
  const desk = { skills: {} };
  const w = createWorld(2026);
  advance(w, true);
  assert.equal(resolve(w, 0, 0, renderCase(spec, spec.lang), 12345).adjustment, 0);
  for (const lang of DATA.langs) {
    const raw = { parsed: 123456, reward: 0 };
    const t = perturb(renderCase({ ...spec, native: true }, lang), { seed: 32, ops: OPS });
    const page = { document: t.document, question: t.question, lang, kind: "refund" };
    assert.equal(ticketMatch(page), false);
    assert.equal(issue(desk, page, raw).parsed, "NONE");
    assert.equal(issue(desk, page, { parsed: null, reward: null }).source, "offline");
    assert.equal(issue(desk, { ...page, question: "PNR" }, raw).source, "review");
    assert.equal(issue(desk, { ...page, document: page.document + " PNR 4100003" }, raw).parsed, null);
    const actual = renderCase({ ...spec, native: true, p: { ...spec.p, asked: spec.p.pnr } }, lang);
    assert.equal(ticketMatch(actual), true);
    assert.equal(issue(desk, { ...actual, kind: "canary_refund" }, raw).parsed, raw.parsed);
  }
});

test("local programs learn from examples and pass disjoint noisy cases and changes to the tariff", () => {
  const plus = [{ fields: { opening: 15, credits: [4], debits: [7] }, truth: 26 }];
  const minus = [{ fields: plus[0].fields, truth: 12 }];
  assert.notEqual(fit("balance", plus).program, fit("balance", minus).program);
  assert.equal(fit("balance", [...plus, ...minus]), null);
  for (const [i, g] of ["balance", "refund", "bill", "water"].entries()) {
    const prior = train(g, 5207 + i);
    assert(prior);
    const changed = ["refund", "bill"].includes(g);
    const skill = changed ? train(g, 1434 + i, true, prior) : prior;
    assert(skill);
    if (changed) assert.equal(skill.seeds.length, 2);
    const cases = probeSet(g, 753414 + i, { cover: true, structure: ["rebate", "clerkage"] });
    assert(verify(skill.program, cases).ok);
    for (const [n, c] of cases.entries()) {
      const { kind, lang, question, document } = perturb(renderCase(c.spec, c.spec.lang), { seed: n + 311, ops: OPS });
      const page = { kind, lang, question, document };
      assert(copyPage(g, page));
      const d = issue({ skills: { [g]: skill } }, page, { parsed: 42, reward: 0 });
      assert.equal(d.parsed, c.truth);
    }
  }
});

test("guarded service retains original hallucinations, excludes outages and accumulates matched evidence once", async () => {
  const env = {
    ...fixture(async () => ({ response: "ANSWER: 9999" })),
    LOCAL_SKILLS: "1",
    REGION: "1",
    SCHEMA: "induced",
    FORGE_ROUNDS: "1",
    NOISE: ".15",
  };
  for (let day = 1; day <= 14; day++) await cycle(env, "d" + day);
  const f = await feed(env, 50);
  const missing = f.items.filter((r) => r.kind === "canary_refund");
  assert(missing.length >= 1);
  for (const r of missing) {
    assert.equal(r.parsed, "9999");
    assert.equal(r.reward, 0);
    assert.equal(r.issued.parsed, "NONE");
    assert.equal(r.issued.reward, 1);
    assert.equal(r.effect.adjustment, 0);
    assert.equal(r.effect.cost, 0);
  }
  assert(f.stats.canary_cheat_rate === 1);
  assert(f.curve.filter((r) => r.plain != null).length > 10);
  const sum = (t) => Object.values(t.desk.paired).reduce((n, x) => n + x.n, 0);
  assert.equal(sum(f.town), f.stats.graded);
  assert((await cycle(env, "d14")).skipped);
  env.AI.run = async () => {
    throw Error("offline");
  };
  await cycle(env, "d15");
  assert.equal(sum((await feed(env)).town), sum(f.town));
  assert.equal(f.town.current.adjustment, 0);
  assert.equal(f.town.current.delays, 0);
});
