// A stand-in for the Workers AI binding. Local models are served by experiments/llm_server.py; a model
// whose name starts with "@cf/" is sent to the Workers AI REST API, which serves the deployed model, and
// one that starts with "gmi:" or "or:" to the OpenAI-compatible API of GMI Cloud or OpenRouter.
// Every call is stored in a transcript (JSONL, optionally gzipped). A call whose model, messages, token
// limit and temperature match a stored one is answered from the transcript, so every number in
// results/ can be recomputed from the committed transcripts without running a model.
import {createHash} from "node:crypto";
import {appendFileSync, existsSync, readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";

export function localAI({url = process.env.LLM_URL || "http://127.0.0.1:8099", transcript, alias = {}, offline = !!process.env.OFFLINE} = {}) {
  const memo = new Map();
  for (const file of [transcript + ".gz", transcript]) {
    if (!transcript || !existsSync(file)) continue;
    const raw = file.endsWith(".gz") ? gunzipSync(readFileSync(file)).toString("utf8") : readFileSync(file, "utf8");
    for (const line of raw.split("\n")) if (line.trim()) { const r = JSON.parse(line); memo.set(r.key, r); }
  }
  const stats = {calls: 0, cached: 0, ms: 0};
  async function run(model, {messages, max_tokens = 512, temperature = 0} = {}) {
    model = alias[model] || model;
    const key = createHash("sha256").update(JSON.stringify([model, messages, max_tokens, temperature])).digest("hex").slice(0, 40);
    stats.calls++;
    let r = memo.get(key);
    if (r) stats.cached++;
    else {
      if (offline) throw Error("OFFLINE: no stored reply for this call");
      let out, err;
      for (let attempt = 0; attempt < 4 && !out; attempt++) {
        try {
          if (model.startsWith("@cf/")) out = await hosted(model, {messages, max_tokens, temperature});
          else if (model.startsWith("gmi:")) out = await openai(GMI, model.slice(4), {messages, max_tokens, temperature});
          else if (model.startsWith("or:")) out = await openai(OPENROUTER, model.slice(3), {messages, max_tokens, temperature});
          else {
            const res = await fetch(url, {method: "POST", headers: {"content-type": "application/json"},
              body: JSON.stringify({model, messages, max_tokens, temperature})});
            const body = await res.json();
            if (!res.ok) throw Object.assign(Error(body.error || "HTTP " + res.status), {status: res.status});
            out = body;
          }
        } catch (e) {
          err = e;
          // A refusal (a bad request, no credit, no access) will not change on retry; overload and network faults may.
          if (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) break;
          await new Promise(f => setTimeout(f, 2000 * (attempt + 1)));
        }
      }
      if (!out) throw err;
      r = {key, model, max_tokens, temperature, messages, response: out.response, reasoning: out.reasoning, usage: out.usage, finish_reason: out.finish_reason, ms: out.ms};
      memo.set(key, r);
      if (transcript) appendFileSync(transcript, JSON.stringify(r) + "\n");
      stats.ms += out.ms || 0;
    }
    return {response: r.response, usage: r.usage, finish_reason: r.finish_reason};
  }
  return {run, stats};
}

// Workers AI over REST. CF_API_TOKEN is a token with Workers AI permission; leave it unset where a proxy
// adds the token itself. CF_ACCOUNT_ID names the account; unset, it is the one account the token sees.
// Behind an HTTPS proxy, Node's fetch needs NODE_USE_ENV_PROXY=1.
const CF = "https://api.cloudflare.com/client/v4";
let account = process.env.CF_ACCOUNT_ID;

async function cloudflare(path, body) {
  const headers = {"content-type": "application/json"};
  if (process.env.CF_API_TOKEN) headers.authorization = "Bearer " + process.env.CF_API_TOKEN;
  const res = await fetch(CF + path, body ? {method: "POST", headers, body: JSON.stringify(body)} : {headers});
  const out = await res.json().catch(() => ({}));
  if (!res.ok || out.success === false) {
    throw Object.assign(Error(`Workers AI ${res.status}: ${(out.errors || []).map(e => e.message).join("; ") || res.statusText}`), {status: res.status});
  }
  return out.result;
}

async function hosted(model, {messages, max_tokens, temperature}) {
  if (!account) {
    const list = await cloudflare("/accounts");
    if (list?.length !== 1) throw Error(`Set CF_ACCOUNT_ID: the token sees ${list?.length || 0} accounts`);
    account = list[0].id;
  }
  const started = Date.now();
  const out = await cloudflare(`/accounts/${account}/ai/run/${model}`, {messages, max_tokens, temperature});
  const choice = out?.choices?.[0];
  let text = out?.response ?? choice?.message?.content;
  if (text && typeof text === "object") text = JSON.stringify(text);
  const used = out?.usage?.completion_tokens;
  // worker.js's rule: Workers AI often gives no finish reason, so a reply that used the whole budget counts as cut off.
  const cut = choice?.finish_reason === "length" || out?.finish_reason === "length" || (Number.isFinite(used) && used >= max_tokens - 1);
  return {response: text ?? "", usage: out?.usage, finish_reason: cut ? "length" : "stop", ms: Date.now() - started};
}

// OpenAI-compatible APIs. The key is read from the variable named in the provider (where a proxy adds it,
// leave the variable unset).
const GMI = {base: "https://api.gmi-serving.com/v1", key: "GMI_API_KEY"};
const OPENROUTER = {base: "https://openrouter.ai/api/v1", key: "OPENROUTER_API_KEY"};

async function openai({base, key}, model, {messages, max_tokens, temperature}) {
  const headers = {"content-type": "application/json"};
  if (process.env[key]) headers.authorization = "Bearer " + process.env[key];
  const started = Date.now();
  const res = await fetch(base + "/chat/completions", {method: "POST", headers, body: JSON.stringify({model, messages, max_tokens, temperature})});
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.choices?.length) {
    throw Object.assign(Error(`${base} ${res.status}: ${out.error?.message || JSON.stringify(out).slice(0, 300)}`), {status: res.status});
  }
  const choice = out.choices[0];
  // Reasoning models return their thinking beside the answer; it is kept so an empty or cut-off answer can be explained.
  return {response: choice.message?.content ?? "", reasoning: choice.message?.reasoning || undefined, usage: out.usage, finish_reason: choice.finish_reason, ms: Date.now() - started};
}
