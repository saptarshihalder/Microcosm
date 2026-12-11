// Experiment 5. The whole system, unchanged, run by a local open model.
//
// worker.js runs exactly as it does on Cloudflare: the same daily cycle, the same Discovery engine, the
// same database schema (SQLite in a file instead of D1). Only the model and the token budget for free-form
// answers differ (CPU inference). The run resumes from its database file, so it can be stopped and continued.
//
//   node experiments/endtoend.mjs --model=qwen2.5-3b --days=45 --schema=induced --noise=0.3
import {existsSync} from "node:fs";
import {join} from "node:path";
import {fixture} from "../test_db.mjs";
import {cycle, feed} from "../worker.js";
import {args, client, save, ROOT} from "./common.mjs";

const cfg = args({model: "qwen2.5-3b", days: 45, schema: "induced", noise: "0.3", verify: "counterfactual", budget: 400, db: ""});
const tag = `endtoend-${cfg.model}-${cfg.schema}`;
const file = cfg.db || join(ROOT, "experiments", "transcripts", tag + ".sqlite");
const ai = client(tag);
const env = fixture((model, opts) => ai.run(cfg.model, opts), file);
Object.assign(env, {MODEL: cfg.model, SEED: "2026", SCHEMA: cfg.schema, NOISE: String(cfg.noise), VERIFY: cfg.verify, BUDGET: String(cfg.budget)});
console.log(existsSync(file) ? "resuming" : "starting", file);

const started = Date.now();
for (;;) {
  const day = env.db.prepare("SELECT COALESCE(MAX(day),0) d FROM world").get().d;
  if (day >= cfg.days) break;
  const out = await cycle(env, "day-" + (day + 1));
  const f = await feed(env, 1);
  const s = f.brain.skills.filter(x => x.status === "active").map(x => x.grp + " v" + x.version).join(" ");
  const forms = f.brain.forms.map(x => x.grp + " v" + x.version).join(" ");
  console.log(`day ${out.day} · tasks ${out.tasks} · solved ${f.stats.correct ?? "?"} · skills [${s}] · forms [${forms}] · lab ${f.lab.summary.registered}/${f.lab.summary.confirmed} · ${ai.stats.calls} calls · ${Math.round((Date.now() - started) / 60000)} min`);
}
const f = await feed(env, 200);
const {items, ...rest} = f;
console.log("wrote", save(tag, {experiment: "endtoend", config: cfg, calls: ai.stats, feed: rest, items: items.map(i => ({day: i.day, kind: i.kind, lang: i.lang, reward: i.reward, route: i.route, mistake: i.mistake}))}));
