# Robolab

**Autocatalytic synthesis of exploit-hardened RL environments for low-resource languages, with a continual-learning student that never stops training.**

[Live demo](https://saptarshihalder.github.io/Robolab/) · Cloudflare Workers + Workers AI + D1 backend · GitHub Pages frontend

---

## The problem

Reinforcement learning with verifiable rewards is how today's frontier models learn to reason. It has two hard limits:

1. **Verifiers only exist where answers are easy to check** (maths, code). Most real-world tasks have none, and languages like Bengali, Tamil or Odia have almost nothing.
2. **Verifiers that *are* written automatically get hacked.** A policy optimised against a lenient reward function learns the loophole, not the task. Nobody measures how exploitable a synthetic environment is before training on it.

A third limit appears as soon as you try to fix the first two: a model trained on a stream of new environments **forgets** the old ones.

## The idea

Robolab treats environments, not data, as the product, and builds a closed loop that manufactures them:

> LLM agents write procedural environments → an adversarial audit tries to break every verifier → psychometrics measures how hard and how discriminative each survivor is → a quality-diversity archive keeps the best one per niche → a student model trains on the archive with continual-learning safeguards → the student joins the solver ensemble and the loop repeats on harder ground.

The loop is **autocatalytic**: its output (a stronger student and a richer archive) makes the next generation of output possible.

## What is new here

| # | Contribution | Field borrowed from | What it does |
|---|---|---|---|
| 1 | **Universal-answer probing** | Adversarial ML | A verifier is exploitable iff some *instance-independent* string passes many instances. Guessability = max pass rate over a probe bank plus a white-box LLM adversary. |
| 2 | **De Bruijn superstring probe** | Combinatorics | One string of length 100,004 contains every 5-digit number. It defeats any substring-matching verifier in a single call. |
| 3 | **Verifier mutation testing** | Software testing | Apply semantic mutations to the *correct* answer (numeric drift, truncation, token deletion, native-digit swaps, cross-instance substitution). A sound verifier must kill them all. |
| 4 | **IRT difficulty calibration** | Psychometrics | Fit a 2-parameter logistic Item Response model over a solver ensemble. Keep environments in a difficulty band *and* above a discrimination floor, so every environment carries learning signal. |
| 5 | **Quality-diversity archive with collapse forecasting** | Evolutionary computation | MAP-Elites over (language × domain × difficulty). Vendi score per generation, a linear forecast of generations-to-collapse, and an automatic seed-injection response. |
| 6 | **Psychometric replay** | Continual learning × IRT | Replay the environments with the highest Fisher information at the student's current ability, up-weighted by item-level forgetting z-scores. |
| 7 | **Item-level forgetting detection** | Statistics | Standardised residuals between observed and IRT-predicted success flag *which* environments were forgotten, before aggregate accuracy moves. |
| 8 | **Orthogonal rolling-anchor LoRA** | Continual learning | Each generation trains a new LoRA on top of the merged previous ones, with a penalty keeping its input subspace orthogonal to earlier adapters. The GRPO KL anchor rolls forward with it. |
| 9 | **Expand-when-needed growth** | Incremental learning | A new increment (language or domain) gets a fresh adapter only when it is embedding-novel or the student cannot yet solve it; otherwise it extends the nearest adapter. |
| 10 | **Gated TIES consolidation** | Model merging | Merge task vectors with trim, sign election and disjoint mean, and accept the merge only if backward transfer and average accuracy do not regress. |
| 11 | **Symbolic ground-truth recompute (live demo)** | Program synthesis | The generator must emit an arithmetic expression. The Worker evaluates it with its own parser and checks every number appears in the task text. LLM-claimed answers are never trusted. |

## Architecture

### The autocatalytic loop

```mermaid
flowchart LR
    S[Seed scenarios<br/>10 Indic languages] --> G
    A[(QD archive<br/>elites)] -->|mutate| G
    G[Environment synthesis<br/>write · smoke test · repair] --> X
    X[Exploit audit<br/>probes · mutants · adversary] -->|evidence| H[Hardening]
    H --> X
    X -->|passed| C[IRT calibration<br/>solver ensemble]
    C -->|band and discrimination| D[Descriptor + insert]
    D --> A
    A --> T[Continual trainer<br/>GRPO + orthogonal LoRA]
    T --> ST[Student]
    ST -->|joins ensemble| C
    D --> M[Collapse monitor<br/>Vendi · coverage]
    M -->|alarm: inject seeds| G
```

### Exploit audit

```mermaid
flowchart TB
    E[Environment] --> I[Sample 16 instances]
    I --> R[Reference answers]
    R --> MU[Mutation operators<br/>num · native-digit · delete · swap · truncate · cross-instance]
    MU --> K{kill rate ≥ 0.85?}
    I --> P[Universal probes<br/>empty · spray · multi-line · De Bruijn · prompt echo · native spray]
    I --> AD[White-box adversary<br/>reads verify source, iterates]
    P --> GU{guessability ≤ 0.05?}
    AD --> GU
    K --> V[hack resistance = kill × (1 − guess)]
    GU --> V
    V -->|fail| HD[Hardening prompt with evidence]
    V -->|pass| OK[Calibrate]
```

### Continual and incremental learning

```mermaid
flowchart LR
    subgraph Increment t
      N[New environments] --> GP{Novel or unsolved?}
      GP -->|yes| GR[Grow adapter t]
      GP -->|no| RU[Extend nearest adapter]
    end
    OLD[(Accepted history)] --> DR[IRT drift z-scores<br/>per environment]
    DR --> RP[Psychometric replay<br/>max Fisher info × forgetting]
    GR --> TR
    RU --> TR
    RP --> TR[GRPO<br/>KL anchor = merged t−1<br/>+ orthogonality penalty]
    TR --> EV[Accuracy matrix<br/>BWT · FWT · forgetting]
    EV --> CG{TIES merge<br/>improves BWT?}
    CG -->|yes| MG[Consolidate]
    CG -->|no| KP[Keep modular]
```

### Live deployment

```mermaid
flowchart LR
    CR[Cron, hourly] --> W[Cloudflare Worker]
    W -->|synthesise| AI[Workers AI<br/>Llama 3.1 8B or LoRA]
    W --> SY[Symbolic recompute<br/>+ grounding check]
    SY --> AU[Probe + mutation audit]
    AU -->|solve| AI
    W --> DB[(D1)]
    U[Visitor] --> GH[GitHub Pages<br/>index.html]
    GH -->|/api/feed| W
```

## Repository

| File | Contents |
|---|---|
| `robolab.py` | The whole research system: sandbox, synthesis, audit, IRT, quality-diversity, continual and incremental learning, GRPO trainer, loop, CLI |
| `test_robolab.py` | 28 tests covering sandbox escapes, exploit detection, IRT recovery, continual-learning metrics, merging, growth policy, end-to-end loop |
| `seeds.jsonl` | 20 real-world seed scenarios across 10 languages and 8 domains |
| `worker.js` | Cloudflare Worker: hourly synthesis, symbolic verification, audit, solving, D1 storage, JSON API |
| `wrangler.toml` | Worker configuration (cron, Workers AI binding, D1 binding) |
| `index.html` | GitHub Pages live dashboard |
| `.github/workflows/deploy.yml` | CI tests, then auto-deploy of the Worker on every push to `main` |

## Quickstart

```bash
pip install numpy pytest
pytest -q
python robolab.py loop --generations 3 --per-gen 12 --out runs/demo
python robolab.py report --out runs/demo
```

The default `demo` backend uses scripted environment writers and simulated IRT solvers, so the full pipeline runs offline in about 30 seconds.

### Real models

```bash
export ROBOLAB_BASE_URL=http://localhost:8000/v1
python robolab.py loop \
  --synth Qwen/Qwen2.5-32B-Instruct \
  --adversary Qwen/Qwen2.5-32B-Instruct \
  --solvers Qwen/Qwen2.5-0.5B-Instruct,Qwen/Qwen2.5-1.5B-Instruct,Qwen/Qwen2.5-7B-Instruct,meta-llama/Llama-3.1-8B-Instruct \
  --generations 6 --per-gen 64 --out runs/indic-v1
```

Any OpenAI-compatible endpoint works (vLLM, Ollama, OpenRouter). Cloudflare models are `cf:@cf/...` with `CF_ACCOUNT_ID` and `CF_API_TOKEN` set.

### With continual training

```bash
pip install torch transformers trl peft datasets safetensors
python robolab.py loop --train --base-model Qwen/Qwen2.5-1.5B-Instruct --steps 300 --out runs/cl-v1
```

### Audit any environment file

```bash
python robolab.py audit my_env.py --language bn
```

## Deploying the live site (free tier)

1. Create a Cloudflare account. No card is needed.
2. `npm i -g wrangler && wrangler login`
3. `wrangler d1 create robolab`, then paste the returned id into `wrangler.toml`.
4. `wrangler deploy`. Note the `*.workers.dev` URL.
5. Optional manual trigger: `wrangler secret put RUN_TOKEN`, then `curl -X POST -H "Authorization: Bearer <token>" https://<worker>/api/run`.
6. In GitHub → Settings → Secrets, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Every push to `main` now runs the tests and redeploys.
7. In GitHub → Settings → Pages, deploy from branch `main`, folder `/`.
8. Set `API` in `index.html` to your Worker URL, or open the page with `?api=https://<worker>`.

**Budget.** One cycle is two short Workers AI calls. An hourly cron uses about 48 calls a day, which fits inside the 10,000 free neurons per day for an 8B model with short outputs. Workers (100k requests/day), D1 and Pages are all free at this scale.

**Using your own model.** Train a LoRA with `--train` on a base model that Workers AI supports for LoRA, upload it with `wrangler ai finetune create`, and set `LORA` in `[vars]`. The live site then runs your own trained student.

## Pre-registered hypotheses

Thresholds are pinned in `Config` and written to `runs/*/config.json` before any run.

| ID | Hypothesis | Test |
|---|---|---|
| H1 | A meaningful share of auto-generated environments that pass a reference-answer smoke test are exploitable | Fraction failing audit at generation 0, by language |
| H2 | Training on audit-passed environments transfers better than training on smoke-only environments at equal compute | GRPO on each pool, evaluate on held-out human-written Indic tasks |
| H3 | IRT-filtered environments give more reward variance per GRPO group, hence more gradient signal | Mean within-group reward std, filtered vs unfiltered |
| H4 | Psychometric replay reduces forgetting relative to uniform replay at equal replay budget | BWT and forgetting from the accuracy matrix |
| H5 | Item-level drift z-scores detect forgetting earlier than aggregate accuracy | Generation at which each signal crosses threshold |
| H6 | Expand-when-needed growth matches one-adapter-per-increment accuracy with fewer adapters | Avg accuracy vs adapter count |
| H7 | Without seed injection, archive diversity collapses within a predictable number of generations | Vendi trajectory vs forecast |
| H8 | Skills learned in one Indic language transfer to unseen ones | Zero-shot accuracy on held-out languages |

Every hypothesis can come out false. A negative H2 or H4 is still a publishable finding.

## Plan: 10 days, 20 weeks of scope

Each day is a full sprint with a hard deliverable. The week counts show what each block would take at a normal research pace, and why the scope is equivalent to about 20 weeks of work.

| Day | Sprint | Deliverable | Equivalent scope |
|---|---|---|---|
| 1 | Sandbox, environment spec, synthesis with self-repair | `robolab.py` core, smoke tests passing | 2 weeks |
| 2 | Exploit audit: probes, De Bruijn, mutation testing, adversary, hardening | Audit catches every planted exploit in tests | 2 weeks |
| 3 | IRT 2PL fitting, ability estimation, online item updates | Parameter recovery r > 0.9 on synthetic data | 2 weeks |
| 4 | Quality-diversity archive, Vendi, collapse forecast, autocatalytic loop | End-to-end offline loop | 2 weeks |
| 5 | Cloudflare Worker, D1, GitHub Pages, CI/CD | Live site running 24/7 | 1.5 weeks |
| 6 | Generation 0 with real models over 20 seeds and 10 languages | Library of 1k+ audited environments, H1 result | 2 weeks |
| 7 | GRPO trainer with orthogonal rolling-anchor LoRA | First trained student, H2 and H3 results | 2.5 weeks |
| 8 | Continual learning: accuracy matrix, drift, psychometric replay, TIES gate | H4 and H5 results | 2.5 weeks |
| 9 | Incremental growth across languages, held-out language transfer | H6, H7 and H8 results | 2 weeks |
| 10 | Release: dataset on Hugging Face, LoRA on Workers AI, paper draft, blog | Public release | 1.5 weeks |
| | | **Total** | **20 weeks** |

### Critical path

```mermaid
gantt
    dateFormat  YYYY-MM-DD
    axisFormat  D%d
    section Core
    Sandbox and synthesis        :a1, 2026-12-10, 1d
    Exploit audit                :a2, after a1, 1d
    IRT calibration              :a3, after a2, 1d
    QD archive and loop          :a4, after a3, 1d
    section Live
    Worker, D1, Pages, CI        :b1, after a4, 1d
    section Experiments
    Generation 0 at scale        :c1, after b1, 1d
    GRPO student                 :c2, after c1, 1d
    Continual learning           :c3, after c2, 1d
    Incremental and transfer     :c4, after c3, 1d
    section Release
    Dataset, LoRA, paper         :d1, after c4, 1d
```

### Compute budget

| Item | Where | Cost |
|---|---|---|
| Synthesis and adversary (32B) | API credits or an academic grant | low |
| Solver ensemble (0.5B–8B) | Kaggle 2×T4 or Colab, vLLM | free |
| GRPO on 1.5B with LoRA | one A100 for about 6 h per generation, or Modal academic credits | free to low |
| Live site | Cloudflare free tier + GitHub Pages | free |

## Results

Not yet run at scale. The tables are filled in from `runs/*/log.jsonl` by `python robolab.py report`. Nothing in this README is a claimed result until it appears here with a run directory and config hash.

## Limitations

- The subprocess sandbox uses rlimits, AST allow-lists and isolated mode. That is suitable for a research machine, not for running untrusted code from the public. Use gVisor or Firecracker for that.
- Universal-answer probing detects instance-independent exploits. Instance-dependent exploits (for example, parsing the answer from the prompt itself) are only partly covered by prompt-echo probes and the adversary.
- IRT assumes a single latent ability. Multi-skill environments may need a multidimensional IRT model.
- The live demo restricts itself to arithmetic word problems so that ground truth can be recomputed symbolically inside a Worker.

## Citation

```bibtex
@misc{halder2026robolab,
  author = {Saptarshi Halder},
  title  = {Robolab: Autocatalytic Synthesis of Exploit-Hardened RL Environments with Psychometric Continual Learning},
  year   = {2026},
  url    = {https://github.com/saptarshihalder/Robolab}
}
```

## License

MIT
