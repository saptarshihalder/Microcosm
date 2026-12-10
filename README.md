# Microcosm

Microcosm is a persistent artificial town with 24 residents. One simulated day passes each real hour. Residents earn wages, buy food, share with neighbours, pay bills and book trains. A language model handles service requests written from their actual records. Its decisions affect the residents who asked.

[Explore the town](https://microcosm-live.saptarshihalder69.workers.dev/) · [Open the analysis dashboard](https://microcosm-live.saptarshihalder69.workers.dev/#analysis)

## Life in the town

Four growers sell their harvest to the market. Weather and missed shifts affect supply. Other residents earn daily wages when they can work. Households with little food buy what they can afford. If a neighbour has a spare portion and enough trust, they can share it. Missed meals affect health, which can keep a resident home. The ledger records every transfer between households and institutions.

The model receives up to two documents per day. A decision can concern a bank balance, electricity bill, railway refund or a missing ticket. A correct answer raises trust by three points. An incorrect answer sends the resident for review, costs up to ₹40 and consumes a future shift. A service outage has no household penalty. These amounts, behavioural rules and starting conditions are simulation parameters.

A second town starts from the same persisted state when daily comparisons begin. It follows the same weather and economic rules and gives a verified answer to the same residents whenever the model completes a decision. The two paths can diverge through lost work, prices, sharing and household purchases. Older decisions remain in the archive.

| Dashboard | What you can inspect |
| --- | --- |
| Town | Clickable map, latest verdict, resident or institution, case replay and optional 3D |
| Residents | All 24 households, work, food, health, trust, neighbours, service history and passbooks |
| Ledger | Money supply, institution reserves, transfer entries, departures, stock and daily integrity checks |
| Decisions | Original document, answer, rule calculation, translation, stored response, context and resulting cost |
| Analysis | Household outcomes against the reference town, accuracy and uncertainty, missing-record errors, matched context comparisons and offline reward experiments |

The Worker renders Bengali, Hindi, Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada and Malayalam from structured records. Changing a document's language preserves its owner, amounts and identifiers. The same facts appear in every rendering. Script checks and numeric equivalence cover part of translation quality. Native-speaker review across all ten languages is still open.

## What the live experiment measures

The configured model runs at temperature zero with a 500-token cap. When context is available, the first case of a day also receives a plain attempt on the same document. If examples and visitor tips are both available, the Worker measures each separately. The dashboard counts improvements and regressions for completed pairs. Accuracy excludes unavailable responses and includes malformed replies as errors. Archive windows include older model and prompt versions when labelled.

A visitor may suggest a rule for a graded mistake. Moderation must succeed. The tip must correct the original answer and pass all three fresh paired checks from independent worlds, including another improvement. Railway checks include a missing record. A maximum of two attempts per visitor per hour and six town-wide per UTC day can reserve inference. The newest three verified tips for a subject can enter its prompt. Examples and tips update context. Model weights stay fixed during the live experiment.

An ordinary correct decision earns one point, or two from the third consecutive correct answer. A wrong answer costs one point. Inventing a record costs two. Points have no effect on the inference budget. Consequences and the reference population begin on the migration day, with the first full report one day later.

## Run it locally

Use Python 3.12, NumPy, pytest and Node 22.13 or later. The SQLite integration test exercises actual transactions.

```sh
python -m pip install numpy pytest
npm ci
npm run build
python -m pytest -q
python microcosm.py town --seed 2026 --days 90
python microcosm.py tasks --seed 2026 --days 90 --n 4 --lang bn
npx wrangler@4 dev --test-scheduled
```

Wrangler reads the D1 and Workers AI bindings from `wrangler.toml`. Live inference uses an authenticated Cloudflare account. The scheduled handler runs at minute 17 UTC. Ordinary visitors can view the town without triggering a paid model call. The optional `RUN_TOKEN` authorizes a manual step through `POST /api/run`.

D1 stores the world, parallel world, transcripts, verified suggestions, daily reports and a SHA-256 fingerprint of each new state. A day lease and a guarded transaction commit the world, records and audit together. Repeated deliveries of a completed schedule entry are idempotent. Fingerprints identify state and support replay checks. They are stored alongside the ledger. The web client fetches full case details on demand.

## Offline experiments

The Python world adds ration cards, produce sales, deposits, taxes, counterfactual refunds and bill forensics. Monetary rules use integer arithmetic. Ration grain enters pantries on its collection date. Produce procurement can draw on municipal receipts, and orders are reduced to a quantity the market can settle in full. New fixed deposits reserve the promised interest before the bank accepts the principal. The shared Python and JavaScript core has cross-language parity tests. The additional societal behaviour runs in the live JavaScript simulation.

```sh
python microcosm.py harvest --days 90 --tasks 400 --seed 2026 --out runs/town
python factory.py loop --library runs/town/library.jsonl --generations 3 --per-gen 4 --out runs/loop
python factory.py report --out runs/loop
python microcosm.py tunnel --seed 2026 --days 90 --tasks 240 --output runs/tunnel.json
python microcosm.py nest --depth 4 --seed 2026
python benchmark.py --output runs/refunds.json
```

The harvester creates a finite training pool and independent evaluation and calibration worlds, rejects translated duplicates across splits, and stores case and world IDs. Keep the complete environment source and reference fields outside model prompts. The Factory accepts an audited town library, a real synthesizer or a small scripted demo. Its supported scripted pairs are Bengali railways, Hindi banking, Tamil electricity and an English timetable control.

The reward comparison reports precision, recall, coverage, systematic errors and the signed difference between payment rates on correct and incorrect answers. Zero denotes no directional discrimination, +1 a perfect grader and −1 a perfectly reversed grader when both classes occur. The normalized information score can be high in either direction. The JSON contains case-cluster bootstrap intervals and expected results under random thinning to common coverage. The dashboard identifies the bundled report as a seeded simulation.

The default solvers and peer judges are synthetic controls. Run the tunnel with `--solvers MODEL_A,MODEL_B` to collect model replies. Optional `--judges MODEL_C,MODEL_D` grades the document and proposed answer independently. The standalone refund pack contains 80 renderings of eight fixed scenarios in ten languages, including the 47-, 48- and 49-hour boundary, concessions, the minimum deduction and a missing record. Run `benchmark.py --solver MODEL --output runs/refund-replies.json` to retain raw responses. Every third town day, the live Worker uses its second service slot for a plain benchmark attempt until the pack is complete. It records the raw response, grade and time for each model version. An unavailable request can retry twice after untouched cases have had a turn. Benchmarks have no household penalties. A published reference pack should be kept out of subsequent training.

In the nesting experiment a small set of labelled examples selects among candidate rules. Every depth is evaluated on the same underlying test cases. The previous-world and root-rule baselines, case counts and anchor counts are reported. The task-market experiment is a simulated study of proposer incentives.

## Training

`factory.py loop --train` trains a PEFT adapter using TRL GRPO. Install PyTorch, datasets, PEFT, safetensors, transformers and TRL for this path. Supply `--library` for a reproducible dataset. Without a specified data source the trainer prepares an audited town harvest. Use `--student` with a compatible vLLM endpoint for measured pre- and post-training accuracy. An OpenAI-compatible endpoint uses `MICROCOSM_BASE_URL` and `MICROCOSM_API_KEY`. Cloudflare uses a model specification beginning with `cf:` and the environment variables `CF_ACCOUNT_ID` and `CF_API_TOKEN`.

The loop samples the curriculum using estimated item discrimination and difficulty, selects replay items, and trains or resumes the routed adapter. It evaluates forward transfer on an incoming increment before training and records a base-model comparison. Missing measurements appear as null. The answer-distribution KL uses matched prompts. A language-factor fit requires enough items and solvers. Optional `--consolidate` evaluates a compressed TIES merge against the current adapters on calibration cases before accepting it. Simulation outputs, held-out model evaluations and actual training runs have different evidentiary value.

## License

MIT. The optional 3D view uses Three.js under its MIT license.

