# Research notes: verified skill libraries and a self-auditing lab

*Status: architecture implemented and tested. The results below come from unit tests and a scripted-model simulation. The live observatory reports epoch 4 results separately, from the first graded case onward, with counts broken down by actual answering model.*

## 1. Questions

1. **Durable learning without weight updates.** Can an LLM agent in a live, non-stationary environment acquire skills that stay correct when the rules change, and never forget the ones it has?
2. **Specification gaming.** Can verification against counterfactual worlds stop an agent from admitting "skills" that only memorise today's environment?
3. **Perception versus reasoning.** When a multilingual agent fails on Indian-script documents, is it misreading or miscalculating? How does each change as it learns?
4. **Automated science about models.** Can a lab discover an agent's failure modes from its own interaction log while keeping false discoveries controlled and reporting its own replication rate?

## 2. Environment

A deterministic town (seeded RNG, audited double-entry ledger, SHA-256 state fingerprints) advances one day per real hour. Up to two documents a day are generated from residents' actual records: railway refunds, electricity bills, bank passbooks, and a *missing-ticket* trap whose correct answer is `NONE`. They are rendered in Bengali, Hindi, Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada or Malayalam, with native numerals about 30% of the time.

Consequences are real inside the simulation. A wrong answer docks a day's wage and up to ₹40 of travel, and lowers trust. A **reference town** with the same residents receives the correct answer to every case and shares weather, prices and policy. Every 45 days both towns get new cancellation tiers and electricity slabs (*policy shocks*). Welfare is measured as cash plus consumption, so a household that skipped a purchase does not look richer.

## 3. Learner

**Two routes.** With no skill for a task type, the model reasons free-form with verified examples and visitor tips (System 1). With a skill, the model only *reads*: it copies printed values into a fixed JSON intake form and never calculates. The skill computes the answer exactly (System 2). For the first case of each day, the same document is also answered by the model alone, which gives a paired baseline that controls for document difficulty.

**Skill language.** A Pratt-parsed expression language with `let`, arithmetic with exact division, comparisons, `?:`, `min max floor ceil round abs sum len` and `none`. It has no eval, no property access, and step and depth limits. Programs are short and readable. The library *is* the model's knowledge.

**Forge (CEGIS).** The model gets the intake schema and a few solved examples and proposes a program. The verifier runs it. The first failing case, preferring a counterfactual one, goes back with the passed/total count, for up to three rounds a day (one in production by default). This is counterexample-guided inductive synthesis (Solar-Lezama et al., 2006) with an LLM as the proposer, in the spirit of library-learning systems such as DreamCoder (Ellis et al., 2021), LILO (Grand et al., 2023) and Voyager's skill library (Wang et al., 2023). Two differences matter here: admission is gated by an adversarial verifier, and the environment changes under the agent.

**Admission rule.** A program is admitted only if it passes all of the following:

- today's cases
- a replay buffer of up to 150 past real cases
- 42 cases from 3 freshly generated real worlds
- 42 cases from 3 *counterfactual* worlds whose tariffs were redrawn at random
- every probe set that any earlier version passed, regenerated from stored seeds

The last condition makes forgetting impossible by construction, rather than merely unlikely. The counterfactual condition targets specification gaming: a hard-coded tariff can't survive a world where the tariff is different.

**Attribution and memory.** After a wrong skill-route answer, the program is rerun on the simulator's ground-truth fields. If it is now correct, the error is a *reading* error: the miscopied fields are logged and the document becomes an exemplar for that script and task. Otherwise it is a *reasoning* error, and the Forge is asked to repair the program that day with the old program as a prior.

## 4. The Discovery engine

The lab's object of study is the learner. Each day it runs this loop (`lab.js`):

1. **Mine.** Every candidate in five families is tested on all data so far:
   - *language difficulty*: answers in language L are wrong more often
   - *reading blind spot*: field F is miscopied more in language L
   - *numeral system*: native numerals are misread more
   - *rule change*: failures rise in the 10 days after a policy shock, per route
   - *architecture*: the skill route beats the model alone on the same documents

   Two-group comparisons use a one-sided Fisher exact test and paired comparisons use an exact sign test. Eligibility depends only on sample size (at least 8 per group, or 8 pairs), so every test that could have been reported enters the correction.
2. **Register.** Benjamini–Hochberg (1995) at q < 0.10 across that day's tests. At most two registrations a day and twelve open at once. A registration fixes the statement, parameters, exploration statistics and the **confirmation sample size**.
3. **Experiment.** Reading hypotheses are not left to passive data. Each day the open reading hypothesis with the fewest trials gets one controlled trial. A fresh case is rendered from the same underlying record in the suspect script and in a rotating control script, with identical numbers, numeral style and layout. Both renderings are read without exemplars, and the outcome is whether field F was miscopied in each. This holds content fixed and varies only the script.
4. **Decide once.** When fresh evidence reaches the pre-set size, the lab runs one exact test at α = 0.05. For natural-data hypotheses that test uses only observations dated after registration; reading hypotheses are tested on discordant experiment pairs. There is no optional stopping. Hypotheses that never reach their size within 150 days are marked inconclusive. Reading hypotheses with fewer than 6 discordant pairs in 40 trials are marked refuted.
5. **Publish everything.** Confirmed, refuted and inconclusive findings all stay on the board. The **replication rate** (confirmed ÷ decided) measures how trustworthy the lab's own exploration is.

## 5. Evidence to date (simulation, not the deployed model)

| Check | Result | Where |
| --- | --- | --- |
| Correct reference programs, three task types | 84/84 each (42 counterfactual) | `test_world.mjs` |
| Bill program with tariffs hard-coded | 42/42 real, **0/42 counterfactual**: rejected | `test_world.mjs` |
| Refund program with tariffs hard-coded | 54/84: rejected | development check |
| Sandbox escapes (`constructor`, `a.b`, non-integer results) | refused | `test_world.mjs` |
| Competent reader plus Forge over 40 days | all 3 skills admitted, every skill-route answer correct, perception 1.0 | `test_world.mjs` |
| Systematic misreading of one field | every error attributed to reading, exemplars stored | `test_world.mjs` |
| Discovery engine on null data | 0 registrations in 40/40 worlds (306 tests each) | `lab.js`, development check |
| Planted Odia `hours_before` blind spot over 150 days | registered, 6+ controlled trials, confirmed on post-registration data | `test_world.mjs` |
| Two planted blind spots plus 8% random misreads, 160 days | both found and confirmed (6/6 discordant pairs, p = 0.016); skill route beats model alone for all 3 tasks; replication 5/5 | local preview |
| Policy shocks | both towns change rules on the same day; welfare gap opens only through errors | `test_world.mjs` |

**Baseline that motivated this work.** On the previous live epoch, the 8B model reasoning free-form solved 12 of 47 regular documents (25%) and 0 of 11 electricity bills. It invented a refund for 5 of 7 nonexistent tickets. Memory context helped 2 cases and harmed 2 of 16. Three answers were cut off by a 500-token limit while the log said they were not.

## 6. What would count as success live

- The skill route's accuracy on paired documents exceeds the model-alone accuracy, with the architecture hypotheses confirmed by the lab rather than asserted by me.
- Accuracy does not drop after policy shocks on the skill route, while free-form accuracy does. The `shock:skill` hypothesis should stay unregistered or be refuted.
- The residual error mass moves from reasoning to reading, and confirmed reading blind spots name specific scripts and fields that a model provider could act on.
- The replication rate is reported whatever it turns out to be.

## 7. Limitations

- **Synthetic documents.** Documents are rendered from templates, not scanned. Reading them is easier than real Indian paperwork, and the Reader's errors may not resemble OCR-like failures.
- **Narrow programs.** The tasks have known arithmetic structure, so the Forge succeeding here says nothing about open-ended program synthesis. The intake schemas are hand-written; learning the schema itself is future work.
- **Weak baseline.** "Model alone" is the same model without skills or context, not a state-of-the-art system.
- **Fixed hypothesis space.** The lab only discovers what its five families can express. Tests assume independent observations, but documents share residents, days and templates, so p-values are approximate. Confirmation samples are small (6–30), so power is limited and refutations may be type II errors.
- **Imperfect control.** The experiment varies the script but also the language's words and tokenisation. "Script" means the whole rendering, not glyphs alone.
- **Unmeasured cost.** Calls to the 70B model are slower and more expensive than to the 8B one, and the cost/accuracy trade-off has not yet been measured live.
- **Simulated stakes.** All people and consequences are simulated.

## 8. Next steps

- **Close the lab–learner loop.** Feed confirmed reading blind spots back into the Reader as targeted exemplars, then register the follow-up hypothesis that the intervention reduced misreads.
- **Scheduled ablations.** Use alternating weeks with `FORGE_ROUNDS=0` and `EXPERIMENTS=0`, with the lab testing the difference.
- **Learn the intake forms.** Let the Forge propose schema changes, verified the same way.
- **Head-to-head models.** Run several models on identical documents and give each its own Discovery board.

## References

- Benjamini, Y. and Hochberg, Y. (1995). Controlling the false discovery rate. *JRSS B*.
- Ellis, K. et al. (2021). DreamCoder: bootstrapping inductive program synthesis with wake-sleep library learning. *PLDI*.
- Grand, G. et al. (2023). LILO: learning interpretable libraries by compressing and documenting code. *arXiv:2310.19791*.
- Solar-Lezama, A. et al. (2006). Combinatorial sketching for finite programs. *ASPLOS*.
- Wang, G. et al. (2023). Voyager: an open-ended embodied agent with large language models. *arXiv:2305.16291*.
