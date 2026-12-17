# Research notes: verified skill libraries and a self-auditing lab

*Status: epoch 5. The architecture is implemented and tested. Section 5 lists what the unit tests and a scripted-model simulation show; [RESULTS.md](RESULTS.md) reports offline experiments with real open models, including the null and negative results. The live observatory reports epoch 5 from its first graded case, broken down by the model that actually answered. [DEFENSE.md](DEFENSE.md) answers the questions a reviewer will ask.*

## 1. Questions

1. **Durable learning without weight updates.** Can an LLM agent in a live, non-stationary environment acquire skills that stay correct when the rules change, and never forget the ones it has?
2. **Specification gaming.** Can verification against counterfactual worlds stop an agent from admitting "skills" that only memorise today's environment?
3. **Perception versus reasoning.** When a multilingual agent fails on Indian-script documents, is it misreading or miscalculating? How does each change as it learns?
4. **Automated science about models.** Can a lab discover an agent's failure modes from its own interaction log while keeping false discoveries controlled and reporting its own replication rate?
5. **Learning the representation.** Can the model design the intake form itself, so that no human decides which values matter, with grounding and counterfactual minimal pairs standing in for the schema designer?
6. **Structural change.** When a rule gains a clause or a new kind of document arrives, does what the agent already knows make the new work cheaper, and does it stay right on the old documents?

## 2. Environment

A deterministic town (seeded RNG, audited double-entry ledger, SHA-256 state fingerprints) advances one day per real hour. Up to two documents a day are generated from residents' actual records: railway refunds, electricity bills, bank passbooks, and a *missing-ticket* trap whose correct answer is `NONE`. They are rendered in Bengali, Hindi, Marathi, Gujarati, Punjabi, Odia, Tamil, Telugu, Kannada or Malayalam, with native numerals about 30% of the time. With `NOISE` set, each of nine information-preserving operations (`noise.js`) is applied with that chance: fields reordered, two fields on one line, irrelevant numbers, a hand-corrected figure, mixed numeral scripts, Indian digit grouping, paise decimals, currency variants and scanner confusions (O for 0, l for 1). At the epoch 5 setting of 0.15, about three documents in four carry some mess.

Consequences are real inside the simulation. A wrong answer docks a day's wage and up to ₹40 of travel, and lowers trust. A **reference town** with the same residents receives the correct answer to every case and shares weather and published tariffs. Household choices, prices and district votes can diverge. The bank posts bounded adjustments for numerical errors. Every 45 days both towns get new cancellation tiers and electricity slabs (*policy shocks*). Some shocks change structure as well as numbers: refunds deduct a clerkage charge per passenger from day 90, withdrawn on day 135 and printed again from day 225, and electricity bills gain an early-payment rebate on day 180. On day 60 the water board starts billing through the desk, a document type the agent has never seen. Welfare is measured as cash plus consumption, so a household that skipped a purchase does not look richer.

### Household learning

Households rank up to 13 plans over a three-day horizon. Options include a current plan, a peer's plan, rest, an offer per occupation and mutations of successful plans. The score uses household preferences, past unmet needs, cash, estimated food access, fatigue, gifts, enterprise and exploration. Voting, the possible actions and the physical transition rules are programmed. A bounded memory keeps four successful plans and five recent events.

A separate linear model for each occupation learns the difference between expected and realised shift earnings. It uses an intercept, local scarcity and labour demand. Hidden aptitude and a local pay premium that changes every 90 days affect actual earnings. Only worked shifts update the coefficients, after the prediction is scored. Rest and service visits are excluded.

The market reserves stock against household demand and a buffer before taking bids. Lower asks clear first and daily priority rotates on ties. Both parties record every shipment. Their respective markets settle at the seller's price before residents shop. Each town reconciles cumulative cash and food against its opening accounts. Each region reconciles both sides of today's receipts and the cumulative net flows. The live and reference regions never trade with one another.

In development, higher earnings coincided with some hungry dependents. District relief now covers household shortfalls when funded, families reserve money for food and willing neighbours share surplus before consumption. We then evaluated 16 new seeds starting at 990013 and increasing by 7919. Each region has three towns. The trial ran for 730 days without service desk calls.

After 45 days we saved the pay coefficients. For days 46–730, two forecasts saw the same market signals and the same chosen shifts. Across 595,869 shifts, the mean of the 16 regional mean absolute errors was ₹14.294 with continued updates and ₹18.014 with saved coefficients. Error fell in 16 of 16 regions (two-sided sign test across seeds, p = 0.000031). The simulator and its parameters are shared across seeds. These results apply to this environment.

A separate copy of each region kept its day-45 pay coefficients while choices, visits, social reports and markets continued to evolve. The adaptive regions earned an average ₹92,986 more per region in total shift and harvest pay over the evaluation period. Neither arm missed a meal. This comparison measures aggregate earnings, which can change with the number of shifts worked. It cannot establish an improvement in health or document reasoning. [Paired results](results/household-learning.json) and [experiment](experiments/learning.mjs).

## 3. Learner

**Two routes.** With no skill for a task type, the model reasons free-form with verified examples and visitor tips (System 1). With a skill, the model only *reads*: it copies printed values into a JSON intake form and never calculates. The skill computes the answer exactly (System 2). For the first case of each day, the same document is also answered by the model alone, which gives a paired baseline that controls for document difficulty.

**Skill language.** A Pratt-parsed expression language with `let`, arithmetic with exact division, comparisons, `?:`, `min max floor ceil round abs sum len` and `none`. It has no eval, no property access, and step and depth limits. Programs are short and readable. The library *is* the model's knowledge.

**Forge (CEGIS).** The model gets the intake schema and a few solved examples and proposes a program. The verifier runs it. The first failing case, preferring a counterfactual one, goes back with the passed/total count, for up to three rounds a day (one in production by default). This is counterexample-guided inductive synthesis (Solar-Lezama et al., 2006) with an LLM as the proposer, in the spirit of library-learning systems such as DreamCoder (Ellis et al., 2021), LILO (Grand et al., 2023) and Voyager's skill library (Wang et al., 2023). Two differences matter here: admission is gated by an adversarial verifier, and the environment changes under the agent.

**Admission rule.** A program is admitted only if it passes all of the following:

- today's cases
- a replay buffer of up to 150 past real cases
- up to 42 base cases from three freshly generated real worlds
- up to 42 base cases from three rewritten worlds plus targeted tests of branches and rounding
- checks saved on admission, including fields, correct answers and case records

Saved cases protect only the values tested. Additional fields can be filled from the original record. Legacy versions without stored checks can only be reconstructed from their seeds and the clauses available at admission.

**Proposals from small models.** A pilot with a 1.5B coding model showed what goes wrong first: of 28 proposals, 27 rebound inputs to constants copied from one example (`let units = 198;`) and none parsed. Forge prompt v2 spells out the language's operators, functions and line forms, shows its syntax on an unrelated task (a parking fee), rules out `if`, braces, `print` and `return`, and says inputs are read-only. The verifier rejects a rebinding with a precise message, and a mechanical repair deletes constant rebindings before verification so the program reads the real input (RESULTS.md, section 1). The Forge also sees the verified programs it already has for other document types (`LIBRARY=1`).

**Shadow verification.** Every proposal is also judged by the verifier the run did not use, and checked for tariff literals and for forgetting (right on today's documents, wrong on older ones). The How it learns page reports how many proposals would have passed a real-only check but memorised a tariff.

**Attribution and memory.** After a wrong skill-route answer, the program is rerun on the simulator's ground-truth fields. If it is now correct, the error is a *reading* error: the miscopied fields are logged and the document becomes an exemplar for that script and task. Otherwise it is a *reasoning* error, and the Forge is asked to repair the program that day with the old program as a prior.

### Self-designed forms

With `SCHEMA=induced` the model designs each document type's intake form from up to three solved documents (`schema.js`). Two checks, neither of which calls a model, keep the design honest.

- **Provenance.** The values the Reader copies for a field are matched against every place in the simulator's record of the document. A field is grounded when one place explains at least 75% of at least 3 reads, and refuted only after 8, so a script the Reader occasionally misreads cannot sink a field the form needs. Grounding gives exact field values for any new document, including ones from rewritten worlds, so the verifier can test programs written against a form nobody wrote.
- **Sufficiency.** Two documents whose grounded fields agree must have the same answer. A counterfactual minimal pair that breaks this proves the form is missing a value, names the printed line that differs, and is shown to the model, which must add a field. Forms only grow, at most eight versions per document type.

Grounding relies on the simulator's record, which a real deployment would not have; DEFENSE.md discusses what would replace it.

## 4. The Discovery engine

The lab's object of study is the learner. Each day it runs this loop (`lab.js`):

1. **Mine.** Every candidate in seven families is tested on all data so far:
   - *language difficulty*: answers in language L are wrong more often
   - *reading blind spot*: field F is miscopied more in language L
   - *kind of mess*: documents with operation O (scanner confusions, distractor numbers...) are misread more
   - *numeral system*: native numerals are misread more
   - *rule change*: failures rise in the 10 days after a policy shock, per route
   - *context* measures whether examples or tips improve paired free-form answers
   - *architecture*: the skill route beats the model alone on the same documents

   Two-group comparisons use a one-sided Fisher exact test and paired comparisons use an exact sign test. Eligibility depends only on sample size (at least 8 per group, or 8 pairs), so every test that could have been reported enters the correction.
2. **Register.** Benjamini–Hochberg (1995) at q < 0.10 across that day's tests. At most two registrations a day and twelve open at once. A registration fixes the statement, parameters, exploration statistics and the **confirmation sample size**.
3. **Experiment.** Reading hypotheses are not left to passive data. Each day the open reading hypothesis with the fewest trials gets one controlled trial. For a blind spot, a fresh case is rendered from the same underlying record in the suspect script and in a rotating control script, with identical numbers, numeral style and layout; the outcome is whether field F was miscopied in each. For a kind of mess, the same case is printed in one script with and without operation O; the outcome is whether any field was miscopied. Both renderings are read without exemplars, so content is held fixed and only the script, or the mess, varies.
4. **Decide once.** When fresh evidence reaches the pre-set size, the lab runs one exact test at α = 0.05. For natural-data hypotheses that test uses only observations dated after registration; reading hypotheses are tested on discordant experiment pairs. There is no optional stopping. Hypotheses that never reach their size within 150 days are marked inconclusive. Fewer than six discordant pairs in 40 trials is inconclusive. Refutation requires significant evidence in the opposite direction.
5. **Publish everything.** Confirmed, refuted and inconclusive findings all stay on the board. The **replication rate** (confirmed ÷ decided) measures how trustworthy the lab's own exploration is.

## 5. Evidence to date (not yet from the deployed model)

| Check | Result | Where |
| --- | --- | --- |
| Correct reference programs, three task types | 84/84 each (42 counterfactual) | `test_world.mjs` |
| Bill program with tariffs hard-coded | 42/42 real, **0/42 counterfactual**: rejected | `test_world.mjs` |
| Refund program with tariffs hard-coded | 54/84: rejected | development check |
| Sandbox escapes (`constructor`, `a.b`, non-integer results) | refused | `test_world.mjs` |
| Competent reader plus Forge over 40 days | all 3 skills admitted, every skill-route answer correct, perception 1.0 | `test_world.mjs` |
| Systematic misreading of one field | every error attributed to reading, exemplars stored | `test_world.mjs` |
| Discovery engine on null data | a registration in 2 of 200 worlds (350–363 tests each), both near q = 0.10 | `test_world.mjs` |
| Planted Odia `hours_before` blind spot over 150 days | registered, 6+ controlled trials, confirmed on post-registration data | `test_world.mjs` |
| Two planted blind spots plus 8% random misreads, 160 days | both found and confirmed (6/6 discordant pairs, p = 0.016); skill route beats model alone for all 3 tasks; replication 5/5 | local preview |
| Policy shocks | both towns change rules on the same day; welfare gap opens only through errors | `test_world.mjs` |
| Probe sets after a clause is published | every set prints it in some worlds and not others; a program that ignores it fails on all 40 seeds tried | `test_world.mjs` |
| Covering probe sets, five programs each wrong in one branch the town's documents rarely or never reach (a slab cap read as a width, a missing tier, `>=` for `>`, a missing minimum, a refund rounded the wrong way) | each rejected on all 40 seeds tried; the reference programs pass every set | `test_world.mjs` |
| Self-designed forms, scripted designer that leaves out two fields | each missing field found by a minimal pair and added; all 3 skills then admitted over the grounded forms | `test_world.mjs` |
| Shadow verification | a memorised tariff that a real-only verifier would admit is caught | `test_world.mjs` |
| A `skills` table from the previous release | the missing columns are added on start | `test_world.mjs` |

**Real models, offline.** [RESULTS.md](RESULTS.md) runs Qwen2.5 models from 1.5B to 14B on a CPU, and Nemotron 3 Ultra through OpenRouter, through the same code, with every call in a committed transcript. The first real run made Forge prompt v2 necessary. In the Forge ablation the counterfactual verifier mattered only in a band of competence. Below 7B the models could not write the arithmetic, so it had nothing to reject. The 7B's bill programs read the second slab's cap as a width, which the current tariff never shows, and counterfactual verification admitted half as many of them (3 against 6). The 14B wrote the slabs right, so the two verifiers agreed again, and could not write a refund. Nemotron 3 Ultra's refund programs were wrong in branches that rewritten worlds reach unreliably or almost never, and both verifiers usually admitted them. No admitted program hard-coded a tariff. The rest of the loop was run at 3B. It designs forms that parse and grounds most of their fields, but does not add the field a minimal pair points at. It reads clean documents with 98% field accuracy and loses about one field in twenty-five to document mess. Neither reuse nor starting over handled a new document type or a new clause. Run as deployed for 20 simulated days, the whole system worked without a fault and learned nothing: 0 of 33 answers right, and no form passed its minimal pair, so the Forge never ran. The runs also exposed six engine faults, now fixed. Three of them were branches of the printed rules that probe sets reached only by chance, found by the 7B model and by Nemotron.

**Baseline that motivated this work.** On the previous live epoch, the 8B model reasoning free-form solved 12 of 47 regular documents (25%) and 0 of 11 electricity bills. It invented a refund for 5 of 7 nonexistent tickets. Memory context helped 2 cases and harmed 2 of 16. Three answers were cut off by a 500-token limit while the log said they were not.

## 6. What would count as success live

The How it learns page groups matched skill and standalone answers by task, actual model and elapsed days 1–45, 46–90 and 91+ after the first skill admission. Revisions keep the original clock. The query spans the epoch, excludes missing-ticket traps, outages and mixed-model pairs, and includes wrong answers. These are descriptive comparisons because case difficulty can vary over time.

- The skill route's accuracy on paired documents exceeds the model-alone accuracy, with the architecture hypotheses confirmed by the lab rather than asserted by me.
- Accuracy does not drop after policy shocks on the skill route, while free-form accuracy does. The `shock:skill` hypothesis should stay unregistered or be refuted.
- The residual error mass moves from reasoning to reading, and confirmed reading blind spots name specific scripts and fields that a model provider could act on.
- The replication rate is reported whatever it turns out to be.

## 7. Limitations

- **Synthetic documents.** Documents are rendered from templates as text, not scanned. `noise.js` adds OCR-like confusions, distractors and layout changes, but real Indian paperwork also means photos, handwriting and stamps, so reading here is still easier.
- **Narrow programs.** The tasks have known arithmetic structure, so the Forge succeeding here says nothing about open-ended program synthesis.
- **Oracle grounding.** Self-designed forms are grounded against the simulator's record of each document, and sufficiency is tested on counterfactual documents only a simulator can print. Without them, a deployment would need a few labelled documents and a way to generate variations.
- **Weak baseline.** "Model alone" is the same model without skills or context, not a state-of-the-art system.
- **Fixed hypothesis space.** The lab only discovers what its seven families can express. Tests assume independent observations, but documents share residents, days and templates, so p-values are approximate. Confirmation samples are small (6–30), so power is limited and moderate effects may remain inconclusive.
- **Imperfect control.** The experiment varies the script but also the language's words and tokenisation. "Script" means the whole rendering, not glyphs alone.
- **Unmeasured cost.** Calls to the 70B model are slower and more expensive than to the 8B one, and the cost/accuracy trade-off has not yet been measured live.
- **Limited evidence.** Five models ran the synthesis comparison. The archived full-system run used one 3B model and just 20 days. It predates the new settlement and household rules.
- **Simulated stakes.** All people and consequences are simulated.

## 8. Next steps

- **Evaluate targeted examples.** The Reader prioritises examples for confirmed blind spots within a language. Measure the effect against ordinary examples.
- **Scheduled ablations.** Use alternating weeks with `FORGE_ROUNDS=0` and `EXPERIMENTS=0`, with the lab testing the difference.
- **Ground forms without the simulator.** Replace the record with a handful of labelled documents and agreement between independent reads, then measure how much worse grounding gets.
- **Read pictures, not text.** Render documents as images with realistic scanning damage and read them with a vision model.
- **Head-to-head models.** Run several models on identical documents and give each its own Discovery board.

## References

- Benjamini, Y. and Hochberg, Y. (1995). Controlling the false discovery rate. *JRSS B*.
- Ellis, K. et al. (2021). DreamCoder: bootstrapping inductive program synthesis with wake-sleep library learning. *PLDI*.
- Grand, G. et al. (2023). LILO: learning interpretable libraries by compressing and documenting code. *arXiv:2310.19791*.
- Solar-Lezama, A. et al. (2006). Combinatorial sketching for finite programs. *ASPLOS*.
- Wang, G. et al. (2023). Voyager: an open-ended embodied agent with large language models. *arXiv:2305.16291*.
