// Experiment 4. How well does a real model read Indian documents, and which kinds of mess hurt it?
//
//   languages   the same electricity bills, printed in each of the ten languages, read clean;
//   operations  the same bills read clean and with exactly one realism operation (noise.js), so any
//               difference is caused by that operation (paired design, exact sign test per operation).
//
//   node experiments/reading.mjs --model=qwen2.5-3b --specs=2
import {createWorld, stepDay, makeTask, renderCase, DATA} from "../kernel.js";
import {readerPrompt, parseFields, compareFields, goldFields} from "../brain.js";
import {perturb, OPS} from "../noise.js";
import {signTest} from "../lab.js";
import {args, client, chat, READER, save} from "./common.mjs";

const cfg = args({model: "qwen2.5-3b", specs: 2, langs: "hi,ta", group: "bill"});
const ai = client("reading-" + cfg.model);

const w = createWorld(808);
for (let d = 0; d < 45; d++) stepDay(w);
const specs = [];
for (let s = 1; s <= 60 && specs.length < cfg.specs; s++) {
  const t = makeTask(w, cfg.group, s);
  if (t && !specs.some(x => x.record === t.record)) specs.push({...t, native: false});
}

async function read(doc) {
  const r = await chat(ai, cfg.model, READER, readerPrompt(cfg.group, doc, null), 600);
  const fields = parseFields(r.text, cfg.group), gold = goldFields(doc);
  return fields ? compareFields(fields, gold) : {score: 0, wrong: Object.keys(gold), unparsed: true};
}

const languages = {};
for (const lang of DATA.langs) {
  const xs = [];
  for (const spec of specs) xs.push(await read(renderCase(spec, lang)));
  languages[lang] = {reads: xs.length, accuracy: xs.reduce((s, x) => s + x.score, 0) / xs.length, wrong: xs.flatMap(x => x.wrong)};
  console.log("lang", lang, languages[lang].accuracy.toFixed(2), languages[lang].wrong.join(","), `(${ai.stats.calls} calls)`);
}

const operations = {};
for (const op of OPS) operations[op] = {pairs: 0, worse: 0, better: 0, delta: 0, wrong: []};
for (const lang of cfg.langs.split(",")) for (const [i, spec] of specs.entries()) {
  const clean = renderCase(spec, lang), base = await read(clean);
  for (const op of OPS) {
    const doc = perturb(clean, {seed: 7000 + 31 * i + lang.charCodeAt(0), ops: [op]});
    if (!doc.noise.ops.length) continue;
    const x = await read(doc), o = operations[op];
    o.pairs++;
    o.delta += x.score - base.score;
    if (x.wrong.length > base.wrong.length) o.worse++;
    if (x.wrong.length < base.wrong.length) o.better++;
    o.wrong.push(...x.wrong.filter(f => !base.wrong.includes(f)));
  }
  console.log("ops", lang, i, `(${ai.stats.calls} calls)`);
}
for (const o of Object.values(operations)) { o.delta = o.pairs ? o.delta / o.pairs : null; o.p = signTest(o.worse, o.better); }
const overall = Object.values(languages).reduce((s, l) => s + l.accuracy, 0) / DATA.langs.length;
console.log(JSON.stringify({overall, operations: Object.fromEntries(Object.entries(operations).map(([k, v]) => [k, {pairs: v.pairs, worse: v.worse, better: v.better, delta: v.delta?.toFixed(3), p: v.p.toFixed(3)}]))}, null, 1));
console.log("wrote", save("reading-" + cfg.model, {experiment: "reading", config: cfg, calls: ai.stats, overall, languages, operations}));
