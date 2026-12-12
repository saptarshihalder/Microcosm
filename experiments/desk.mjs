import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { fixture } from "../test_db.mjs";
import { cycle } from "../worker.js";
import { probeSet } from "../brain.js";
import { renderCase } from "../kernel.js";
import { perturb, OPS, sampleOps } from "../noise.js";
import { issue, train } from "../desk.js";
import { localAI } from "./local_ai.mjs";

const groups = ["refund", "balance", "bill", "water"];
const skills = {};
for (const [i, g] of groups.entries()) {
  const earlier = train(g, 6971 + i * 151);
  assert(earlier);
  skills[g] = ["refund", "bill"].includes(g) ? train(g, 91303 + i * 151, true, earlier) : earlier;
  assert(skills[g]);
}
const desk = { skills };
const transcript = fileURLToPath(new URL("./transcripts/endtoend-qwen2.5-3b-induced.jsonl", import.meta.url));
const ai = localAI({ transcript, offline: true });
const env = {
  ...fixture((m, o) => ai.run(m, o)),
  MODEL: "qwen2.5-3b",
  ARCHIVE: "1",
  SCHEMA: "induced",
  NOISE: ".15",
  BUDGET: 400,
  FORGE_ROUNDS: "1",
};
for (let i = 1; i <= 20; i++) await cycle(env, "archive-" + i);
const rows = env.db.prepare("SELECT * FROM tasks ORDER BY id").all();
assert.equal(rows.length, 33);
assert.equal(ai.stats.calls, ai.stats.cached);
const archived = {};
const counts = () => ({ pairs: 0, before: 0, after: 0, fixed: 0, regressed: 0, holds: 0 });
function compare(label, before, after, held) {
  const a = (archived[label] ??= counts());
  a.pairs++;
  a.before += before;
  a.after += after;
  a.fixed += Number(after > before);
  a.regressed += Number(after < before);
  a.holds += Number(held);
}
for (const row of rows) {
  assert.notEqual(row.reward, null);
  const { kind, document, question, lang } = row;
  const out = issue(desk, { kind, document, question, lang }, { reward: row.reward, parsed: row.parsed });
  const correct = Number(String(out.parsed) === row.truth);
  compare(kind, row.reward, correct, out.source === "review");
  compare("all", row.reward, correct, out.source === "review");
  const alt = JSON.parse(row.taught).comparisons?.plain;
  if (alt?.reward != null && alt.model === row.model)
    compare("plainSubset", alt.reward, correct, out.source === "review");
}
const heldout = {};
for (const [i, g] of groups.entries()) {
  const cases = probeSet(g, 981007 + i * 739, {
    worlds: 16,
    perWorld: 20,
    structure: ["clerkage", "rebate"],
    cover: true,
  });
  for (const [n, c] of cases.entries()) {
    const seed = 55913 + n * 7 + i;
    const { document, question, lang, kind } = perturb(renderCase(c.spec, c.spec.lang), {
      seed,
      ops: n % 2 ? OPS : sampleOps(seed, 0.15),
    });
    const out = issue(desk, { document, question, lang, kind }, { reward: 0, parsed: 123 });
    const a = (heldout[kind] ??= { cases: 0, correct: 0, holds: 0 });
    a.cases++;
    a.correct += Number(out.parsed === c.truth);
    a.holds += Number(out.source === "review");
  }
}
console.log(JSON.stringify({ model: env.MODEL, days: 20, cachedCalls: ai.stats.cached, archived, heldout }, null, 2));
