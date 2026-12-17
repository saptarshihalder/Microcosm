# Microcosm

**A live laboratory for continual learning.** Every real hour a simulated Indian town lives one day. Its 24 households earn wages, pay electricity bills, book and cancel trains and buy food. Their paperwork arrives in ten scripts. The desk records the AI answer, checks the document and settles the case. An incorrect settlement can cost a resident a day’s wage and a trip to the town hall.

The model never changes its weights. It learns on the job by building a **library of verified programs**. Alongside it, a **Discovery engine** studies the model's behaviour and pre-registers what it finds.

[Open the observatory](https://microcosm-live.saptarshihalder69.workers.dev/) · [Discoveries](https://microcosm-live.saptarshihalder69.workers.dev/#lab) · [How it learns](https://microcosm-live.saptarshihalder69.workers.dev/#brain) · [Research notes](RESEARCH.md)

## The idea in one picture

```
document (10 scripts) ──► Reader (LLM) ──fields──► Skill library ──answer──► settlement checks
                              ▲                        ▲                          │
                     reading memory              admits only if                   │ today's cases + replay
                   (misread documents)        every check passes                  ▼
                                                 Forge (LLM) ◄──first failure── Verifier
                                                      └────────proposal──────────► real worlds + counterfactual worlds
                                                                                   + replay + every earlier probe set

Discovery engine: mines every decision → pre-registers hypotheses → controlled experiments → decides once on fresh data
```

1. **Read, don't reason.** The LLM copies printed values into a typed form. A program does the arithmetic exactly.
2. **Counterexample-guided Forge.** The LLM proposes a program in a small sandboxed language. A verifier runs it, and the next attempt on the same form receives its failed program and counterexample or parser error, even on a later day.
3. **Counterfactual verification.** The verifier changes tariffs and tests thresholds, minimum charges and rounding. Failure can signal a logic error or an assumption about a particular tariff.
4. **Regression checks.** The desk stores the inputs and answers tested at admission. Successors must pass them alongside fresh checks. This protects recorded examples, with no guarantee on unseen documents.
5. **Error attribution.** Each wrong skill-route answer is rerun on the document's true values. That splits errors into *reading* (perception) and *reasoning* (the program). Misread documents become exemplars for the Reader.
6. **Non-stationarity, in numbers and in structure.** Tariffs change every 45 days in both towns. Skills read the rules from each document, so they survive. Memorised habits do not. Some changes alter structure: on day 60 a document type the desk has never seen, the water bill, starts arriving; refunds deduct a clerkage charge per passenger from day 90, which is withdrawn on day 135 and returns on day 225; and bills gain an early-payment rebate on day 180.
7. **Self-designed forms.** In epoch 5 nobody writes the intake forms. The model reads a few solved documents and designs its own. A field counts only once what the Reader copies for it is grounded in the document. A counterfactual minimal pair, two documents the form cannot tell apart that need different answers, proves a field is missing and is shown to the model so it can add one.
8. **Messy documents.** Each document can carry scanner confusions (O for 0), distractor numbers, mixed numeral scripts, reordered fields and other mess that preserves the information (`noise.js`). The lab tests which kinds of mess hurt the Reader.
9. **Discovery.** The lab screens seven families daily, registers hypotheses and tests them on later observations. Weak or insufficient evidence is inconclusive. The dashboard compares matched answers from the same model.

## Settlement checks and evidence

Production scores the AI route before settlement. For refunds the desk compares the full PNR on the page with the PNR in the question. A mismatch returns `NONE`. An unreadable or ambiguous identifier holds the case without a money transfer. An outage stays ungraded.

Separately, [local programs](desk.js) learn which combinations of predefined arithmetic operations fit synthetic examples. The page reader and candidate families are hand-written. Programs must pass fresh cases, tariff changes and noisy page reads. A revision also replays earlier verification seeds. They appear in **Mind → Checks before settlement**, separately from model-authored skills. Each live pair counts the same document before and after checking. Holds count as misses. The service also prioritises unfinished intake forms and can request a contrasting example when several printed fields appear identical.

[Offline replay](results/desk-replay.json) used all 91 cached calls from the 20-day Qwen 2.5 3B transcript. The original AI route scored 0/33. Local checks scored 33/33, including two missing tickets. Only 18 of those cases also had a plain-model comparison. Another 1,641 generated documents from disjoint seeds passed, including 256 mismatched ticket requests. The generator uses the same document templates as the reader. These results cannot establish a gain for the live 70B model or for unfamiliar layouts. Run `node experiments/desk.mjs` to reproduce.

## Life in town

Open [People](https://microcosm-live.saptarshihalder69.workers.dev/#people) and pick a home. Its three highest scoring plans appear alongside the outcome. A household can change jobs, rest, keep food in reserve, open a stall or offer meals. It can adopt a neighbour's plan or recombine earlier successes. It estimates the next three days before choosing and updates its pay forecasts after each shift. A household derives goals from its cash, energy, pantry, sales and neighbours’ needs. It keeps up to twelve experiences, reuses successful sequences and can interrupt them each morning. Its actions are constrained by the simulator.

A household may buy a training trip if expected pay exceeds the fare while preserving savings. Work earns daily pay and a deferred monthly component. UPI orders pay for actual stall purchases. Failed payments reverse before food changes hands. Voluntary gifts cover dinner first and then next-day reserves. Recipients cannot immediately resell or re-gift portions. A recent completed journey can supply a historical fare question without another purchase or settlement.

Family development runs on an accelerated clock. At 180 days a child opens an account, earns and saves independently, contributes to the shared pantry, votes and learns from work. After 420 days in charge a household head with an adult heir passes the home on. The household account and address persist. Adult descendants inherit varied preferences and estimates, then learn from their own choices.

### Eight simulated years across eight seeds

[Results](results/autonomy.json) cover 365 days per seed from 2026 to 2033 with three towns per region and no document AI. The home town is measured in each run. The baseline uses [the previous release](https://github.com/saptarshihalder/Microcosm/tree/ab181535c22555c06ddc942cf1ae9c38a2b3dceb). Run `node experiments/autonomy.mjs` in either checkout with this version of the experiment file.

| Home-town totals | Previous | Revised |
| --- | ---: | ---: |
| Plans allowing a gift | 60,209 | 49,755 |
| Portions transferred | 0 | 18,067 |
| For dinner that day | 0 | 332 |
| Missed meals | 0 | 0 |
| Gross train fares | ₹23,676,190 | ₹347,600 |
| UPI paid | ₹5,879,450 | ₹329,044 |
| Children reaching independence | 0 | 92 |

The other 17,735 gifts filled next-day reserves. A plan can allow several portions or go unused. Neither run recorded hunger, so the runs provide no evidence of hunger reduction.

The home town and two neighbours each have 24 household accounts, dependents and elected councils. After harvest, their markets bid for supplies and compete on price. Imports and exports move real inventory and simulated rupees. [Town](https://microcosm-live.saptarshihalder69.workers.dev/#town) shows bids, offers, shipments and cumulative balances. The reference region has separate trading partners. Only the home town sends paperwork to the language model. All household decisions and trading run locally.

Electricity bills keep their issue tariff. For numerical errors the bank posts only the difference from the correct amount, since the underlying transactions already exist or are hypothetical. An excess refund or reported balance credits the household. An excess bill debits it. Each transfer is limited to ₹10,000 and available funds. The ledger records any remainder separately. Invalid replies trigger review without a transfer. The reference town follows its own households under the same weather and published tariffs.

In an earlier version’s [16 paired simulations](results/household-learning.json) of 730 days each, households reduced mean absolute pay forecast error by 20.7% compared with forecasts frozen after day 45. [Analysis](https://microcosm-live.saptarshihalder69.workers.dev/#analysis) runs that comparison on live shifts. [Mind](https://microcosm-live.saptarshihalder69.workers.dev/#brain) measures the document AI separately on same-model pairs over time.

To reproduce the earlier [experiment](RESEARCH.md#household-learning), use the previous release with `node experiments/learning.mjs 730 16 990013`. Run `node experiments/towns.mjs 365 4 2026` for an offline four-town market using the same settlement code. On a fresh database, `REGION=1` enables neighbouring towns and `COMMUNITY=0` selects fixed roles. Existing regions keep their neighbours so a configuration change cannot erase outstanding balances.

## [Walk through the village](https://microcosm-live.saptarshihalder69.workers.dev/scene)

Open **3D view** in Town. Drag to pan, pinch or scroll to zoom, or tap a resident to follow them. Each cottage opens its household. Children play near home before they grow up and start making their own plans. A move changes the household’s plot. Tap a striped market stall for its owner, product, price and sales. On departure days, **Station → Watch departure** follows a scheduled train.

Use [AI Desk](https://microcosm-live.saptarshihalder69.workers.dev/scene#ai) beside Market to see the model and latest result. **Replay** follows a resident from home to the issuing office, then to the clerk for a decision and back home. Choose **Decisions → a case → Replay in 3D** to follow an older case. The replay isolates the visitor against the current town. Cases saved before plot tracking use the household’s current address.

The town records one day per hour. The 06:00–22:00 view reconstructs work, food purchases, meal deliveries, service visits and departures. Between commitments, adults can combine nearby errands, invite or decline visits, meet new neighbours or rest indoors. They weigh goals, past experience, travel time, fatigue and weather. Tap a resident or their home for the current activity. **Open household → Free time** shows recent preferences, contacts and the effect on energy.

The hourly worker plans the day for the live town and its comparison town. Completed outings update energy, learned preferences and relationships for future decisions. The live view plays the saved choices against the server clock. Viewing or rewinding has no effect on state. Older snapshots without saved outings use a local reconstruction. Routes and timings are illustrative, and the planner uses no extra model calls. Drag the timeline to inspect a moment, tap **1×** to cycle through playback speeds, and use **Jump to live** to resync. Pausing the view leaves the simulation running. The live view holds at the end of the hour and warns if the next update is overdue.

Babylon.js constructs paths and turns. Three.js draws the scene with WebGL 2. Devices without WebGL 2 use a lower-detail software renderer with the same camera, interactions and replays.

## What the observatory shows

| Page | Question it answers |
| --- | --- |
| Start here | Is the AI getting better, and is it better than the same model alone on the same documents? |
| Town | What do the residents experience? Map, replays and an optional 3D view. |
| People | Each household's plans, choices, neighbours and passbook. |
| Decisions | The original document, the fields the AI read, the program it ran and the consequence. |
| Money | Every rupee, meter and departure, audited daily against a conserved money supply. |
| How it learns | Which programs did it learn, how were they found, and where do the remaining errors come from? |
| Discoveries | What has the lab learned about the AI, and how sure is it? |
| Impact | Consequences against a reference town that receives correct answers, with Wilson intervals and paired context checks. |

The pages run in that order. A first visit opens a short tour, one stop per page, which can be skipped at any stop and restarted from Start here. Every page ends with links to the previous and next page, and "Words used here" explains the research terms in plain language.

## Evidence so far

These are historical experiments. The observatory reports the current deployment separately.

**Offline, with real models** ([RESULTS.md](RESULTS.md): Qwen2.5 Coder 1.5B, 3B, 7B and 14B on a CPU, and Nemotron 3 Ultra through OpenRouter, every call in a committed transcript):

- The first real run broke the Forge: 0 of 27 programs parsed, and all 27 rebound inputs to constants copied from one example. With prompt v2 and a mechanical repair, the 3B model wrote programs that parse 57% of the time; the 1.5B model parsed only when it copied the prompt's syntax example.
- Across five models, the counterfactual verifier mattered only in a band of competence. The 1.5B and 3B models could not write bill or refund arithmetic, so the two verifiers never disagreed. The 7B wrote bills that read the second slab's cap as a width, an error no current-tariff bill can show: real-only verification admitted 6 such programs, counterfactual 3. The 14B wrote the slabs right, so the verifiers agreed again, but could not write a refund. Nemotron 3 Ultra (550B) wrote every bill and passbook right, but all six refund programs admitted for it were wrong in branches the town's documents rarely or never reach (the direction of rounding, and in some a missing flat-charge minimum); the counterfactual verifier caught the missing minimum once. No admitted program hard-coded a tariff.
- The 3B model designed all four intake forms and 24 of their 37 fields were grounded, but no form was sufficient: shown a minimal pair, the model did not add the missing field.
- Clean documents were read with 98% field accuracy across ten languages; mess added an error to 11 of 31 reads.
- At 3B neither reuse nor starting over handled a new document type or a new clause (0 of 6 each).
- In the original 20-day simulation, the whole system had no faults and learned nothing: the 3B model answered 0 of 33 cases right, none of its forms passed its minimal pair, and so the Forge never ran and nothing was admitted.
- The runs exposed six engine faults, all fixed: a grounding deadlock, columns missing from the live database, probe sets that could leave out a published clause, and probe sets that reached some rule thresholds, a refund's flat-charge minimum and its rounding only by chance. The covering verifier now live rejects all 15 wrong programs the ablation admitted and none of the 76 right ones, though each of its patches was written after a model showed the gap it closes.

**From the test suite and a scripted-model simulation** ([RESEARCH.md](RESEARCH.md)):

- A bill program with hard-coded tariffs passes **42/42** real-world checks and **0/42** counterfactual ones. Correct programs pass all 84.
- In 200 simulated worlds where nothing affects anything (600 observations, about 360 tests each), the Discovery engine registered a hypothesis in **2** (1%, CI 0.3–3.6%), both just under its false-discovery threshold. A registration still has to be confirmed on data gathered afterwards.
- In a simulated deployment with two reading blind spots planted (Odia `hours_before`, Tamil `units`), the lab found both. It pre-registered them and confirmed each by controlled experiment, with 6 of 6 discordant pairs (p = 0.016) on data gathered after registration. It also confirmed that the skill route beats the same model alone for all three task types.
- Before this architecture, the live 8B model solved 25% of regular documents, invented records for 5 of 7 missing tickets, and had three answers cut off by a 500-token limit. Those numbers motivated every change here.

## Run it

Use Python 3.12 with NumPy and pytest, and Node 22.13 or later.

```sh
python -m pip install numpy pytest
npm ci && npm run build
python -m pytest -q            # simulator, parity between Python and JavaScript, grading
npm test
npx wrangler@4 dev --test-scheduled
```

`wrangler.toml` binds D1 and Workers AI. Its variables:

| Variable | Purpose |
| --- | --- |
| `MODEL` | Primary model (default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`) |
| `FALLBACK_MODELS` | Comma-separated models tried in order when a call fails |
| `LOCAL_SKILLS` | `1` enables separately fitted settlement programs and additional matched comparisons |
| `FORGE_ROUNDS` | Counterexample rounds per day (default on Cloudflare: 1, max: 3); `0` disables model program proposals |
| `CONTEXT_ABLATIONS` | `1` adds separate memory-only and tips-only answers when both are available; off in production |
| `EXPERIMENTS` | `0` disables the controlled reading experiments |
| `SCHEMA` | `induced` (epoch 5): the model designs the intake forms; `oracle` (the default when unset): hand-written forms |
| `NOISE` | Chance, from 0 to 1, that each of the nine kinds of document mess is applied (epoch 5: `0.15`; unset: clean documents) |
| `VERIFY` | `counterfactual` (default) or `real`, the ablation that drops the rewritten-tariff worlds from admission |
| `LIBRARY` | `1` (default) shows the Forge the programs it already has for other document types; `0` hides them |
| `RUN_TOKEN` (secret) | Authorises a manual step through `POST /api/run` |

The production schedule allows up to six primary-model calls per normal tick once the forms have settled. It uses any remaining slots for additional same-model comparisons. Program search and page checks run locally. While a self-designed form is still being grounded it can cost up to three more: one extra read per document, and a design or revision call per document type, at most one every third day for a form the model fails to fix. A frozen benchmark call replaces a town case and runs only on the primary model. Other calls can retry on the fallback. Manual runs and public teaching checks are separate from the hourly budget. The observatory shows actual provider attempts on the last committed day, plus token counts when reported; Cloudflare billing is the source of truth for cost.

Production releases come from the Cloudflare Workers Builds integration on `main`. Its production build command must pass the JavaScript and Python suites before it invokes Wrangler. GitHub Actions runs independent checks and does not deploy.

The cron fires at minute 17 UTC. Each day takes a lease and commits the world, transcripts, skills, hypotheses and audit in one guarded D1 transaction. Repeated deliveries are idempotent, failures are recorded and shown as a banner, and every state gets a SHA-256 fingerprint covering both regions.

### API

`GET /api/feed` (add `?lite=1` for the 3D view) · `GET /api/case?id=` · `GET /api/day?day=` · `GET /api/benchmark` · `POST /api/teach` · `POST /api/verify`, which runs any program in the skill language on the public schema with threshold, minimum, rounding and clause checks. The live Forge also checks its own forms, current cases and saved history.

## Offline experiments with real models

`experiments/` runs real models (Qwen2.5 from 1.5B to 14B on a CPU, and hosted models through Workers AI, GMI Cloud or OpenRouter) through the same learning code: the counterfactual-verifier ablation, form induction, transfer to a new document type and to a structural rule change, reading accuracy by language and kind of mess, and the whole daily cycle end to end. Every model call is stored in a transcript, so each number in `results/` can be recomputed without a model. See [experiments/README.md](experiments/README.md), [RESULTS.md](RESULTS.md) and, for the reasoning behind each design choice and its weak points, [DEFENSE.md](DEFENSE.md).

## Offline research tools

The Python side holds a richer economy (ration cards, deposits, taxes, bill forensics), a train/eval harvester with leakage checks, a reward-model comparison with case-cluster bootstrap intervals, a frozen 80-document refund benchmark in ten languages, and a PEFT/GRPO training loop (`factory.py loop --train`) with curriculum sampling, replay and optional TIES consolidation. The shared simulator core has cross-language parity tests.

```sh
python microcosm.py harvest --days 90 --tasks 400 --seed 2026 --out runs/town
python factory.py loop --library runs/town/library.jsonl --generations 3 --per-gen 4 --out runs/loop
python benchmark.py --output runs/refunds.json
```

All people, prices and outcomes are simulated. Nothing here is a forecast or a real-world entitlement.

## License

MIT. The optional 3D view uses Three.js (MIT) and Babylon.js (Apache 2.0). The build copies both licenses into `public/vendor`.
