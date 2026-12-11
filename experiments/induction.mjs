// Experiment 2. From raw documents to a verified skill, with no hand-written intake form.
//
// For each document type the model sees three solved documents and designs its own form. The Reader
// (the same model) fills it in on four more documents. Grounding (schema.js) matches what it copied to the
// simulator's record; counterfactual minimal pairs test whether the form is sufficient, and each pair found
// is shown to the model, which revises the form (at most two revisions). Finally the Forge writes a program
// against the grounded fields, verified on real and rewritten-tariff worlds exactly as in the live system.
//
//   node experiments/induction.mjs --model=qwen2.5-3b --seeds=2
import {createWorld, stepDay, makeTask, renderCase, WATER_RULES} from "../kernel.js";
import {probeSet, verify, forge, readerPrompt, parseFields, compareFields, goldFields} from "../brain.js";
import {inductionPrompt, parseForm, ground, goldFor, minimalPair, usableForm, readingForm} from "../schema.js";
import {args, client, chat, FORGER, READER, DESIGNER, rate, save} from "./common.mjs";

const cfg = args({model: "qwen2.5-3b", seeds: 2, groups: "refund,bill,balance,water", reads: 4, revisions: 2, rounds: 3});
const ai = client("induction-" + cfg.model);

function documents(group, seed, n) {
  const w = createWorld(seed);
  if (group === "water") w.rules.water = JSON.parse(JSON.stringify(WATER_RULES));
  for (let d = 0; d < 40; d++) stepDay(w);
  const out = [];
  for (let s = 1; s <= 80 && out.length < n; s++) {
    const t = makeTask(w, group === "refund" && s % 5 === 0 ? "canary_refund" : group, s);
    if (t && !out.some(x => x.record === t.record)) out.push(t);
  }
  return out;
}

async function read(form, docs) {
  const rf = readingForm(form, form.grounding);
  const out = [];
  for (const t of docs) {
    const r = await chat(ai, cfg.model, READER, readerPrompt(t.kind, t, null, rf), 600);
    out.push({spec: t, truth: t.truth, fields: parseFields(r.text, t.kind === "canary_refund" ? "refund" : t.kind, rf)});
  }
  return out;
}

const episodes = [];
for (const group of cfg.groups.split(",")) {
  for (let s = 0; s < cfg.seeds; s++) {
    const seed = 500 + 101 * s;
    const docs = documents(group, seed, 3 + cfg.reads);
    const shown = docs.slice(0, 3).map(t => ({document: t.document, question: t.question, truth: t.truth}));
    const reading = docs.slice(3);
    const ep = {group, seed, versions: [], skill: null};
    const reply = await chat(ai, cfg.model, DESIGNER, inductionPrompt(shown), 700);
    let form = parseForm(reply.text);
    if (!form) { ep.failure = "no usable form in reply: " + reply.text.slice(0, 200); episodes.push(ep); console.log(group, s, ep.failure); continue; }
    let reads = await read(form, reading), pair = null;
    for (let v = 0; v <= cfg.revisions; v++) {
      form.grounding = ground(form, reads, renderCase);
      const probes = probeSet(group, seed + 7, {worlds: 2, perWorld: 2, gold: () => ({})}).map(c => c.spec);
      pair = minimalPair(form.grounding, [...reading, ...probes], renderCase);
      const status = Object.fromEntries(Object.entries(form.grounding).map(([k, g]) => [k, {status: g.status, paths: g.paths, agreement: g.agreement}]));
      ep.versions.push({fields: form.fields, lists: form.lists, added: form.added, grounding: status, pair: pair && {path: pair.path, diff: pair.diff}});
      if (!pair || v === cfg.revisions) break;
      const next = parseForm((await chat(ai, cfg.model, DESIGNER, inductionPrompt(shown, form, pair), 700)).text, form);
      if (!next) { ep.versions.at(-1).revision = "reply added no field"; break; }
      form = next;
      reads = await read(form, reading);
    }
    // Forge against the grounded fields, verified on real and rewritten worlds.
    const usable = usableForm(form, form.grounding);
    const gold = spec => goldFor(form.grounding, spec);
    const cases = probeSet(group, seed + 11, {gold});
    const examples = probeSet(group, seed + 13, {worlds: 2, perWorld: 4, gold}).filter(c => c.source === "probe").slice(0, 7).map(({fields, truth}) => ({fields, truth}));
    if (Object.keys(usable.fields).length && cases.length >= 20) {
      const result = await forge(async p => chat(ai, cfg.model, FORGER, p, 900), group, examples, cases, {rounds: cfg.rounds, form: usable});
      const held = probeSet(group, seed + 17, {gold});
      ep.skill = {admitted: !!result.program, program: result.program, rounds: result.log.length, cases: cases.length,
        heldOut: result.program ? verify(result.program, held).passed / held.length : null, log: result.log.map(l => ({round: l.round, passed: l.passed, total: l.total, error: l.error}))};
    } else ep.skill = {admitted: false, reason: "too few grounded fields or scorable cases", cases: cases.length};
    // How the model's reads compare with a perfect read of its own grounded fields.
    const final = ep.versions.at(-1).grounding;
    ep.summary = {fields: Object.keys(form.fields).length, grounded: Object.values(final).filter(g => g.status === "grounded").length,
      ungrounded: Object.entries(final).filter(([, g]) => g.status === "ungrounded").map(([k]) => k),
      answerLeaks: Object.entries(final).filter(([, g]) => g.status === "answer").map(([k]) => k),
      revisions: ep.versions.length - 1, sufficient: !pair,
      readAccuracy: reads.filter(r => r.fields && gold(r.spec)).map(r => compareFields(r.fields, gold(r.spec)).score)};
    episodes.push(ep);
    console.log(group, s, JSON.stringify(ep.summary), "skill:", ep.skill.admitted, ep.skill.heldOut ?? "", `(${ai.stats.calls} calls)`);
  }
}

const by = list => ({
  episodes: list.length,
  designed: rate(list.filter(e => e.versions.length).length, list.length),
  sufficient: rate(list.filter(e => e.summary?.sufficient).length, list.length),
  skill: rate(list.filter(e => e.skill?.admitted).length, list.length),
  heldOutPerfect: rate(list.filter(e => e.skill?.heldOut === 1).length, list.filter(e => e.skill?.admitted).length),
  fields: list.reduce((s, e) => s + (e.summary?.fields || 0), 0), grounded: list.reduce((s, e) => s + (e.summary?.grounded || 0), 0),
  revisions: list.reduce((s, e) => s + (e.summary?.revisions || 0), 0)
});
const summary = {all: by(episodes), ...Object.fromEntries(cfg.groups.split(",").map(g => [g, by(episodes.filter(e => e.group === g))]))};
console.log(JSON.stringify(summary, null, 1));
console.log("wrote", save("induction-" + cfg.model, {experiment: "induction", config: cfg, calls: ai.stats, summary, episodes}));
