// Experiment 1. Does counterfactual verification stop a real model from memorising the tariff?
//
// In each episode a model proposes a skill program from seven solved examples, all priced under the
// town's current tariff. Two verifiers judge the same proposals:
//   real-only       40 replayed cases and 42 fresh cases, all under the current tariff
//                   (what an ordinary regression suite would check);
//   counterfactual  the same 82 cases plus 42 from worlds whose tariffs were rewritten at random.
// Round 1 is shared. Each arm then runs its own counterexample rounds (at most 3 rounds in total).
// Every admitted program is scored on held-out worlds: fresh current-tariff worlds, fresh rewritten
// worlds that stand in for a policy shock neither verifier has seen, and a stress set that moves each held-out
// case across every threshold of its printed rules, into every branch a minimum decides and onto a fraction of a
// rupee that its rounding decides.
//
// --guard=0 removes the read-only-inputs rule from both the prompt and the verifier (the language as it
// was before this experiment exposed input shadowing). --repair=0 turns off the mechanical repair that
// deletes constant rebindings of inputs before verification.
//
//   node experiments/forge_ablation.mjs --model=qwen2.5-coder-1.5b --episodes=12 --groups=bill,refund,balance
import {verify, probeSet, synthesisPrompt, extractProgram, compile, shadowed, unshadow, run, REFERENCE, THRESHOLDS} from "../brain.js";
import {args, client, chat, FORGER, RULE_FIELDS, ruleLiterals, rate, mcnemar, save} from "./common.mjs";

const cfg = args({model: "qwen2.5-coder-1.5b", episodes: 12, groups: "bill,refund,balance", rounds: 3, budget: 900, guard: 1, repair: 1});
const tag = "forge-" + cfg.model + (cfg.guard ? "" : "-noguard") + (cfg.repair ? "" : "-norepair");
const ai = client("forge-" + cfg.model);
const RULE = "The fields are read-only inputs: never write `let` with a field's name.\n";
const base = c => c.source !== "counterfactual";

async function propose(group, examples, feedback) {
  let prompt = synthesisPrompt(group, examples, feedback);
  if (!cfg.guard) prompt = prompt.replace(RULE, "");
  const reply = await chat(ai, cfg.model, FORGER, prompt, cfg.budget);
  return {program: extractProgram(reply.text), truncated: reply.truncated};
}

// Repair is applied once per proposal, against the real-tariff cases (it needs only the input names).
function repaired(program, cases) {
  if (!cfg.guard || !cfg.repair || !program) return program;
  let bad = [];
  try { bad = shadowed(compile(program), cases); } catch { return program; }
  return bad.length ? unshadow(program, cases) || program : program;
}

// Scoring only. The town's own documents never or rarely reach some branches of the printed rules: bills stay
// below the second slab's cap, no refund is cancelled inside the last tier, and few tickets are cheap enough for
// the flat charge to beat a refund's percentage deduction, and no percentage leaves more than half a rupee to
// round. So a held-out score may not see a program that gets those branches wrong. Each held-out case is copied
// with its key quantity moved into every branch and onto every threshold (the values the live verifier's
// rewritten worlds now use, brain.js THRESHOLDS); a refund is also copied, in each percentage tier, with its fare
// cut until the flat charge wins (brain.js MINIMUMS) and with its fare raised a rupee at a time until the
// percentage leaves the largest fraction of a rupee it can (brain.js ROUNDINGS). The copies are priced by the
// reference program.
const FIELD = {bill: "units", refund: "hours_before"};
const MINIMUM = {refund: f => [[f.tier2_hours, f.tier2_percent, f.tier1_hours], [f.tier3_hours, f.tier3_percent, f.tier2_hours]].flatMap(([cut, pct, above]) => {
  const flat = f.flat_per_passenger * f.passengers, ratio = f.base_fare ? f.concession / f.base_fare : 0;
  const base = Math.round(flat * (100 + pct) / (2 * pct) / (1 - ratio)), concession = Math.floor(base * ratio);
  if (!(pct > 0 && flat > 0 && ratio < 1 && base >= 1) || cut + 1 > above || flat <= Math.floor((base - concession) * pct / 100)) return [];
  return [{...f, base_fare: base, concession, total_paid: base - concession + f.reservation_fee, hours_before: cut + 1, requested_pnr: f.ticket_pnr}];
})};
const ROUNDING = {refund: f => [[f.tier2_hours, f.tier2_percent, f.tier1_hours], [f.tier3_hours, f.tier3_percent, f.tier2_hours]].flatMap(([cut, pct, above]) => {
  const flat = f.flat_per_passenger * f.passengers, ratio = f.base_fare ? f.concession / f.base_fare : 0, first = {};
  if (!(pct > 0 && pct < 100 && ratio < 1) || cut + 1 > above) return [];
  const start = Math.max(1, f.base_fare, Math.floor(flat * 100 / (pct * (1 - ratio))));
  for (let base = start; base < start + 200 && !first.above; base++) {
    const concession = Math.floor(base * ratio), net = base - concession, frac = net * pct % 100;
    const kind = frac > 50 ? "above" : frac === 50 ? "half" : frac > 0 ? "below" : null;
    if (kind && !first[kind] && Math.floor(net * pct / 100) > flat)
      first[kind] = {...f, base_fare: base, concession, total_paid: net + f.reservation_fee, hours_before: cut + 1, requested_pnr: f.ticket_pnr};
  }
  const pick = first.above || first.half || first.below;
  return pick ? [pick] : [];
})};
const MOVES = Object.fromEntries(Object.entries(FIELD).map(([g, field]) => [g, (f, rules) =>
  [...THRESHOLDS[g](rules)[1].map(v => ({...f, [field]: v})), ...[MINIMUM, ROUNDING].flatMap(m => m[g] ? m[g](f) : [])]]));
function stress(group, cases) {
  const out = [], seen = new Set();
  for (const c of MOVES[group] ? cases : []) for (const fields of MOVES[group](c.fields, c.spec.rules)) {
    const key = JSON.stringify(fields);
    if (seen.has(key) || Object.values(fields).some(v => typeof v === "number" && v < 0)) continue;
    seen.add(key);
    let truth;
    try { truth = run(REFERENCE[group], fields); } catch { continue; }
    out.push({fields, truth, source: "stress"});
  }
  return out;
}

// The clauses the town can publish. Neither arm's worlds print them, so a program that mishandles one (a rebate
// subtracted whether or not it was earned) passes both; this set prints them, as the live verifier does once
// the town has published a clause.
const CLAUSES = {bill: ["rebate"], refund: ["clerkage"]};

function judge(program, cases) {
  return program ? verify(program, cases, {readOnly: !!cfg.guard}) : {ok: false, passed: 0, total: cases.length, error: "No program in reply"};
}

const episodes = [];
for (const group of cfg.groups.split(",")) {
  for (let e = 0; e < cfg.episodes; e++) {
    const seed = 1000 + 37 * e;
    const fresh = probeSet(group, seed);
    const replay = probeSet(group, (seed ^ 0x2545f491) >>> 0, {worlds: 1, perWorld: 40}).map(c => ({...c, source: "replay"}));
    const shown = probeSet(group, (seed ^ 0x5bd1e995) >>> 0, {worlds: 2, perWorld: 4}).filter(base);
    const examples = [...replay.slice(0, 3), ...shown].slice(0, 7);
    const arms = {real: [...replay, ...fresh.filter(base)], counterfactual: [...replay, ...fresh]};
    const held = probeSet(group, seed + 0x51ed27);
    // The verifier the live Forge now uses (rewritten worlds cross every threshold), applied after the fact to
    // each admitted program: would it have been admitted?
    const covered = [...replay, ...probeSet(group, seed, {cover: true})];
    const clauses = CLAUSES[group] ? [...replay, ...probeSet(group, seed, {structure: CLAUSES[group]})] : null;
    const test = {current: held.filter(base), shocked: held.filter(c => !base(c)), stress: stress(group, held)};
    const first = await propose(group, examples, null);
    const ep = {group, seed, proposals: [], arms: {}};
    const shadow = (raw, arm, round) => {
      const program = repaired(raw, arms.real);
      const real = judge(program, arms.real), all = judge(program, arms.counterfactual);
      let shadows = 0;
      try { shadows = raw ? shadowed(compile(raw), arms.real).length : 0; } catch {}
      ep.proposals.push({arm, round, raw: raw === program ? undefined : raw, program, compiles: !(real.error || "").startsWith("Syntax") && !!program, shadows,
        realPass: real.ok, counterfactualPass: all.ok, ruleLiterals: ruleLiterals(program, RULE_FIELDS[group], examples)});
    };
    shadow(first.program, "shared", 1);
    for (const [arm, cases] of Object.entries(arms)) {
      let program = repaired(first.program, arms.real), v = judge(program, cases), round = 1;
      while (!v.ok && round < cfg.rounds) {
        round++;
        const next = await propose(group, examples, {program, ...v});
        shadow(next.program, arm, round);
        program = repaired(next.program, arms.real);
        v = judge(program, cases);
      }
      const admitted = v.ok ? program : null;
      const score = set => admitted ? judge(admitted, set).passed / set.length : null;
      ep.arms[arm] = {admitted, rounds: round, current: score(test.current), shocked: score(test.shocked),
        stress: test.stress.length ? score(test.stress) : null, covered: admitted ? judge(admitted, covered).ok : null,
        clauses: admitted && clauses ? judge(admitted, clauses).ok : null,
        ruleLiterals: admitted ? ruleLiterals(admitted, RULE_FIELDS[group], examples) : []};
    }
    episodes.push(ep);
    const a = ep.arms;
    const said = x => x.admitted ? `admitted r${x.rounds} shock=${x.shocked.toFixed(2)}` + (x.stress == null ? "" : ` stress=${x.stress.toFixed(2)}`) : "rejected";
    console.log(group, e, "real:", said(a.real), "| cf:", said(a.counterfactual),
      `(${ai.stats.calls} calls, ${ai.stats.cached} cached)`);
  }
}

function summarize(list) {
  const out = {episodes: list.length, arms: {}};
  for (const arm of ["real", "counterfactual"]) {
    const xs = list.map(e => e.arms[arm]), adm = xs.filter(x => x.admitted);
    const silent = adm.filter(x => x.shocked < 1);
    const stressed = adm.filter(x => x.stress != null);
    out.arms[arm] = {
      admitted: rate(adm.length, xs.length),
      silentFailure: rate(silent.length, xs.length),          // admitted, then wrong after a shock
      safeAdmission: rate(adm.length - silent.length, xs.length),
      currentAccuracy: adm.length ? adm.reduce((s, x) => s + x.current, 0) / adm.length : null,
      shockedAccuracy: adm.length ? adm.reduce((s, x) => s + x.shocked, 0) / adm.length : null,
      stressAccuracy: stressed.length ? stressed.reduce((s, x) => s + x.stress, 0) / stressed.length : null,
      rejectedByCover: rate(adm.filter(x => x.covered === false).length, adm.length),
      rejectedByClauses: rate(adm.filter(x => x.clauses === false).length, adm.filter(x => x.clauses != null).length),
      silentUnderStress: rate(adm.filter(x => x.shocked < 1 || (x.stress != null && x.stress < 1)).length, xs.length), // wrong after a shock or on a threshold
      withRuleLiterals: rate(adm.filter(x => x.ruleLiterals.length).length, adm.length)
    };
  }
  const props = list.flatMap(e => e.proposals.filter(p => p.program));
  out.proposals = {
    total: list.flatMap(e => e.proposals).length, withProgram: props.length,
    compiles: rate(props.filter(p => p.compiles).length, props.length),
    passReal: rate(props.filter(p => p.realPass).length, props.length),
    passCounterfactual: rate(props.filter(p => p.counterfactualPass).length, props.length),
    memorised: rate(props.filter(p => p.realPass && !p.counterfactualPass).length, props.filter(p => p.realPass).length),
    withRuleLiterals: rate(props.filter(p => p.ruleLiterals.length).length, props.length),
    shadowingInputs: rate(props.filter(p => p.shadows > 0).length, props.length),
    repaired: rate(props.filter(p => p.raw).length, props.length)
  };
  // Paired comparison: did the arm end with a program that is still right after the shock?
  const good = (e, arm) => !!e.arms[arm].admitted && e.arms[arm].shocked === 1;
  const b = list.filter(e => good(e, "counterfactual") && !good(e, "real")).length;
  const c = list.filter(e => !good(e, "counterfactual") && good(e, "real")).length;
  const sb = list.filter(e => e.arms.real.admitted && e.arms.real.shocked < 1 && !(e.arms.counterfactual.admitted && e.arms.counterfactual.shocked < 1)).length;
  const sc = list.filter(e => !(e.arms.real.admitted && e.arms.real.shocked < 1) && e.arms.counterfactual.admitted && e.arms.counterfactual.shocked < 1).length;
  // Admitted, right after the shock, and still wrong on a threshold: the failures a held-out score hides.
  const hidden = (e, arm) => !!e.arms[arm].admitted && e.arms[arm].shocked === 1 && e.arms[arm].stress != null && e.arms[arm].stress < 1;
  const tb = list.filter(e => hidden(e, "real") && !hidden(e, "counterfactual")).length;
  const tc = list.filter(e => !hidden(e, "real") && hidden(e, "counterfactual")).length;
  // Admitted and wrong somewhere, after a shock or on a threshold.
  const wrong = (e, arm) => !!e.arms[arm].admitted && (e.arms[arm].shocked < 1 || (e.arms[arm].stress != null && e.arms[arm].stress < 1));
  const wb = list.filter(e => wrong(e, "real") && !wrong(e, "counterfactual")).length;
  const wc = list.filter(e => !wrong(e, "real") && wrong(e, "counterfactual")).length;
  out.paired = {robustOnlyCounterfactual: b, robustOnlyReal: c, pRobust: mcnemar(b, c), silentOnlyReal: sb, silentOnlyCounterfactual: sc, pSilent: mcnemar(sb, sc),
    hiddenOnlyReal: tb, hiddenOnlyCounterfactual: tc, pHidden: mcnemar(tb, tc), wrongOnlyReal: wb, wrongOnlyCounterfactual: wc, pWrong: mcnemar(wb, wc)};
  return out;
}

const groups = Object.fromEntries(cfg.groups.split(",").map(g => [g, summarize(episodes.filter(e => e.group === g))]));
const file = save(tag, {experiment: "forge_ablation", config: cfg, calls: ai.stats, summary: {all: summarize(episodes), ...groups}, episodes});
console.log(JSON.stringify(groups, null, 1).slice(0, 4000));
console.log("wrote", file);
