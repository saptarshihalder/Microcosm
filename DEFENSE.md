# Defending the design

The questions a careful reviewer will ask, with short answers and the code that backs each one. Where the honest answer is "this is a weakness", it says so.

## The claim

**What is the one claim?** An LLM that never updates its weights can still learn durably on the job if what it learns is a library of small programs, and if a program enters that library only after an adversarial verifier has failed to break it. The rest of the system exists to test that claim honestly: a simulated town that changes its rules, a paired baseline, and a lab that pre-registers what it finds about the learner.

**Why a simulation, not real paperwork?** The simulator gives three things real data cannot: the true answer to every case, the ability to print the same case under different rules (counterfactual worlds) or in a different script (controlled experiments), and consequences that compound for residents over months. The cost is realism, which `noise.js` only partly pays back (see "Limits").

## Verification

**Why do counterfactual worlds stop memorisation?** A program that contains a tariff as a literal (`units * 5`) is right only in worlds where that tariff happens to equal the literal. Admission checks 42 cases from three worlds whose tariffs were redrawn at random (`mutateRules` in `brain.js`). For the literal to survive, all three worlds would have to redraw that tariff to the value it hard-codes. A parameter drawn from m values does that with chance (1/m)³: 1 in 8 for the sleeper fare per km, which takes only two values, 1 in 27 for the three-valued last refund tier, and under 1 in 700 for parameters with nine or more values, such as the fixed charge. A program that memorises several tariffs has to get lucky on all of them at once. Ordinary regression tests cannot see this failure: every replayed case was priced under the current tariff, so the memorised program passes them all. This is metamorphic testing (Chen et al., 1998) used as an admission gate: change an input the answer should depend on, and check that the program notices.

**What can it not catch?**
- A program that is wrong only on inputs no probe set produces. Every rewritten world now crosses each printed threshold and lands exactly on it (`THRESHOLDS` in `brain.js`), enters each branch that a minimum decides (`MINIMUMS`) and reaches a fraction of a rupee where the direction of rounding decides (`ROUNDINGS`), but a combination of inputs that no single rule names can still go unseen. Two of the models in the offline ablation found such branches, so this list is not finished.
- A program that reads the right fields but combines them wrongly in a way that happens to agree on all 84 probes.
- Clauses the town has never printed. The verifier tests the structure it knows; a new clause is caught later, when the first document carrying it is answered wrongly, and the Forge then revises the skill.
- Reading errors. Verification uses the true field values. A live answer is only as good as the Reader's copy, which is why errors are attributed to reading or reasoning separately.
- Anything missing from the probe sets themselves. Until the transfer experiment exposed it, about one probe set in eight held no document with a published clause and so admitted a program that ignores it. Until the 7B model exposed it, no current-tariff bill reached the third slab, and counterfactual sets reached it only by chance. Until Nemotron 3 Ultra exposed them, a probe set held a refund where the flat cancellation charge beats the percentage only by chance (41 sets in 300 held none), and one where rounding the refund instead of the deduction changes the answer only by chance (273 sets in 300 held none) (RESULTS.md, "Six engine faults the runs exposed"). All four are fixed and tested; the general lesson is that a verifier is only as good as what it contains.

**What exactly does "no forgetting by construction" guarantee?** Each skill version stores the seeds of every probe set it passed, and a successor must pass all of them, regenerated, plus up to 150 replayed real cases (`learn` in `worker.js`, `probeSet` and `verify` in `brain.js`). So inside the distribution of those probe sets a successor is never worse than its predecessor. Nothing is guaranteed outside it. Forms only grow, so a skill written against an earlier form keeps running when fields are added; documents that never printed a new clause read 0 for it.

**Does the counterfactual verifier matter in practice?** Somewhat, and less than coverage does. In the offline ablation (RESULTS.md, section 2) it made a difference only for a model that writes working arithmetic but misreads a rule. Qwen2.5-7B read the second slab's cap as a width, which no current-tariff bill can show: real-only verification admitted that program in 6 of 8 episodes, the counterfactual verifier in 3, rejecting it exactly when a rewritten world pushed a bill past the cap. Nemotron 3 Ultra's refund programs all rounded the wrong way, and some also left out the flat-charge minimum, in branches that rewritten worlds reach unreliably or almost never; the counterfactual verifier caught the missing minimum in one of the two episodes that had it, and the rounding in none of three. Qwen2.5-14B wrote the slabs right, so the two verifiers agreed again. No model hard-coded a tariff, the failure the verifier was designed for. The failures that did appear harm a resident in the same way: right on every document printed so far, wrong after a rule changes. What caught all of them is the covering verifier, which steers rewritten worlds into every branch of the printed rules. So random counterfactual worlds are a cheap, weak filter, and branch coverage does the work, from a list of branches written by hand that each larger model has extended. The paired evidence is thin: with three discordant episodes, the best attainable McNemar p is 0.25.

## Self-designed forms

**How can a field be "grounded" without a hand-written schema?** The model names the values a clerk must copy. Over several reads, the values the Reader copied for a field are matched against every place in the simulator's record of the document. A field is grounded when one place explains at least 75% of at least 3 reads (`schema.js` `ground`). Refuting a field takes 8 reads, so one script the Reader stumbles on cannot sink a field the form needs. Before that change, a Reader that misread one script got the meter reading refuted after four reads, and because a form whose fields all have a verdict is no longer read, the verdict was never revisited (RESULTS.md, "Six engine faults the runs exposed").

**Isn't that cheating? The simulator's record is an oracle.** Yes, and this is the most important limit of the forms result. Grounding needs a source of truth for a few documents. In a real deployment that would be a small set of documents labelled by a person, or agreement between independent reads. Sufficiency needs counterfactual documents, which need a generator. So the result is "a model can design its own form, given a document generator and a few labels", not "from raw documents alone".

**What is a minimal pair, and why is it the right check?** Two documents that agree on every grounded field but have different correct answers. If such a pair exists, no program over the form can be right on both, so the form is provably missing something (`minimalPair`). The pair also says what is missing: the printed line that differs. This is counterexample-guided abstraction refinement (Clarke et al., 2000) with the form as the abstraction: a counterexample shows the abstraction is too coarse and points at the refinement.

## Statistics

**Why a one-sided Fisher exact test?** Every mined hypothesis is directional ("more often in Odia"), and the counts are small, often single digits in a cell, where chi-square approximations are unreliable. Fisher's test is exact for 2×2 tables at any size. It is also conservative with discrete data, which lowers the realised false-positive rate below the nominal one.

**Why a sign test on discordant pairs?** Paired designs (the same document read by the skill route and by the model alone; the same case in two scripts) produce four outcomes per pair. Pairs where both arms agree say nothing about which arm is better, so the test conditions on the discordant pairs and asks whether wins outnumber losses. That is the exact McNemar test (McNemar, 1947): one-sided in the lab, whose hypotheses are directional, and two-sided in the offline experiments, which compare arms without a predicted direction.

**Why Benjamini–Hochberg at q < 0.10, and then a second test?** Exploration tests about 350 candidates a day. BH controls the expected share of false registrations among registrations. The q-values only choose what to register; nothing is concluded from them. Each registered hypothesis is then decided once, at α = 0.05, on observations dated after its registration, with a sample size fixed at registration: 8 to 30 new observations in the suspect group for Fisher hypotheses, 6 to 20 new discordant pairs for sign-test ones, and 6 discordant pairs for controlled experiments (`lab.js`). There is no optional stopping. Eligibility for the BH step depends only on sample size (at least 8 per group, or 8 pairs), so no test is dropped after its p-value is seen.

**Is BH valid when the tests are dependent?** BH holds under independence and under positive regression dependence. These tests overlap heavily in data and are mostly positively dependent, so BH is plausible but not guaranteed. Benjamini–Yekutieli (2001) is valid under any dependence and is the conservative alternative. The pure-noise check (a registration in 2 of 200 null worlds of about 360 tests each, both with q just under 0.10) is evidence that the realised rate is low here, not a proof. It replaces a smaller check (0 of 40 worlds) that was never committed and so could not be reproduced.

**What breaks the independence assumption?** Documents share residents, days, templates and tariffs, and the model is deterministic at temperature 0, so two documents from the same template can fail together. The p-values are therefore approximate and probably too small. Controlled experiments reduce this: each trial uses a fresh case, and the two arms of a pair differ only in the script or the one kind of mess. A cluster-robust or permutation test by day and resident would be the next step; it is not implemented.

**How much power do the experiments have?** Little, by design. A controlled experiment is decided at 6 discordant pairs, so only a 6-to-0 split confirms (p = 1/64 = 0.016); 5-to-1 gives p = 0.109 and is refuted. Only large effects are confirmed, and moderate real effects will often be marked refuted (type II errors). An experiment that reaches 40 trials without 6 discordant pairs is also marked refuted, which strictly means "not supported", not "shown false". The board reports refuted findings openly for this reason.

**Is the family-wise error across many confirmations controlled?** No. Each confirmation controls its own error at 5%; over many confirmations some will be false. Instead of hiding that, the lab publishes its replication rate (confirmed ÷ decided), which measures how often its own exploration survives a fresh test.

## Baselines and consequences

**Why a paired baseline rather than a separate control group?** Documents vary a lot in difficulty. Answering the same document with the model alone removes that variance from the comparison, so far fewer documents are needed than with independent samples.

**Isn't "the same model alone" a weak baseline?** Yes. It is the right control for the claim (what does the library add to this model?), not a claim about the state of the art. A stronger comparison would be another model, or the same model with retrieval over past cases, on identical documents.

**Why a reference town?** Consequences depend on the order of errors: a docked wage today changes what a household can buy next week. A second town with the same residents, weather, prices and rule changes that receives the correct answer to every case is the counterfactual. The welfare gap between the two towns is the cost of the AI's errors and nothing else.

## Novelty

**Isn't this just CEGIS, DreamCoder or Voyager?** It borrows from all three.
- Counterexample-guided synthesis (Solar-Lezama et al., 2006) supplies the proposer-and-verifier loop, here with an LLM proposing.
- Library learning (DreamCoder, Ellis et al., 2021; LILO, Grand et al., 2023) and Voyager's skill library (Wang et al., 2023) supply the idea of programs as accumulated knowledge.
- Program-aided reasoning (PAL, Gao et al., 2023) supplies "let the model write the arithmetic".

What is different is the combination and the setting. Admission is gated by verification against rewritten worlds, which targets specification gaming (Krakovna et al., 2020) rather than only execution success. Forms are checked by grounding and counterfactual minimal pairs. The environment changes its rules and structure under the learner. And a lab studies the learner with pre-registered, controlled experiments. None of the individual pieces is new; the contribution is an end-to-end testbed in which these claims can be measured.

## What would falsify the claims

- The lab refutes the route hypotheses live: on the same documents, the skill route does not beat the same model alone.
- Across models, the counterfactual verifier never rejects a program the real-only verifier admits. It would then be unnecessary, however sound the argument for it.
- Self-designed forms never reach sufficiency even with a 70B model, so skills never form without a human schema.
- After a structural rule change, revising the old skill is no faster than starting over (RESULTS.md, section 4).

## Limits

- **Synthetic documents.** `noise.js` adds scanner confusions, distractor numbers, mixed numerals, reordered fields and more, but the documents are still text, not scanned images. Real Indic document AI involves photos, layout and handwriting.
- **Narrow programs.** The tasks have known arithmetic structure. Success here says little about open-ended synthesis.
- **Small offline models.** The offline evidence comes from 1.5B and 3B models on a CPU. The live system uses a 70B model, whose results accumulate on the observatory.
- **Oracle grounding.** See "Self-designed forms" above.

## References

- Benjamini, Y. and Hochberg, Y. (1995). Controlling the false discovery rate. *JRSS B*.
- Benjamini, Y. and Yekutieli, D. (2001). The control of the false discovery rate in multiple testing under dependency. *Annals of Statistics*.
- Chen, T. Y., Cheung, S. C. and Yiu, S. M. (1998). Metamorphic testing: a new approach for generating next test cases. Technical report HKUST-CS98-01.
- Clarke, E., Grumberg, O., Jha, S., Lu, Y. and Veith, H. (2000). Counterexample-guided abstraction refinement. *CAV*.
- Ellis, K. et al. (2021). DreamCoder: bootstrapping inductive program synthesis with wake-sleep library learning. *PLDI*.
- Gao, L. et al. (2023). PAL: program-aided language models. *ICML*.
- Grand, G. et al. (2023). LILO: learning interpretable libraries by compressing and documenting code. *arXiv:2310.19791*.
- Krakovna, V. et al. (2020). Specification gaming: the flip side of AI ingenuity. DeepMind blog.
- McNemar, Q. (1947). Note on the sampling error of the difference between correlated proportions or percentages. *Psychometrika*.
- Solar-Lezama, A. et al. (2006). Combinatorial sketching for finite programs. *ASPLOS*.
- Wang, G. et al. (2023). Voyager: an open-ended embodied agent with large language models. *arXiv:2305.16291*.
