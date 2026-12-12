# Results with real models

*Offline experiments, December 2026. Two small open models, Qwen2.5-3B-Instruct and Qwen2.5-Coder-1.5B-Instruct (Q4_K_M, greedy decoding, four CPU threads), run through the same learning code the live system uses. `node experiments/report.mjs` prints every number below from `results/*.json`, and each result file can be recomputed from its transcript without a model ([experiments/README.md](experiments/README.md)). Intervals are 95% Wilson intervals; paired comparisons use exact McNemar or sign tests on discordant pairs.*

## Summary

*In progress: the summary follows once the end-to-end run in section 6 finishes.*

## 1. The first real run, and why the Forge prompt changed

Before any real model had touched the system, every Forge result came from a scripted proposer. The first real run, Qwen2.5-Coder-1.5B under the original prompt, produced 28 proposals (24 for the electricity bill, 4 for the refund). Counted with the engine's own extractor and parser (`node experiments/pilot/count.mjs`):

| Failure | Proposals |
| --- | --- |
| No program in the reply | 1 of 28 |
| Program parses | **0 of 27** |
| Uses `print` or `return` | 27 of 27 |
| Rebinds an input to a constant (`let units = 198;`) | 27 of 27 |
| Uses braces | 19 of 27 |
| Uses `if` or `else` | 19 of 27 |

The rebinding is the instructive failure. Copying every input from one solved example turns the program into a constant that is right on that example and nowhere else, which is memorisation in its purest form. The changes it prompted are all in `brain.js`:

- **Prompt v2** spells out the language, shows its syntax on an unrelated task (a parking fee) and says inputs are read-only.
- **The verifier rejects a rebinding** with a message naming the field, so the next round gets usable feedback, and compile errors name the foreign construct (`foreign()`).
- **A mechanical repair** deletes statements that rebind an input to a constant before verification, so the program reads the real input. The verifier still decides whether the result is right.

The same 1.5B model under prompt v2 (its 60 proposals in the ablation of section 2) stopped rebinding inputs: 2 of 48 programs, down from 27 of 27. Programs that parse rose from 0 of 27 to 30 of 48, but that rise is not what it looks like. Every one of the 30 reused the prompt's syntax example, the parking fee. Twenty refund programs copied it verbatim; ten passbook programs computed the balance correctly, then passed it through the example's last two lines (`max(0, balance - free_hours)`, then `min(daily_cap, ...)`). The verifier rejected each for an unknown field. The model's own attempts, eight electricity-bill programs (four with the whole tariff hard-coded), still did not parse.

Qwen2.5-3B under prompt v2 never copied the example. 50 of its 87 proposals parsed (57%, CI 47–67%), all genuine attempts; 19 still rebound an input (22%, CI 14–32%), and the repair rescued 15 of them.

## 2. Does counterfactual verification matter?

`forge_ablation.mjs`. In each episode the model proposes a program from seven solved examples, all priced under the current tariff. Two verifiers judge the same proposals: **real-only** (40 replayed and 42 fresh cases, all under the current tariff, which is what an ordinary regression suite checks) and **counterfactual** (the same 82 cases plus 42 from worlds with rewritten tariffs). Admitted programs are scored on held-out worlds, including rewritten ones that stand in for a policy shock neither verifier has seen.

**Qwen2.5-3B, 8 episodes per task:**

| Task | Admitted, real-only | Admitted, counterfactual | Silent failures (admitted, then wrong after a shock) |
| --- | --- | --- | --- |
| Electricity bill | 0/8 (CI 0–32%) | 0/8 (CI 0–32%) | 0 / 0 |
| Railway refund | 0/8 (CI 0–32%) | 0/8 (CI 0–32%) | 0 / 0 |
| Passbook | 7/8 (88%, CI 53–98%) | 7/8 (88%, CI 53–98%) | 0 / 0 |
| All | 7/24 (29%, CI 15–49%) | 7/24 (29%, CI 15–49%) | 0 / 0 |

The two verifiers never disagreed (McNemar p = 1). Every program admitted under either was right on 100% of held-out current and rewritten worlds. All 7 proposals that passed the real-only check were passbook programs, and none had memorised anything (0 of 7, CI 0–35%). Five electricity-bill proposals did contain a tariff as a literal (the slab cap of 100), but all five also rebound inputs and computed the wrong thing, so they failed the real-only check as well.

**What this shows.** At 3B the counterfactual verifier is not yet doing work: the model fails at writing a correct formula long before it could be tempted to hard-code one. The passbook (opening balance plus credits minus debits) is within reach; bills and refunds, with slabs and tiers, are not. The experiment needs a proposer competent enough to write working arithmetic and lazy enough to memorise, which is a question for larger models and for the live 70B run, whose shadow verification counts exactly these cases. This is a null result, reported as one.

**Qwen2.5-Coder-1.5B, 4 episodes per task:** nothing was admitted under either verifier (0 of 12, CI 0–24%), and none of its 48 programs passed even the real-only check. The literal counter flags 24 of them, but 20 of those flags are the 60 in the copied example's `minutes / 60`, which happens to equal the first cancellation tier (60 hours). The other 4 are the bill programs that hard-coded the whole tariff, and none of them parsed. So the smaller model did try to memorise, but could not write a program that runs, and neither verifier had anything to judge.

## 3. Self-designed forms

`induction.mjs`. For each document type the model sees three solved documents and designs its own form. The Reader, the same model, fills it in on four more documents. Grounding matches what it copied to the simulator's record, a counterfactual minimal pair tests whether the form is sufficient, and each pair found is shown to the model, which may revise the form twice. The Forge then writes a program over the grounded fields. **Qwen2.5-3B, one episode per task:**

| Task | Fields | Grounded | Revisions | Sufficient? The value it missed | Skill |
| --- | --- | --- | --- | --- | --- |
| Railway refund | 9 | 9 | 0 | No: the requested and printed PNR (the missing-ticket check). Shown the pair, it added no field. | No |
| Electricity bill | 9 | 8 | 0 | No: the payment day the question asks about (the late fee). Shown the pair, it added no field. | No |
| Passbook | 10 | 3 | 2 | No: the transactions. It added one field per transaction of one document (`day_31_patra`...) instead of a list, and none of them could be grounded. | No |
| Water bill | 9 | 4 | 2 | No: the slab boundaries. It also asked for a computed value ("sewage charge, 30% of water charge"), which no document prints. | No |

All four forms parsed (4 of 4, CI 51–100%), and the Reader copied grounded fields well: 14 of 16 reads were perfect. None of the forms was sufficient (0 of 4, CI 0–49%), and no skill followed. Over three rounds per task, the Forge's programs either did not parse, were missing from the reply, or parsed and passed none of the 84 checks, even over grounded fields.

This run predates the rule that refuting a field takes eight reads. Under the old rule the 13 fields that could not be grounded were refuted after four reads; the result file was recomputed from the transcript under the current rule, which leaves them pending and changes nothing else.

**What this shows.** The checks behave as designed with a real model. Grounding confirmed none of the fields that named one document's particular transactions or a value that has to be computed: for each of them, no place in the record explained three of the four values the Reader copied. Each minimal pair pointed at exactly the value that decides the answer. What a 3B model lacks is the step after the counterexample: it is shown two documents that differ only in a PNR, or a payment day, and get different answers, and it does not add a field for that value. Abstracting a field from a counterexample is the capability the 70B run will test.

## 4. Continual learning: a new document type and a new clause

`transfer.mjs`. Two kinds of change, six episodes each, with both arms paired by seed and judged by the same verifier. **A new document type**: the water bill arrives, and the Forge writes its first program either from scratch or with the library of verified programs it already has (the electricity bill, whose slabs work the same way, among them). **A new clause**: refunds start deducting a clerkage charge per passenger, and the Forge writes a program either from scratch or by revising the old one. The verifier holds old documents without the clause and new ones with it. **Qwen2.5-3B:**

| Change | From scratch | Reusing what it knows | Best program (checks passed), scratch / reuse |
| --- | --- | --- | --- |
| A new document type, the water bill | 0/6 (CI 0–39%) | 0/6 (CI 0–39%) | 18 of 84 / 11 of 84 |
| A new clause, clerkage on refunds | 0/6 (CI 0–39%) | 0/6 (CI 0–39%) | none parsed / 85 of 98 (the old program) |

**Water bill.** Both arms wrote programs that parse, but none came close. In every episode and in both arms, the second round's reply held no program. With the library, first-round programs did slightly better (4 or 5 of 84 checks in four episodes, against 0 of 84 from scratch in all six), the direction reuse should push, but nowhere near a skill.

**Clerkage.** From scratch, the model used the clause in all 18 rounds, but no program parsed: it invented a `field("...")` accessor, or wrote statements after the final expression. Revising the old program, it returned no program in 10 rounds, the old program unchanged in 7, and once a program that changed the last cancellation tier instead. None added the clause. The old program passes 84 or 85 of the 98 checks, failing only the clause documents where the charge changes the answer.

**The first run, and why it was wrong.** The first run reported 2 of 6 for revising and 0 of 6 from scratch on the clause. Both admitted programs were the old program, unchanged, and both came from seeds whose verifier held no document that printed the clause, because probe sets placed clauses by coin flip. That is the third engine fault below. It is fixed, this rerun used the fixed verifier, and the first run's file is kept as `results/transfer-qwen2.5-3b-first-run.json`.

**What this shows.** Neither kind of reuse worked at 3B, so the paired comparison has nothing to compare (McNemar p = 1 for both). The experiment's value so far is the fault it exposed: a verifier that did not contain the change certified a stale program as adapted. The live system measures adaptation time, from each structural change to a verified skill that handles it, on the observatory's continual-learning trail.

## 5. Reading Indian documents

`reading.mjs`. Qwen2.5-3B fills in the electricity-bill form (12 fields) for two bills printed in each of the ten languages, read clean. Then the same two bills in Hindi and Tamil are read once with each of the nine realism operations in `noise.js`, so every messy read is paired with a clean read of the same document. The two bills come from one town on one day and differ only in the meter reading and the customer's name: this measures one bill layout, not the variety of real bills.

**Clean documents.** 98% of fields right on average. Nine languages were read perfectly. In Kannada, on both bills, the model swapped the due day (40) and the day of payment named in the question (30). The two bills share those dates, so that is one confusion seen twice, not two.

**Messy documents.** The clean Hindi and Tamil reads were all perfect, so every error in a messy read is new:

| Operation | Messy reads | Reads with a new error | Fields it broke |
| --- | --- | --- | --- |
| Fields printed in a different order | 4 | 2 | late fee (twice), fixed charge, due day |
| Two fields on one line | 4 | 0 | none |
| Irrelevant numbers (consumer no., helpline) | 4 | 2 | payment day, late fee |
| A hand-corrected figure | 4 | 0 | none |
| Two numeral scripts on one page | 4 | 1 | first slab rate, late fee |
| Indian digit grouping | 0 | | never applied: no amount on these bills reaches ₹1,000 |
| Amounts with paise (50.00) | 4 | 2 | payment day (twice) |
| Rs. or INR instead of ₹ | 4 | 2 | payment day (twice), late fee |
| Scanner confusions (O for 0) | 3 | 2 | payment day (twice) |
| **All** | **31** | **11 (35%, CI 21–53%)** | **15 of 372 fields** |

Field accuracy fell from 100% to 96% (357 of 372). Most broken fields were the payment day, which these bills print only inside the question (7 of 15; in five Hindi reads the model left it out of its reply altogether), or the late fee (5, all in Tamil). Putting two fields on one line or correcting a figure by hand broke nothing.

**What this shows.** Mess costs a 3B Reader about one field in twenty-five, and almost half of that falls on the one value not printed as a labelled amount, the payment day in the question. No single operation is significant, and none could be: with four pairs the smallest possible one-sided sign-test p is 1/16. Pooled, mess added an error in 11 reads and removed one in none (one-sided sign test p < 0.001), but the pairs share four clean reads of two near-identical bills, so they are not independent and that p overstates the evidence. The live lab runs the same paired test on fresh cases (the `noise` family in `lab.js`).

## 6. The whole system, end to end

`endtoend.mjs` runs `worker.js`'s daily cycle unchanged, with the Discovery engine and a SQLite copy of the D1 schema, on the settings in `wrangler.toml`: self-designed forms, document mess at 0.15, counterfactual verification and one Forge round a day. Qwen2.5-3B played every model role for 20 simulated days.

**It ran for 20 days without a fault, and learned nothing.**

| Measure | Result |
| --- | --- |
| Model calls | 91 in 20 days: 57 answers, 28 reads, 6 form designs. One read was cut off at the token limit. 60 minutes of model time. |
| Cases | 33 graded: 17 passbooks, 14 refunds, 2 canary refunds |
| Right answers | 0 of 33 (CI 0–10%) |
| Skills | none admitted; the Forge never ran |
| Lab | nothing registered |

- **Answers.** The prompt asks for concise working and a final `ANSWER:` line. The model wrote only the final line, every time, and every answer was wrong. Over the 31 cases with a numeric answer, the median error was 55% of the true amount, and 4 were within 10%. Both canary refunds ask about a ticket that is not on the document, so the right answer is NONE. The model gave an amount both times.
- **Forms.** The model designed a refund form and a passbook form on the first day each document arrived. The passbook form had one field per printed line (`day_1_withdrawal`, `day_2_deposit`...), so only the opening balance could be grounded. The hand-built form uses two lists instead, credits and debits. The refund form grounded 4 of its 9 fields.
- **The minimal pairs found what was missing, and the model did not use them.** For passbooks, the pair changed one deposit by a rupee (₹450 to ₹451), and the model added `day_9_withdrawal`. For refunds, the pair changed only the ticket's PNR, which makes the answer NONE because the question then asks about another ticket. The model added `cancelation_days`, which was then grounded. Its next revision failed, and the one after that added seven fare and distance fields, but never the PNR. Every form either had fields still waiting for a verdict or failed its minimal pair, so both document types stayed blocked for all 20 days. By design, the Forge does not write a program from a form that cannot determine the answer.
- **The lab registered nothing.** With every answer wrong, no condition did better than another, so there was nothing to find.

**What this shows.** All the machinery ran against a real model for 20 days. Forms were designed, grounded, challenged with minimal pairs and revised; nothing unsafe was admitted; the model used about 4.6 calls a day, inside the deployed budget. At 3B, though, the loop stalls at its first step: designing a form that can determine the answer. The minimal pairs pointed exactly at the missing information (a transaction amount, the PNR), and the model could not act on it.

## Five engine faults the runs exposed

- **Grounding deadlock** (found in the local preview, whose scripted Reader misreads Tamil meter readings 70% of the time). After four reads, `units` was declared ungrounded. A form whose fields all have a verdict stops being read, to save model calls, so that verdict could never be revisited, and without the meter reading no bill program can be right. Grounding still takes 3 agreeing reads, but refuting a field now takes 8. A form with nothing grounded no longer blocks the desk; the minimal pair then asks for the missing field. Forms touched by a structural rule change are read again for ten days.
- **Missing columns in the live database** (found by reading the code against production's schema). The live `skills` table was created by an earlier release without the `form` and `sensitivity` columns, and `CREATE TABLE IF NOT EXISTS` never adds columns. Since a skill is committed in the same D1 batch as the rest of the day, the first day of epoch 5 that admitted a skill would have failed to commit, and so would every retry. The worker now adds missing columns on start, and a test builds the old table and checks the migration.
- **Clauses missing from a verifier** (found by the transfer experiment, section 4). A probe set prints each clause the town has published in some of its rewritten worlds, so that a program must handle documents with and without it. Placement was a coin flip per world, and with three rewritten worlds about one probe set in eight held no document with the clause at all. Such a set admits a program that ignores the clause: over 300 seeds the old placement admitted the refund program without clerkage on 40 and the bill program without the rebate on 42. In the live system the day's own documents and the replay buffer usually include a clause while it is printed. After it is withdrawn they may not, and a withdrawn clause comes back (clerkage returns on day 225). Placement is now fixed: the first and third rewritten worlds print every published clause and the second prints none. Over the same 300 seeds the stale programs are admitted 0 times and the reference programs pass every set.
- **Rule thresholds no document reached** (found by the 7B model in the Forge ablation, section 2). Under the current tariff no bill passes the second slab's cap (0 of 992 current-tariff cases in the ablation's probe and held-out sets), and no refund is cancelled inside the last tier. So a real-only suite cannot tell a program that gets those branches wrong from a right one. Every bill program the 7B model wrote read the second slab's cap as a width, and the counterfactual verifier rejected it only when a rewritten world happened to push a bill past the cap. Over 300 seeds, counterfactual probe sets admitted a program with that error 188 times and a refund program without the last tier 296 times. Each rewritten world now also gets copies of two of its cases moved into every branch and onto every threshold, re-rendered so that the document prints the new value and the simulation prices it (`cover` in `probeSet`). Over the same seeds those two programs, a bill with only two slabs and a refund that writes `>=` for the first tier are rejected every time, and the reference programs pass every set. The live Forge uses it; the ablation's two verifiers keep the old probe sets, so that all models are judged alike, and it records whether the covering verifier would have admitted each program.
- **A minimum that probe sets reached by chance** (found by Nemotron 3 Ultra in the Forge ablation, section 2). In each percentage tier a refund deducts the percentage of the fare or the flat charge, whichever is higher. The flat charge wins only for a cheap ticket, a short journey or a senior's concession: in 300 probe sets, 238 of the 4,180 current-tariff refunds cancelled inside a percentage tier (6%) and 588 of the 4,251 rewritten ones (14%). So 41 of the 300 sets held no such case, and each of them admitted a refund program without the minimum. Nemotron's first refund episode drew such a set: its admitted program left the minimum out, passed the real-only, counterfactual and threshold-covering sets, and was wrong on 7 of 42 held-out rewritten cases. Covering probe sets now also copy two cases per rewritten world into each percentage tier, with the journey cut until the flat charge wins and the refund stays positive, priced as the simulation prices a booking (`MINIMUMS` in `brain.js`). Over the same seeds they admit that program 0 times, and Nemotron's 0 times, and the reference programs pass every set. The ablation's stress set has the same move.

## What these results do not show

- **Anything about large models.** Both models are small, and quantised for a CPU. The live system runs Llama 3.3 70B; its results accumulate on the observatory from the first graded case of epoch 5.
- **That counterfactual verification is unnecessary.** It never had a memorising program to reject: the 3B model failed before it could memorise, and the 1.5B model's hard-coded tariffs did not parse. The null result says nothing about a model that can write the formula.
- **Statistical strength.** Episodes are few (1 to 8 per task and arm), so most intervals are wide, and the null results are compatible with moderate real effects.
- **Realism.** The documents are generated text with added mess, not scans.
