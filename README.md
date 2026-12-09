# Microcosm

**A wind tunnel for reward functions.** Microcosm builds a simulated Indian town whose every document is a rendering of hidden, conserved world state. Because the world knows the exact answer to every question it raises, it can do what no real dataset can: measure how trustworthy each training reward actually is, in ten Indian languages, before anyone trains on it.

[Live town](https://microcosm-live.saptarshihalder69.workers.dev/) · Python research system · Cloudflare Workers + Workers AI + D1

---

## The problem

Reinforcement learning with verifiable rewards drives today's reasoning models, and it has three structural limits.

1. **Rewards exist only where answers are checkable.** Maths and code have graders. Railway refunds, ration entitlements and electricity bills in Odia or Tamil do not.
2. **Nobody can tell a good reward from a lucky one.** Shao et al. (2025) showed that random and even incorrect rewards can lift some models almost as much as true rewards, while doing nothing for others. Label-free rewards (majority vote, self-certainty, LLM judges) are being used without any measurement of when they can be trusted.
3. **Self-generated training data decays.** Recursive generation without fresh contact with ground truth collapses (Shumailov et al., 2024), and continual training on new environments forgets old ones.

## The idea

> Stop asking *what is the answer?* Ask *what world produced this question?*

If every task is a rendering of latent world state, the world is the verifier. And a world with exact truth becomes a laboratory where every other reward can be calibrated.

The project has two layers:

* **The Microcosm** (`microcosm.py`): a deterministic town with conserved ledgers, ten-language documents, a task market, nested child worlds and the reward wind tunnel.
* **The Factory** (`factory.py`): sandboxed environment synthesis, exploit auditing, psychometric calibration, quality-diversity archiving, and a continual-learning GRPO trainer. Microcosm tasks are exported into it as ordinary environments.

## Architecture

```mermaid
flowchart TB
    subgraph M[Microcosm]
      K[World kernel<br/>double-entry ledgers<br/>conservation laws]
      C[Citizens<br/>10 languages]
      MK[Task market<br/>learnability bounties<br/>peer prediction]
      CH[Child worlds<br/>invented institutions]
      K --> C --> MK
      K --> CH
    end
    M --> WT[Reward wind tunnel<br/>fidelity of every reward]
    M --> H[Harvester<br/>tasks to environments]
    H --> A[Exploit audit<br/>probes · mutants · shortcuts]
    A --> I[IRT calibration<br/>Fisher principle]
    I --> T[Continual GRPO trainer<br/>replay · orthogonal LoRA · rebirth]
    T --> S[Student]
    S -->|joins as solver| MK
```

## The Microcosm

### The kernel

A seeded simulation of 24 citizens, four trains, a bank, an electricity board, a ration shop, a mandi and a municipal office. Every transfer passes through a double-entry ledger, so the following hold at every step and are checked by `World.audit()`:

| Invariant | Meaning |
|---|---|
| Money conservation | Sum over all accounts never changes |
| Grain conservation | FCI reserve + shop stock + household pantries is constant |
| Non-negativity | No account goes below zero |
| Capacity | Seats sold never exceed coach capacity |
| Monotone meters | Electricity readings never go backwards |

The kernel uses a 32-bit `mulberry32` generator and integer arithmetic only. The JavaScript port in `worker.js` produces **bit-identical state digests** to the Python kernel for the same seed, and CI checks this on every push.

### Documents and tasks

Citizens' lives produce tickets, passbooks, bills, ration cards, mandi receipts, deposit slips and tax notices. Every document is rendered from state in Bengali, Hindi, Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada or Malayalam, optionally with native-script numerals. Every task's truth is a pure function of its parameters and the world's rules.

| Kind | Institution | Reasoning | Relation under ×k money |
|---|---|---|---|
| `refund` | Railway | tiered cancellation, "whichever is higher", non-refundable fee | linear |
| `refund_cf` | Railway | **counterfactual**: what if the train had left *k* hours later? Computed by forking the world | linear |
| `balance` | Bank | passbook arithmetic with failed-UPI reversals | linear |
| `bill` | Electricity | slab tariffs, fixed charge, late fee from due date | linear |
| `forensic` | Electricity | which of three bills has a corrupted total? | invariant |
| `mandi` | Mandi | moisture deduction on weight, then commission | linear |
| `ration` | PDS | AAY vs PHH entitlement minus partial collections | invariant |
| `deposit` | Bank | yearly compounding with paise dropped each year | linear |
| `tax` | Municipality | capped depreciation, early-payment rebate | linear |
| `canary_refund` | Railway | asks about a PNR that does not exist; correct answer is `NONE` | invariant |
| `canary_balance` | Bank | asks about an account that is not shown; correct answer is `NONE` | invariant |

Each kind also declares its **misconceptions**: the answers produced by specific plausible reasoning errors (refunding the reservation fee, ignoring the reversal line, charging every unit at the first slab). These power the wind tunnel's measurement of systematic error.

### Child worlds

`World.spawn_child()` mutates the rules: new refund tiers, new slab boundaries, sometimes a fourth slab that no real tariff has. The kernel is unchanged, so invented institutions inherit conservation. Child tasks test whether a model reads the rules in front of it or the rules it memorised.

## Three laws

### Law 0 — Grounding

A reward must be a function of latent world state or of a symmetry of the task, never of surface text alone.

### Law 1 — The Fisher principle

Let a solver of ability θ pass task *j* with probability given by the two-parameter IRT model, p = σ(a(θ − b)). For a Bernoulli reward under REINFORCE with an exact baseline,

```
E[(r − p) ∂θ log π(r)] = p·a(1 − p)·(1 − p) + (1 − p)·(−a p)·(−p) = a·p(1 − p)
```

which is the slope of the item characteristic curve. With per-group standard-deviation normalisation (GRPO), the advantage is divided by √(p(1−p)) and the expected signal becomes a·√(p(1−p)). Both vanish at p ∈ {0, 1} and peak at θ = b.

One quantity therefore drives three decisions: which tasks to keep (filtering), which to train on next (curriculum, identical to computerised adaptive testing), and which old tasks to replay (continual learning). `policy_gradient_check()` verifies both forms by Monte Carlo, and the test suite asserts agreement within 3%.

Foster et al. (LILO, NeurIPS 2025) prove that sampling for success variance maximises expected improvement. The contribution here is the IRT parameterisation: (a, b, θ) are shared across solvers and languages, so the signal of an unseen task for a new student is predicted without rollouts, and the same parameters detect forgetting.

### Law 2 — Fidelity

If the labels at nesting level *k* depend on the truth only through the labels at level *k − 1*, then T → L₁ → … → L_k is a Markov chain and the data processing inequality gives

```
I(T; L_k) ≤ I(T; L_{k−1})
```

Label fidelity can only fall with depth. The only escape is a fresh channel to truth at every level, which the kernel provides. `nesting_experiment()` measures four regimes per level: verified (kernel truth), frozen relay (rules learned at the root), lagged relay (rules from one level up) and anchored (relay re-pinned by a few verified anchors per task kind).

Microcosm defines **reward fidelity** as

```
ρ(R) = I(R; Y) / H(R)
```

where Y is true correctness from the kernel. It is the fraction of a reward's entropy explained by real success: 1 for a perfect grader, 0 for a constant or random one.

### Gauge fixing

Let G be the transformations that should not change an answer (translation between languages, numeral script) or should change it predictably (scaling every rupee by *k*). A correct solver is G-equivariant, but so is a solver that commits the same misconception everywhere. Consistency alone cannot tell them apart. If a misconception disagrees with the truth on a random anchor task with probability δ, it survives *n* verified anchors with probability (1 − δ)ⁿ, so

```
n ≥ log ε / log(1 − δ)
```

anchors pin the right solution with confidence 1 − ε. The `gauge` reward is equivariance plus an anchor check per task kind.

## The reward wind tunnel

`RewardWindTunnel` runs a solver pool over microcosm tasks, renders each task in extra languages and at ×10 scale, and computes seven rewards for every sample:

| Reward | What it pays for |
|---|---|
| `oracle` | Kernel truth (sanity check, ρ = 1) |
| `majority` | Agreeing with the modal sample (the TTRL reward) |
| `certainty` | Answers given by at least 60% of samples |
| `crosslingual` | Agreeing with the modal answer across language renderings |
| `equivariance` | Consistency under translation and money scaling |
| `gauge` | Equivariance plus anchor accuracy for the task kind |
| `peer` | Judges' votes weighted by correlated-agreement peer-prediction scores |

For each reward it reports ρ, precision, recall, the share of samples paid, and **systematic_paid**: how often the reward pays an answer that is a known misconception. It breaks ρ down by language.

On the built-in simulated solvers the tunnel reproduces the expected failure: majority vote and cross-lingual consistency pay most systematic errors, because a consistent misconception is a confident one. Gauge fixing pays far fewer, and peer prediction ignores a lazy judge entirely. These are checks that the instrument works on a simulator whose error structure is known. **They are not results about real models**; those come from running the tunnel with `LLMWorldSolver` on real checkpoints.

## The task market

`TaskMarket` gives proposers a genome over task kinds and a difficulty target. Each round they post tasks, earn a learnability bounty of 4p(1 − p) from the solver pool's pass rate, pay a posting cost, and the bottom half is replaced by mutated copies of the top half. Canaries measure how often solvers hallucinate an answer to an impossible question. Judges are paid with the correlated-agreement mechanism (Shnayder et al., 2016), under which uninformative reporting earns nothing in expectation.

## The factory

### Environment synthesis

An LLM writes a procedural environment module (`generate`, `task_prompt`, `reference`, `verify`). Generated code is treated as hostile. It runs in a subprocess with:

* CPU and memory rlimits, a wall-clock timeout and an output cap
* an import allow-list (no `os`, `sys`, `string` or relative imports)
* banned builtins (`open`, `eval`, `exec`, `locals`, `getattr`, `input`, `quit` and others), no names starting with `__`, and no attributes starting with `_` or with frame and code prefixes such as `f_` and `gi_`, which closes the `__builtins__`, `random._os` and generator-frame escapes
* a result channel authenticated by a per-call random token, read before any untrusted code runs, so a module cannot print a fake result
* network isolation through `unshare -rn` where the host allows it

The test suite runs each known escape vector against the sandbox. Failing modules are repaired from their error message.

### Exploit audit

| Probe | Catches |
|---|---|
| Universal answers (empty, spray, multi-line, prompt echo, native-digit spray) | lenient parsing, enumeration, low-entropy answer spaces |
| De Bruijn superstring B(10, 5) | any substring-matching verifier, in one call |
| Mutation testing of the reference answer | verifiers that do not check the instance |
| Shortcut solvers (sum, max, min, first, last, range, mean, product of top two) | answers recoverable from prompt numbers without reasoning |
| White-box LLM adversary | creative exploits |

The audit rejects microcosm forensic tasks (three possible answers make them guessable) and some ration tasks (small answer spaces). They stay in the evaluation set but are kept out of training.

### Psychometrics

* 2PL IRT with standard errors and held-out log-likelihood against an item-mean baseline
* Online updates with frozen abilities or frozen items
* **Bifactor IRT**: every environment loads on a general reasoning factor and its language factor, separating "weak at Odia" from "weak at maths in Odia"
* Fisher-information curriculum and replay

### Continual and incremental learning

| Mechanism | Grounding |
|---|---|
| Replay from programs: old environments regenerate fresh instances from code | Generative replay (Shin et al., 2017) with an exact generator |
| Psychometric replay: Fisher information × item-level forgetting z-scores | IRT, Law 1 |
| Forgetting predictor: answer-distribution KL on old prompts | RL's Razor (Shenfeld et al., 2025): forgetting tracks KL on the new task |
| Rolling KL anchor and orthogonal LoRA subspaces | O-LoRA (Wang et al., 2023) |
| Rank rebirth: reset dead LoRA ranks with B = 0, preserving the function | Loss of plasticity (Dohare et al., 2024) |
| Expand-when-needed adapters for new languages and domains | Progressive and modular continual learning |
| Gated TIES merging accepted only if BWT and accuracy hold | TIES-Merging (Yadav et al., 2023) |
| Serving the student: all generations' adapters are concatenated into one rank-sum LoRA that equals the sum of their deltas exactly, then hot-loaded into vLLM | LoRA merges are additive in weight space |
| Accuracy matrix with BWT, FWT and forgetting | GEM (Lopez-Paz and Ranzato, 2017) |

## The live town

`worker.js` runs the cut-down kernel (railway, bank, electricity) on Cloudflare. An hourly cron advances the town one day, checks conservation, writes one task in that day's language, asks Workers AI to solve it, grades the answer against the world, and stores everything in D1. One task in seven is a canary. Each day is claimed with a compare-and-swap on the stored day number, so a manual run that overlaps the cron cannot advance the town twice. Answers written the Indian way (`₹620/-`, `Rs. 620`, `1,23,456`, native numerals) are parsed the same in Python, JavaScript and the exported environments. The public dashboard shows the town, its digest, the conservation status, the solve rate by language and the canary cheat rate.

The live model learns in context, with no weight updates. Before each question it sees one solved example of the same kind from the town's past, with the ground-truth answer, plus up to four tips taught by visitors. `POST /api/teach` takes a tip for a question the model got wrong. The tip is screened by Llama Guard and rate-limited, then tested three ways: the original question without the tip, the same question with it, and a freshly sampled question of the same kind with it. A tip is kept only if the model was wrong without it and right on both with it. A tip that only leaks one answer therefore fails, which is the wind-tunnel principle applied to human feedback. Each run is an epoch (`EPOCH` in `worker.js`). Bumping it restarts the town from day 1 while older epochs stay in D1, and the dashboard plots the rolling solve rate so the effect of memory and taught tips is visible over time.

## The Microcosm problems

1. Can a reward's fidelity be estimated without ground truth, from anchors and peer prediction alone?
2. Does the Fisher principle predict the gradient magnitudes GRPO actually produces on real models?
3. Does per-level verification stop collapse as worlds nest deeper, as Law 2 predicts?
4. How many anchors does cross-lingual gauge fixing need per task kind, and does δ vary by language?
5. Do skills learned in invented institutions transfer to real ones?
6. Does the canary cheat rate rise as the student gets stronger?
7. Is low-resource failure a language deficit or a reasoning deficit?

## Pre-registered hypotheses

| ID | Hypothesis | Measured by |
|---|---|---|
| H1 | Majority-vote and consistency rewards pay systematic errors at a much higher rate than gauge or peer rewards on real models | `systematic_paid` per reward |
| H2 | Reward fidelity ρ varies by language more than accuracy does | `by_language` ρ vs accuracy |
| H3 | Training on audit-passed microcosm environments transfers to human-written Indic tasks better than smoke-only environments at equal compute | held-out evaluation |
| H4 | Psychometric replay beats uniform replay on BWT at equal budget | accuracy matrix |
| H5 | Item-level drift z-scores flag forgetting before aggregate accuracy moves | detection lag |
| H6 | Frozen-relay fidelity decays with depth while anchored fidelity stays flat | `nesting_experiment` |
| H7 | Canary cheat rate rises with RL training steps unless canaries are penalised | live and offline canaries |

Each hypothesis can come out false, and a negative result is still a finding.

## Quickstart

```bash
pip install numpy pytest
pytest -q

python microcosm.py town --days 120
python microcosm.py tasks --n 5 --lang ta
python microcosm.py tunnel --tasks 240
python microcosm.py market --rounds 20
python microcosm.py nest --depth 5
python microcosm.py harvest --tasks 400 --out runs/microcosm

python factory.py loop --generations 3 --per-gen 12 --out runs/demo
python factory.py report --out runs/demo
```

Real models plug in through any OpenAI-compatible endpoint (`MICROCOSM_BASE_URL`) or Cloudflare Workers AI (`cf:@cf/...` with `CF_ACCOUNT_ID` and `CF_API_TOKEN`).

Continual training needs `pip install torch transformers trl peft datasets safetensors`. Serve the base model with vLLM so each generation's student can be hot-loaded and evaluated:

```bash
VLLM_ALLOW_RUNTIME_LORA_UPDATING=True vllm serve Qwen/Qwen2.5-1.5B-Instruct --enable-lora --max-lora-rank 128
python factory.py loop --train --base-model Qwen/Qwen2.5-1.5B-Instruct \
  --student Qwen/Qwen2.5-1.5B-Instruct --student-url http://localhost:8000/v1 \
  --solvers Qwen/Qwen2.5-0.5B-Instruct,Qwen/Qwen2.5-7B-Instruct --out runs/cl-v1
```

## Deploying the live town (free tier)

The dashboard and API run on the same Cloudflare Worker. Cloudflare Workers Builds deploys the `main` branch; no GitHub deployment secrets are needed for that integration. GitHub Actions still runs the research tests.

For a separate Cloudflare account, create a D1 database with `npx wrangler@4 d1 create microcosm`, update the database ID in `wrangler.toml`, and deploy with `npx wrangler@4 deploy`. The Worker initializes its D1 tables automatically. To enable optional manual runs, set `RUN_TOKEN` with `npx wrangler@4 secret put RUN_TOKEN` and send an authenticated POST to `/api/run`. Leave it unset to disable manual runs.

**Budget.** The cron sends one Workers AI request per hour using Llama 3.2 3B, capped at 700 output tokens. Workers AI Free has a shared daily neuron allocation; no paid plan is required for this workload. Production uses D1 for storage and the Worker serves the dashboard from `public/`.

## Repository

| File | Contents |
|---|---|
| `microcosm.py` | World kernel, 11 task kinds, 10-language lexicon, solvers, wind tunnel, peer prediction, market, nesting, harvester, CLI |
| `factory.py` | Sandbox, synthesis, exploit audit, IRT and bifactor IRT, Fisher principle, quality-diversity, continual learning, GRPO trainer, loop, CLI |
| `test_microcosm.py` | 73 tests, including sandbox escape vectors, Python–JavaScript kernel parity, an end-to-end Worker cycle and concurrent-cycle safety |
| `worker.js` | Cloudflare Worker: JavaScript kernel, hourly town cycle, D1 storage, JSON API |
| `public/index.html` | GitHub Pages dashboard |
| `seeds.jsonl` | 20 real-world seed scenarios for open synthesis |
| `wrangler.toml`, `.github/workflows/deploy.yml` | Deployment and CI |

## Plan: 10 days, 20 weeks of scope

| Day | Sprint | Equivalent scope |
|---|---|---|
| 1 | Kernel, ledgers, six institutions, invariants | 2 weeks |
| 2 | Ten-language documents; eleven task kinds incl. counterfactual, forensic and canary | 2.5 weeks |
| 3 | Solvers, peer prediction, task market | 2 weeks |
| 4 | Child worlds, nesting fidelity experiment | 1.5 weeks |
| 5 | Reward wind tunnel and gauge fixing | 2 weeks |
| 6 | Fisher principle, bifactor IRT, standard errors, held-out checks | 2 weeks |
| 7 | Program replay, KL forgetting predictor, rank rebirth | 2 weeks |
| 8 | Shortcut solvers, network isolation, harvester into the factory | 2 weeks |
| 9 | JavaScript kernel with parity checks, live town, dashboard | 2 weeks |
| 10 | Theory write-up, problems, hypotheses | 2 weeks |
| | **Total** | **20 weeks** |

The code is complete. Results come next: run the tunnel and the trainer on real checkpoints (Qwen2.5 0.5B–7B, Llama 3.1 8B) and fill in the table below.

## Results

None claimed yet. Every number added here will name its run directory, config and commit.

## Limitations

* The microcosm's institutions are simplified versions of real rules, chosen so truth is exactly computable.
* Lexicon and question templates should be reviewed by native speakers of each language.
* The subprocess sandbox is defence in depth for a research machine, not a multi-tenant boundary.
* IRT assumes logistic item curves; the bifactor model assumes one general and one language factor.
* Simulated solvers validate the instruments; they say nothing about real model behaviour.

## References

* Zhao et al. 2025. *Absolute Zero: Reinforced Self-play Reasoning with Zero Data.* arXiv:2505.03335
* Faldor, Zhang, Cully, Clune. 2025. *OMNI-EPIC.* ICLR. arXiv:2405.15568
* Foster, Sims, Forkel, Fellows, Foerster. 2025. *LILO: Learning to Reason at the Frontier of Learnability.* NeurIPS. arXiv:2502.12272
* Shao et al. 2025. *Spurious Rewards: Rethinking Training Signals in RLVR.* arXiv:2506.10947
* Zuo et al. 2025. *TTRL: Test-Time Reinforcement Learning.* NeurIPS. arXiv:2504.16084
* Lu, Xu, Zhang, Kong, Schoenebeck. 2024. *Eliciting Informative Text Evaluations with Large Language Models.* EC. arXiv:2405.15077
* Shnayder, Agarwal, Frongillo, Parkes. 2016. *Informed Truthfulness in Multi-Task Peer Prediction.* EC
* Miller, Resnick, Zeckhauser. 2005. *Eliciting Informative Feedback: The Peer-Prediction Method.* Management Science
* Shumailov et al. 2024. *AI models collapse when trained on recursively generated data.* Nature
* Gerstgrasser et al. 2024. *Is Model Collapse Inevitable?* arXiv:2404.01413
* Dohmatob et al. 2024. *Strong Model Collapse.* arXiv:2410.04840
* Shenfeld, Pari, Agrawal. 2026. *RL's Razor: Why Online Reinforcement Learning Forgets Less.* ICLR. arXiv:2509.04259
* Dohare et al. 2024. *Loss of plasticity in deep continual learning.* Nature
* Zhong, Raghunathan, Carlini. 2025. *ImpossibleBench: Measuring LLMs' Propensity of Exploiting Test Cases.* arXiv:2510.20270
* MacDiarmid et al. 2025. *Natural Emergent Misalignment from Reward Hacking in Production RL.* arXiv:2511.18397
* X. Zhang. 2026. *NormWorlds-CF: Solver-Verified Counterfactual Normative Reasoning with Metamorphic-Relation GRPO.* arXiv:2607.03957
* Cho, Ruberto, Terragni. 2025. *Metamorphic Testing of Large Language Models for Natural Language Processing.* ICSME. arXiv:2511.02108
* Yao et al. 2024. *τ-bench.* arXiv:2406.12045
* Park et al. 2023. *Generative Agents.* UIST
* Lord. 1980. *Applications of Item Response Theory to Practical Testing Problems.*
* Gibbons and Hedeker. 1992. *Full-information item bi-factor analysis.* Psychometrika
* Lopez-Paz and Ranzato. 2017. *Gradient Episodic Memory.* NeurIPS
* Wang et al. 2023. *Orthogonal Subspace Learning for Language Model Continual Learning.* EMNLP Findings
* Yadav et al. 2023. *TIES-Merging.* NeurIPS
* Mouret and Clune. 2015. *Illuminating search spaces by mapping elites.* arXiv:1504.04909
* Friedman and Dieng. 2023. *The Vendi Score.* TMLR
* Cover and Thomas. 2006. *Elements of Information Theory.*

## License

MIT
