# Offline experiments

The live observatory runs one model on Cloudflare. These scripts put **real open models** through the same code, on a laptop, so the claims in [RESULTS.md](../RESULTS.md) rest on model behaviour rather than on the scripted reader the unit tests use. Every number in `results/` can be recomputed from the transcripts in `transcripts/` without running a model.

The historical Qwen2.5-3B replay uses the original economy and pairing order. Fresh runs use revised settlement and household rules. Compare metrics within the same protocol.

Run `node experiments/learning.mjs 730 16 990013` to reproduce [the household trial](../results/household-learning.json). The arguments are simulated days, number of seeds and first seed. Each seed forks one three-town region after day 45. The primary comparison scores forecasts on identical shifts. The fork measures what happens when households act on frozen forecasts. No model credentials are needed.

For a trading tournament, run `node experiments/towns.mjs 365 4 2026`. Parameters are days, towns and initial seed. It uses no model credentials.

| Script | Question |
| --- | --- |
| `forge_ablation.mjs` | Does counterfactual verification stop a real model's proposals from memorising the tariff or misreading a rule? Two verifiers judge the same proposals. Admitted programs are scored on held-out current and rewritten-tariff worlds and on a stress set that reaches every branch of the printed rules, and judged after the fact by the covering verifier the live Forge uses and by worlds that print the town's clauses. |
| `induction.mjs` | Can a model go from raw documents to a verified skill with no hand-written intake form? It designs the form, the Reader fills it, grounding and minimal pairs check it, then the Forge writes the program. |
| `transfer.mjs` | Continual learning. Does the existing library help with a document type the desk has never seen (the water bill), and does revising the old skill beat starting over after a structural rule change (a clerkage clause)? |
| `reading.mjs` | How well does the model read each of the ten languages, and which kinds of document mess hurt it? Paired: the same bill read clean and with exactly one operation from `noise.js`. |
| `endtoend.mjs` | The whole system, unchanged: `worker.js`'s daily cycle, the Discovery engine and the SQLite version of the D1 schema, with the settings in `wrangler.toml`, run by a local model. |

`pilot/` holds the first Forge run under the original prompt. It is the evidence behind prompt v2, read-only inputs and the mechanical repair (see RESULTS.md, section 1); `node experiments/pilot/count.mjs` recounts its table.

## Setup

The local runs in `results/` used CPU inference: four threads, greedy decoding (temperature 0), `llama-cpp-python` 0.3.2, and GGUF files at Q4_K_M:

- Qwen2.5-3B-Instruct, served as `qwen2.5-3b`
- Qwen2.5-Coder-1.5B-Instruct, served as `qwen2.5-coder-1.5b`
- Qwen2.5-7B-Instruct and Qwen2.5-14B-Instruct, served as `qwen2.5-7b` and `qwen2.5-14b` (the Forge ablation only)

```sh
python -m venv .venv && . .venv/bin/activate
pip install llama-cpp-python==0.3.2
python experiments/llm_server.py --models qwen2.5-3b=/path/qwen2.5-3b-instruct-q4_k_m.gguf,qwen2.5-coder-1.5b=/path/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf
```

The 7B and 14B models come from the official Q4_K_M files on Hugging Face, which are split in parts: pass the first part, and llama.cpp finds the rest.

The server answers on `http://127.0.0.1:8099` in the shape of the Workers AI binding (`LLM_URL` overrides the address). Each script takes `--name=value` options; the defaults are at the top of each file.

```sh
node experiments/forge_ablation.mjs --model=qwen2.5-3b --episodes=8
node experiments/induction.mjs --model=qwen2.5-3b --seeds=1
node experiments/transfer.mjs --model=qwen2.5-3b --episodes=6
node experiments/reading.mjs --model=qwen2.5-3b --specs=2
node experiments/endtoend.mjs --model=qwen2.5-3b --days=20
./experiments/run_queue.sh "experiments/reading.mjs --model=qwen2.5-3b" "experiments/transfer.mjs --model=qwen2.5-3b"
```

A 3B model on four CPU threads took a median of 23 seconds a call, and 90% of calls finished within a minute, so the full set takes several hours. In the Forge ablation the 7B model took a median of 57 seconds a call and the 14B 94 seconds.

### Hosted models

A short name listed in `HOSTED` in `common.mjs` is sent to a hosted API instead, under the model's full name:

- `@cf/...` names go to the Workers AI REST API: `--model=llama-3.3-70b` runs the deployed model through the same experiment. Set `CF_API_TOKEN` to a Cloudflare API token with Workers AI permission, and `CF_ACCOUNT_ID` if the token can see more than one account.
- `gmi:...` names go to GMI Cloud's OpenAI-compatible API (`https://api.gmi-serving.com/v1`), which serves large open models such as Qwen3.5 and DeepSeek V3.2. Set `GMI_API_KEY` to a key with the Inference scope; the account needs credit.
- `or:...` names go to OpenRouter (`https://openrouter.ai/api/v1`), whose `:free` models (Gemma 4 31B, Nemotron 3 Ultra) cost nothing but are limited per day: 50 requests on an account that has not bought credit. Set `OPENROUTER_API_KEY`.

Behind an HTTPS proxy, Node's fetch also needs `NODE_USE_ENV_PROXY=1`. A request the provider refuses (a 4xx other than 408 or 429, such as no credit) is not retried.

Reasoning models think before they answer, and the thinking counts against the token limit. Nemotron 3 Ultra used all of the default 900 tokens on its first bill program, and all of 8,000 on both of its first refund calls, returning no program each time. Give such models `--budget=32000`. Their thinking is stored beside the reply (`reasoning` in the transcript), so an empty answer can be explained.

```sh
CF_API_TOKEN=... node experiments/forge_ablation.mjs --model=llama-3.3-70b --episodes=8
GMI_API_KEY=... node experiments/forge_ablation.mjs --model=deepseek-v3.2 --episodes=8
OPENROUTER_API_KEY=... node experiments/forge_ablation.mjs --model=nemotron-3-ultra --episodes=4 --budget=32000
```

One result comes from a hosted model: `results/forge-nemotron-3-ultra.json`, through OpenRouter's free tier, 24 calls and 45 minutes at a 32,000-token budget (a refund proposal took 4,000 to 17,000 tokens). Its transcript also keeps the seven earlier calls at 900 and 8,000 tokens, and it replays offline like the others. All three paths are checked against stubbed replies (the last test in `test_world.mjs`); the Workers AI and GMI paths have not been run against a live model (GMI needs paid credit).

## Recomputing without a model

`local_ai.mjs` stores every call (model, messages, token limit, temperature, reply, usage, latency) in `transcripts/<experiment>-<model>.jsonl`, plain or gzipped. A run appends to the plain file, which git ignores; commit it as `gzip -9 -n` output. A call that matches a stored one is answered from the transcript. To prove that a result needs no model, rerun its command with `OFFLINE=1`: any call missing from the transcript then fails instead of reaching the server. The replay writes the result file again from the same replies and keeps the original run's call statistics (calls, model time), so a committed result comes back unchanged. For example, this reproduces `results/forge-qwen2.5-3b.json` exactly, all 92 calls answered from the transcript:

```sh
OFFLINE=1 node experiments/forge_ablation.mjs --model=qwen2.5-3b --episodes=8
```

The end-to-end run also keeps its town in `transcripts/endtoend-<model>-<schema>.sqlite`, so it can be stopped and resumed; `--db=<path>` picks another file. The database is not committed.

## Reading the results

`node experiments/report.mjs` prints the headline numbers of every result file as Markdown tables. Each `results/<experiment>-<model>.json` holds the configuration, call counts, a summary and every episode. `transfer-qwen2.5-3b-first-run.json` is a superseded run, kept so its correction can be checked (RESULTS.md, section 4). Proportions carry 95% Wilson intervals. Paired comparisons (the two verifiers in the ablation, the two arms in transfer, clean against messy reads) use exact McNemar or sign tests on discordant pairs, so the concordant cases, which carry no information about the difference, do not dilute the test.
