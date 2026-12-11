// A stand-in for the Workers AI binding that calls experiments/llm_server.py.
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
          const res = await fetch(url, {method: "POST", headers: {"content-type": "application/json"},
            body: JSON.stringify({model, messages, max_tokens, temperature})});
          const body = await res.json();
          if (!res.ok) throw Error(body.error || "HTTP " + res.status);
          out = body;
        } catch (e) { err = e; await new Promise(f => setTimeout(f, 2000 * (attempt + 1))); }
      }
      if (!out) throw err;
      r = {key, model, max_tokens, temperature, messages, response: out.response, usage: out.usage, finish_reason: out.finish_reason, ms: out.ms};
      memo.set(key, r);
      if (transcript) appendFileSync(transcript, JSON.stringify(r) + "\n");
      stats.ms += out.ms || 0;
    }
    return {response: r.response, usage: r.usage, finish_reason: r.finish_reason};
  }
  return {run, stats};
}
