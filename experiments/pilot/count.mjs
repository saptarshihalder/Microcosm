// Recounts the pilot table in RESULTS.md, section 1, from the stored transcript of the first real Forge run
// (Qwen2.5-Coder-1.5B under the original prompt), using the engine's own extractor and parser.
//
//   node experiments/pilot/count.mjs
import {existsSync, readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {extractProgram, compile, shadowed, SCHEMAS} from "../../brain.js";

const file = new URL("forge-qwen2.5-coder-1.5b-prompt-v1.jsonl", import.meta.url);
const gz = new URL(file.href + ".gz");
const raw = existsSync(gz) ? gunzipSync(readFileSync(gz)).toString("utf8") : readFileSync(file, "utf8");
const calls = raw.trim().split("\n").map(line => JSON.parse(line));
const groupOf = prompt => Object.keys(SCHEMAS).find(g => prompt.includes(SCHEMAS[g].title)) || "?";

const count = {proposals: calls.length, byTask: {}, noProgram: 0, parses: 0, printOrReturn: 0, rebindsAnInput: 0, braces: 0, ifOrElse: 0};
for (const call of calls) {
  const group = groupOf(call.messages.at(-1).content), inputs = Object.keys(SCHEMAS[group]?.fields || {});
  count.byTask[group] = (count.byTask[group] || 0) + 1;
  const program = extractProgram(call.response || "");
  if (program == null) { count.noProgram++; continue; }
  if (/[{}]/.test(program)) count.braces++;
  if (/\b(print|return|console)\b/.test(program)) count.printOrReturn++;
  if (/\b(if|else)\b/.test(program)) count.ifOrElse++;
  let rebinds;
  try {
    const ast = compile(program);
    count.parses++;
    rebinds = shadowed(ast, [{fields: SCHEMAS[group]?.fields || {}}]).length > 0;
  } catch {
    // A program that does not parse can still rebind an input: a `let` that names one.
    rebinds = [...program.matchAll(/\blet\s+([a-z_][a-z0-9_]*)\s*=/g)].some(m => inputs.includes(m[1]));
  }
  if (rebinds) count.rebindsAnInput++;
}
console.log(count);
