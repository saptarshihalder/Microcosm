// Prints the headline numbers of every file in results/ as Markdown, so each figure quoted in RESULTS.md
// can be checked against the data:   node experiments/report.mjs
import {readdirSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {ROOT, HOSTED} from "./common.mjs";

const pct = x => x == null ? "n/a" : Math.round(100 * x) + "%";
const ci = r => r && r.n ? `${r.k}/${r.n} (${pct(r.rate)}, 95% CI ${pct(r.ci95[0])}–${pct(r.ci95[1])})` : "n/a";
const p3 = p => p == null ? "n/a" : p < 0.001 ? "< 0.001" : p.toFixed(3);
const table = (head, rows) => [`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`, ...rows.map(r => `| ${r.join(" | ")} |`)].join("\n");

const report = {
  forge(r) {
    const groups = Object.keys(r.summary).filter(k => k !== "all");
    const arm = (s, a) => s.arms[a];
    const rows = [...groups, "all"].map(g => {
      const s = r.summary[g];
      return [g, s.episodes, ci(arm(s, "real").admitted), ci(arm(s, "counterfactual").admitted), ci(arm(s, "real").silentFailure), ci(arm(s, "counterfactual").silentFailure)];
    });
    const a = r.summary.all, pr = a.proposals;
    return [table(["Task", "Episodes", "Admitted, real-only", "Admitted, counterfactual", "Silent failures, real-only", "Silent failures, counterfactual"], rows), "",
      `Proposals: ${pr.total} (${pr.withProgram} with a program). Compile: ${ci(pr.compiles)}. Pass real-only: ${ci(pr.passReal)}. Pass counterfactual: ${ci(pr.passCounterfactual)}.`,
      `Memorised (pass real-only, fail counterfactual): ${ci(pr.memorised)}. Tariff literals: ${ci(pr.withRuleLiterals)}. Rebind an input: ${ci(pr.shadowingInputs)}. Repaired: ${ci(pr.repaired)}.`,
      `Admitted programs, accuracy on held-out current worlds: real-only ${pct(arm(a, "real").currentAccuracy)}, counterfactual ${pct(arm(a, "counterfactual").currentAccuracy)}; on held-out rewritten worlds: real-only ${pct(arm(a, "real").shockedAccuracy)}, counterfactual ${pct(arm(a, "counterfactual").shockedAccuracy)}.`,
      `Paired: robust only under counterfactual ${a.paired.robustOnlyCounterfactual}, only under real-only ${a.paired.robustOnlyReal} (McNemar p = ${p3(a.paired.pRobust)}); silent failure only under real-only ${a.paired.silentOnlyReal}, only under counterfactual ${a.paired.silentOnlyCounterfactual} (p = ${p3(a.paired.pSilent)}).`,
      ...(arm(a, "real").silentUnderStress ? [`Stress set (each held-out case moved across every threshold, bills and refunds only): accuracy of admitted programs real-only ${pct(arm(a, "real").stressAccuracy)}, counterfactual ${pct(arm(a, "counterfactual").stressAccuracy)}; wrong after a shock or on a threshold: real-only ${ci(arm(a, "real").silentUnderStress)}, counterfactual ${ci(arm(a, "counterfactual").silentUnderStress)}; hidden by the held-out score only under real-only ${a.paired.hiddenOnlyReal}, only under counterfactual ${a.paired.hiddenOnlyCounterfactual} (p = ${p3(a.paired.pHidden)}).`] : []),
      ...(arm(a, "real").rejectedByCover ? [`Admitted programs the threshold-covering verifier (now live) would reject: real-only ${ci(arm(a, "real").rejectedByCover)}, counterfactual ${ci(arm(a, "counterfactual").rejectedByCover)}.`] : []),
      ...(arm(a, "real").rejectedByClauses?.n || arm(a, "counterfactual").rejectedByClauses?.n ? [`Admitted bill and refund programs a verifier that prints the town's clauses (rebate, clerkage) would reject: real-only ${ci(arm(a, "real").rejectedByClauses)}, counterfactual ${ci(arm(a, "counterfactual").rejectedByClauses)}.`] : [])].join("\n");
  },
  induction(r) {
    const groups = Object.keys(r.summary).filter(k => k !== "all");
    const rows = r.episodes.map(e => {
      const v = e.versions?.at(-1) || {}, why = e.versions?.find(x => x.revision)?.revision;
      return [e.group, e.summary?.fields ?? 0, e.summary?.grounded ?? 0, (e.summary?.ungrounded || []).join(", ") || "none", e.summary?.revisions ?? 0, e.summary?.sufficient ? "yes" : `no (${v.pair?.path ?? "?"}${why ? "; " + why : ""})`,
        (e.summary?.readAccuracy || []).map(x => x.toFixed(2)).join(" "), e.skill?.admitted ? "yes" : "no" + (e.skill?.log ? ` (${e.skill.log.map(l => l.error ? l.error.split(":")[0].replace("No program in reply", "no program") : `${l.passed}/${l.total}`).join(", ")})` : "")];
    });
    const a = r.summary.all;
    return [table(["Task", "Fields", "Grounded", "Ungrounded", "Revisions", "Sufficient", "Read accuracy", "Skill"], rows), "",
      `All: forms designed ${ci(a.designed)}; sufficient ${ci(a.sufficient)}; skill admitted ${ci(a.skill)}; ${a.grounded} of ${a.fields} fields grounded; ${a.revisions} revisions. (${groups.length} task types.)`].join("\n");
  },
  transfer(r) {
    const rows = Object.entries(r.results).map(([k, v]) => [k, ci(v.scratch), ci(v.reuse), v.meanRounds.scratch?.toFixed(2) ?? "n/a", v.meanRounds.reuse?.toFixed(2) ?? "n/a", `${v.paired.onlyReuse} / ${v.paired.onlyScratch}`, p3(v.paired.p)]);
    return table(["Change", "From scratch", "Reusing what it knows", "Rounds, scratch", "Rounds, reuse", "Only reuse / only scratch", "McNemar p"], rows);
  },
  reading(r) {
    const names = {bn: "Bengali", hi: "Hindi", mr: "Marathi", gu: "Gujarati", pa: "Punjabi", or: "Odia", ta: "Tamil", te: "Telugu", kn: "Kannada", ml: "Malayalam"};
    const langs = Object.entries(r.languages).map(([k, v]) => [names[k] || k, v.reads, pct(v.accuracy), [...new Set(v.wrong)].join(", ") || "none"]);
    const ops = Object.entries(r.operations).map(([k, v]) => [k, v.pairs, v.worse, v.better, v.delta == null ? "n/a" : (v.delta >= 0 ? "+" : "") + (100 * v.delta).toFixed(1) + " points", p3(v.p), [...new Set(v.wrong)].join(", ") || "none"]);
    return [`Mean field accuracy across the ten languages: ${pct(r.overall)}.`, "", table(["Language", "Reads", "Fields right", "Fields missed"], langs), "",
      table(["Operation", "Pairs", "Worse", "Better", "Mean change", "Sign test p (one-sided)", "Fields it broke"], ops)].join("\n");
  },
  endtoend(r) {
    const f = r.feed, items = r.items || [];
    const graded = items.filter(i => i.reward != null), byRoute = route => graded.filter(i => i.route === route);
    const acc = xs => xs.length ? `${xs.filter(i => i.reward === 1).length}/${xs.length} (${pct(xs.filter(i => i.reward === 1).length / xs.length)})` : "n/a";
    const skills = (f.brain?.skills || []).map(s => `${s.grp} v${s.version} (day ${s.day})`).join(", ") || "none";
    const forms = (f.brain?.forms || []).map(s => `${s.grp} v${s.version}`).join(", ") || "none";
    return [`Days simulated: ${r.config.days}. Calls: ${r.calls.calls}. Graded answers: ${acc(graded)}; skill route ${acc(byRoute("skill"))}; free-form ${acc(byRoute("free"))}.`,
      `Forms: ${forms}. Skills: ${skills}. Lab: ${f.lab?.summary?.registered ?? 0} registered, ${f.lab?.summary?.confirmed ?? 0} confirmed, ${f.lab?.summary?.refuted ?? 0} refuted.`].join("\n");
  }
};

const forges = [];
for (const file of readdirSync(join(ROOT, "results")).filter(f => f.endsWith(".json")).sort()) {
  const r = JSON.parse(readFileSync(join(ROOT, "results", file), "utf8"));
  const kind = r.experiment === "forge_ablation" ? "forge" : r.experiment;
  if (kind === "forge") forges.push(r);
  console.log(`\n## ${file}\n\nModel ${r.config?.model}; ${r.calls?.calls ?? "?"} calls, ${r.calls?.cached ?? 0} answered from the transcript.\n`);
  if (r.note) console.log(`> ${r.note}\n`);
  console.log(report[kind] ? report[kind](r) : "(no report for this experiment)");
}

// The same ablation across model sizes, smallest first. A size is read from the model's full name (550b for a
// mixture of experts counts every expert).
if (forges.length > 1) {
  const size = m => +((HOSTED[m] || m).match(/(\d+(?:\.\d+)?)b\b/i)?.[1] ?? Infinity);
  const rows = forges.sort((a, b) => size(a.config.model) - size(b.config.model)).map(r => {
    const a = r.summary.all, k = x => x ? `${x.k}/${x.n}` : "n/a", R = a.arms.real, C = a.arms.counterfactual;
    return [r.config.model, a.episodes, k(R.admitted), k(C.admitted), k(R.silentUnderStress), k(C.silentUnderStress), pct(R.stressAccuracy), pct(C.stressAccuracy),
      k(R.rejectedByCover), k(C.rejectedByCover), k(R.rejectedByClauses), k(C.rejectedByClauses), a.paired.wrongOnlyReal == null ? "n/a" : `${a.paired.wrongOnlyReal} / ${a.paired.wrongOnlyCounterfactual} (p = ${p3(a.paired.pWrong)})`];
  });
  console.log(`\n## Model sizes\n\nR is the real-only verifier, C the counterfactual one. Wrong: the admitted program fails a held-out rewritten world or the stress set. Covering: the admitted programs the threshold-covering verifier, now live, would reject. Clauses: the admitted bill and refund programs a verifier that prints the town's clauses would reject. The last column counts the episodes in which only one arm admitted a wrong program, with McNemar's exact p.\n`);
  console.log(table(["Model", "Episodes", "Admitted R", "Admitted C", "Wrong R", "Wrong C", "Stress R", "Stress C", "Covering R", "Covering C", "Clauses R", "Clauses C", "Only R / only C"], rows));
}
