// Experiment 3. Continual learning with a real model: does what the desk already knows make new work easier?
//
//   arrival   A document type the desk has never seen (the water bill). The Forge writes its first skill
//             either from scratch or with the library of verified programs it already has (the electricity
//             bill skill among them), as the live system does when LIBRARY=1.
//   clause    A structural rule change: refunds start deducting a clerkage charge per passenger. The Forge
//             adapts either from scratch or by revising the skill it already has (the live system passes the
//             failing skill as the "prior"). The verifier requires the new program to stay right on documents
//             without the clause (backward compatibility) and to be right on documents with it.
// Both arms see the same examples and the same verifier; episodes are paired by seed.
//
//   node experiments/transfer.mjs --model=qwen2.5-3b --episodes=10
import {probeSet, forge, verify, REFERENCE} from "../brain.js";
import {args, client, chat, FORGER, rate, mcnemar, save} from "./common.mjs";

const cfg = args({model: "qwen2.5-3b", episodes: 10, rounds: 3, which: "arrival,clause"});
const ai = client("transfer-" + cfg.model);
const llm = p => chat(ai, cfg.model, FORGER, p, 900);
const LIBRARY = [
  {title: "Electricity bill and payment date", program: REFERENCE.bill.replace(/\nlet rebate[^\n]*\n/, "\n").replace("max(0, a + b + c + fixed_charge + late_fee_per_day * max(0, pay_day - due_day) - rebate)", "a + b + c + fixed_charge + late_fee_per_day * max(0, pay_day - due_day)")},
  {title: "Bank passbook", program: REFERENCE.balance}
];
const OLD_REFUND = REFERENCE.refund.replace(" - clerkage_per_passenger * passengers", "");

const designs = {
  async arrival(seed, arm) {
    const cases = probeSet("water", seed), examples = probeSet("water", seed ^ 0x5bd1e995, {worlds: 2, perWorld: 4}).filter(c => c.source === "probe").slice(0, 7);
    return forge(llm, "water", examples.map(({fields, truth}) => ({fields, truth})), cases, {rounds: cfg.rounds, library: arm === "reuse" ? LIBRARY : null});
  },
  async clause(seed, arm) {
    // Old documents (no clause) and new ones (with it), as the live verifier would hold them after the shock.
    const cases = [...probeSet("refund", seed, {worlds: 2}).filter(c => c.source === "probe"), ...probeSet("refund", seed + 1, {structure: ["clerkage"]})];
    const fresh = probeSet("refund", seed ^ 0x5bd1e995, {worlds: 4, perWorld: 6, structure: ["clerkage"]}).filter(c => c.fields.clerkage_per_passenger > 0);
    const examples = [...fresh.slice(0, 4), ...cases.filter(c => c.source === "probe").slice(0, 3)];
    return forge(llm, "refund", examples.map(({fields, truth}) => ({fields, truth})), cases, {rounds: cfg.rounds, prior: arm === "reuse" ? OLD_REFUND : null});
  }
};

const results = {};
for (const which of cfg.which.split(",")) {
  const eps = [];
  for (let e = 0; e < cfg.episodes; e++) {
    const seed = 3000 + 53 * e, ep = {seed};
    for (const arm of ["scratch", "reuse"]) {
      const out = await designs[which](seed, arm);
      ep[arm] = {admitted: !!out.program, rounds: out.program ? out.log.length : null, program: out.program,
        log: out.log.map(l => ({round: l.round, passed: l.passed, total: l.total, error: l.error, repaired: l.repaired}))};
    }
    eps.push(ep);
    console.log(which, e, "scratch:", ep.scratch.admitted ? "r" + ep.scratch.rounds : "-", "reuse:", ep.reuse.admitted ? "r" + ep.reuse.rounds : "-", `(${ai.stats.calls} calls)`);
  }
  const b = eps.filter(e => e.reuse.admitted && !e.scratch.admitted).length, c = eps.filter(e => !e.reuse.admitted && e.scratch.admitted).length;
  results[which] = {
    scratch: rate(eps.filter(e => e.scratch.admitted).length, eps.length),
    reuse: rate(eps.filter(e => e.reuse.admitted).length, eps.length),
    meanRounds: Object.fromEntries(["scratch", "reuse"].map(a => {const xs = eps.filter(e => e[a].admitted); return [a, xs.length ? xs.reduce((s, e) => s + e[a].rounds, 0) / xs.length : null];})),
    paired: {onlyReuse: b, onlyScratch: c, p: mcnemar(b, c)},
    episodes: eps
  };
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(results).map(([k, v]) => [k, {...v, episodes: undefined}])), null, 1));
console.log("wrote", save("transfer-" + cfg.model, {experiment: "transfer", config: cfg, calls: ai.stats, results}));
