// Experiment 5. The whole system, unchanged, run by a local open model.
//
// worker.js runs exactly as it does on Cloudflare: the same daily cycle, the same Discovery engine, the
// same database schema (SQLite in a file instead of D1) and the settings in wrangler.toml [vars]. Only the
// model and the token budget for free-form answers differ (CPU inference). --schema, --noise, --verify and
// --rounds override the deployed settings. The run resumes from its database file, so it can be stopped
// and continued.
//
//   node experiments/endtoend.mjs --model=qwen2.5-3b --days=45
import {existsSync, readFileSync} from "node:fs";
import {join} from "node:path";
import {fixture} from "../test_db.mjs";
import {cycle, feed} from "../worker.js";
import {args, client, save, ROOT} from "./common.mjs";

const vars = Object.fromEntries([...readFileSync(join(ROOT, "wrangler.toml"), "utf8").split(/^\[vars\]\s*$/m)[1].split(/^\[/m)[0]
  .matchAll(/^(\w+)\s*=\s*"([^"]*)"/gm)].map(m => [m[1], m[2]]));
const cfg = args({model: "qwen2.5-3b", days: 45, schema: vars.SCHEMA || "oracle", noise: vars.NOISE || "0", verify: vars.VERIFY || "counterfactual",
  rounds: Number(vars.FORGE_ROUNDS ?? 3), budget: 400, db: ""});
const tag = `endtoend-${cfg.model}-${cfg.schema}`;
const file = cfg.db || join(ROOT, "experiments", "transcripts", tag + ".sqlite");
const fresh = !existsSync(file);
const ai = client(tag);
const env = fixture((model, opts) => ai.run(cfg.model, opts), file);
Object.assign(env, {...vars, ARCHIVE: process.env.OFFLINE && cfg.model==="qwen2.5-3b" && cfg.schema==="induced" ? "1" : "0", MODEL: cfg.model, SCHEMA: cfg.schema, NOISE: String(cfg.noise), VERIFY: cfg.verify, FORGE_ROUNDS: String(cfg.rounds), BUDGET: String(cfg.budget)});
console.log(fresh ? "starting" : "resuming", file);

const started = Date.now();
for (;;) {
  // A new database has no tables until the first day runs.
  const begun = env.db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='world'").get();
  const day = begun ? env.db.prepare("SELECT COALESCE(MAX(day),0) d FROM world").get().d : 0;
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
