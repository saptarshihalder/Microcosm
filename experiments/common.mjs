// Shared helpers for the offline experiments.
import {writeFileSync, mkdirSync, existsSync, readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {localAI} from "./local_ai.mjs";
export {RULE_FIELDS, literals, ruleLiterals, READER, FORGER, DESIGNER} from "../brain.js";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function args(defaults) {
  const out = {...defaults};
  for (const a of process.argv.slice(2)) {
    const m = a.match(/^--([\w-]+)=(.*)$/);
    if (m) out[m[1]] = typeof defaults[m[1]] === "number" ? Number(m[2]) : m[2];
  }
  return out;
}

// Short names for hosted models, so that file names carry no slashes. Transcripts keep the full name.
export const HOSTED = {
  "llama-3.3-70b": "@cf/meta/llama-3.3-70b-instruct-fp8-fast",   // the deployed model, on Workers AI
  "llama-3.1-8b": "@cf/meta/llama-3.1-8b-instruct-fp8",           // its fallback
  "qwen3.5-27b": "gmi:Qwen/Qwen3.5-27B",                          // open models on GMI Cloud
  "qwen3-235b": "gmi:Qwen/Qwen3-235B-A22B-Instruct-2507-FP8",
  "qwen3.5-397b": "gmi:Qwen/Qwen3.5-397B-A17B",
  "deepseek-v3.2": "gmi:deepseek-ai/DeepSeek-V3.2",
  "gemma-4-31b": "or:google/gemma-4-31b-it:free",                 // free models on OpenRouter
  "nemotron-3-ultra": "or:nvidia/nemotron-3-ultra-550b-a55b:free"
};

export function client(name) {
  return localAI({transcript: join(ROOT, "experiments", "transcripts", name + ".jsonl"), alias: HOSTED});
}

export async function chat(ai, model, system, user, max_tokens) {
  const out = await ai.run(model, {messages: [{role: "system", content: system}, {role: "user", content: user}], max_tokens, temperature: 0});
  return {text: out.response, model, truncated: out.finish_reason === "length"};
}

// Wilson score interval for a binomial proportion (95%).
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

export const rate = (k, n) => ({k, n, rate: n ? k / n : null, ci95: wilson(k, n)});

// Exact two-sided McNemar test on discordant pairs.
export function mcnemar(b, c) {
  const n = b + c;
  if (!n) return 1;
  let tail = 0, coef = 1;
  const lo = Math.min(b, c);
  for (let i = 0; i <= n; i++) { if (i <= lo) tail += coef; coef = coef * (n - i) / (i + 1); }
  return Math.min(1, 2 * tail / 2 ** n);
}

// An OFFLINE replay keeps the call statistics of the run that made the calls, so that it reproduces the
// committed file exactly unless the scoring changed.
export function save(name, body) {
  const file = join(ROOT, "results", name + ".json");
  if (process.env.OFFLINE && existsSync(file)) body = {...body, calls: JSON.parse(readFileSync(file, "utf8")).calls ?? body.calls};
  mkdirSync(dirname(file), {recursive: true});
  writeFileSync(file, JSON.stringify(body, null, 1) + "\n");
  return file;
}
