# Microcosm

**A live laboratory for continual learning.** Every real hour a simulated Indian town lives one day. Its 24 residents earn wages, pay electricity bills, book and cancel trains and buy food. Their paperwork arrives in ten scripts, and a language model must settle it. A wrong answer costs a resident a day's wage and a trip to the town hall, so mistakes compound.

The model never changes its weights. It learns on the job by building a **library of verified programs**. Alongside it, a **Discovery engine** studies the model's behaviour and pre-registers what it finds.

[Open the observatory](https://microcosm-live.saptarshihalder69.workers.dev/) · [Discoveries](https://microcosm-live.saptarshihalder69.workers.dev/#lab) · [Inside the learner](https://microcosm-live.saptarshihalder69.workers.dev/#brain) · [Research notes](RESEARCH.md)

## The idea in one picture

```
document (10 scripts) ──► Reader (LLM) ──fields──► Skill library ──answer──► a resident's money moves
                              ▲                        ▲                          │
                     reading memory              admits only if                   │ today's cases + replay
                   (misread documents)        every check passes                  ▼
                                                 Forge (LLM) ◄──first failure── Verifier
                                                      └────────proposal──────────► real worlds + counterfactual worlds
                                                                                   + replay + every earlier probe set

Discovery engine: mines every decision → pre-registers hypotheses → controlled experiments → decides once on fresh data
```

1. **Read, don't reason.** The LLM copies printed values into a typed form. A program does the arithmetic exactly.
2. **Counterexample-guided Forge.** The LLM proposes a program in a small sandboxed language. A verifier runs it, and the first failing case goes back into the next prompt.
3. **Counterfactual verification.** Half the verification cases come from copies of the town whose tariffs were rewritten at random. A program that memorised today's numbers passes the real worlds and fails every counterfactual one, so the library cannot be gamed by memorisation.
4. **No forgetting by construction.** A successor must pass every probe set its predecessor passed, regenerated from stored seeds, plus a replay buffer of real cases.
5. **Error attribution.** Each wrong skill-route answer is rerun on the document's true values. That splits errors into *reading* (perception) and *reasoning* (the program). Misread documents become exemplars for the Reader.
6. **Non-stationarity, in numbers and in structure.** Tariffs change every 45 days in both towns. Skills read the rules from each document, so they survive. Memorised habits do not. Some changes alter structure: on day 60 a document type the desk has never seen, the water bill, starts arriving; refunds deduct a clerkage charge per passenger from day 90, which is withdrawn on day 135 and returns on day 225; and bills gain an early-payment rebate on day 180.
7. **Self-designed forms.** In epoch 5 nobody writes the intake forms. The model reads a few solved documents and designs its own. A field counts only once what the Reader copies for it is grounded in the document. A counterfactual minimal pair, two documents the form cannot tell apart that need different answers, proves a field is missing and is shown to the model so it can add one.
8. **Messy documents.** Each document can carry scanner confusions (O for 0), distractor numbers, mixed numeral scripts, reordered fields and other mess that preserves the information (`noise.js`). The lab tests which kinds of mess hurt the Reader.
9. **A lab that can't fool itself.** About 350 candidate regularities are tested every day under Benjamini–Hochberg control. Survivors are pre-registered with a fixed sample size and decided once, only on data gathered afterwards. Reading blind spots and kinds of mess get a controlled experiment: the same case is rendered in the suspect script and in a control script, or with and without the mess, and both are read. Refuted findings stay public, and the lab's replication rate is itself a measurement.

## What the observatory shows

| Page | Question it answers |
| --- | --- |
| Observatory | Is the AI getting better, and is it better than the same model alone on the same documents? |
| Discoveries | What has the lab learned about the AI, and how sure is it? |
| Mind | Which programs did it learn, how were they found, and where do the remaining errors come from? |
| Town | What do the residents experience? Map, replays and an optional 3D view. |
| Residents · Ledger | Every passbook, rupee, meter and departure, audited daily against a conserved money supply. |
| Decisions | The original document, the fields the AI read, the program it ran and the consequence. |
| Analysis | Consequences against a reference town that receives correct answers, with Wilson intervals and paired context checks. |

## Evidence so far

None of this comes from the deployed model yet; the observatory reports epoch 5 from its first graded case.

**Offline, with real models** ([RESULTS.md](RESULTS.md): Qwen2.5 Coder 1.5B, 3B, 7B and 14B on a CPU, and Nemotron 3 Ultra through OpenRouter, every call in a committed transcript):

- The first real run broke the Forge: 0 of 27 programs parsed, and all 27 rebound inputs to constants copied from one example. With prompt v2 and a mechanical repair, the 3B model wrote programs that parse 57% of the time; the 1.5B model parsed only when it copied the prompt's syntax example.
- Across five models, the counterfactual verifier mattered only in a band of competence. The 1.5B and 3B models could not write bill or refund arithmetic, so the two verifiers never disagreed. The 7B wrote bills that read the second slab's cap as a width, an error no current-tariff bill can show: real-only verification admitted 6 such programs, counterfactual 3. The 14B wrote the slabs right, so the verifiers agreed again, but could not write a refund. Nemotron 3 Ultra (550B) wrote every bill and passbook right, but all six refund programs admitted for it were wrong in branches the town's documents rarely or never reach (the direction of rounding, and in some a missing flat-charge minimum); the counterfactual verifier caught the missing minimum once. No admitted program hard-coded a tariff.
- The 3B model designed all four intake forms and 24 of their 37 fields were grounded, but no form was sufficient: shown a minimal pair, the model did not add the missing field.
- Clean documents were read with 98% field accuracy across ten languages; mess added an error to 11 of 31 reads.
- At 3B neither reuse nor starting over handled a new document type or a new clause (0 of 6 each).
- Run as deployed for 20 simulated days, the whole system had no faults and learned nothing: the 3B model answered 0 of 33 cases right, none of its forms passed its minimal pair, and so the Forge never ran and nothing was admitted.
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
node --test test_world.mjs     # worker, learning engine, discovery engine, SQLite transactions
npx wrangler@4 dev --test-scheduled
```

`wrangler.toml` binds D1 and Workers AI. Its variables:

| Variable | Purpose |
| --- | --- |
| `MODEL` | Primary model (default `@cf/meta/llama-3.3-70b-instruct-fp8-fast`) |
| `FALLBACK_MODELS` | Comma-separated models tried in order when a call fails |
| `FORGE_ROUNDS` | Counterexample rounds per day (default on Cloudflare: 1, max: 3); `0` disables skill learning |
| `CONTEXT_ABLATIONS` | `1` adds separate memory-only and tips-only answers when both are available; off in production |
| `EXPERIMENTS` | `0` disables the controlled reading experiments |
| `SCHEMA` | `induced` (epoch 5): the model designs the intake forms; `oracle` (the default when unset): hand-written forms |
| `NOISE` | Chance, from 0 to 1, that each of the nine kinds of document mess is applied (epoch 5: `0.15`; unset: clean documents) |
| `VERIFY` | `counterfactual` (default) or `real`, the ablation that drops the rewritten-tariff worlds from admission |
| `LIBRARY` | `1` (default) shows the Forge the programs it already has for other document types; `0` hides them |
| `RUN_TOKEN` (secret) | Authorises a manual step through `POST /api/run` |

The production schedule makes at most six primary-model calls per normal tick once the forms have settled: up to two decisions, one paired baseline, one Forge attempt, and two controlled reads. While a self-designed form is still being grounded it can cost up to three more: one extra read per document, and a design or revision call per document type, at most one every third day for a form the model fails to fix. A frozen benchmark call replaces a town case and runs only on the primary model. Other calls can retry on the fallback. Manual runs and public teaching checks are separate from the hourly budget. The observatory shows actual provider attempts on the last committed day, plus token counts when reported; Cloudflare billing is the source of truth for cost.

Production releases come from the Cloudflare Workers Builds integration on `main`. Its production build command must pass the JavaScript and Python suites before it invokes Wrangler. GitHub Actions runs independent checks and does not deploy.

The cron fires at minute 17 UTC. Each day takes a lease and commits the world, transcripts, skills, hypotheses and audit in one guarded D1 transaction. Repeated deliveries are idempotent, failures are recorded and shown as a banner, and every state gets a SHA-256 fingerprint covering both towns.

### API

`GET /api/feed` (add `?lite=1` for the 3D view) · `GET /api/case?id=` · `GET /api/day?day=` · `GET /api/benchmark` · `POST /api/teach` · `POST /api/verify`, which runs any program in the skill language against the same real and counterfactual verifier the Forge faces, at no model cost.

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

MIT. The optional 3D view uses Three.js under its MIT license.
