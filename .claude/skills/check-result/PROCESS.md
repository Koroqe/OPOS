---
process_name: check-result
owner: coo
collaborators: [result-checker, chief-of-staff]
executor: result-checker
checker: n/a (this process IS the checker)
decision_classes: [R0]
inputs: [claim, produced_by, risk, phase, pointers, open_questions]
success_criteria:
  - "The verdict was produced by a result-checker instance separate from the maker"
  - "At least one method differs from how the maker produced the result; R2 uses at least two methods"
  - "Every R2 action has a plan-phase PASS before it and a result-phase verdict after it; a result FAIL triggered the rollback"
  - "Verdict, methods and evidence are recorded where the result is reported (issue comment or task report), as pointers — no client data, correspondence or personal data"
slo: 15 min
version: 0.2.1
---

# check-result

## Narrative

The operational form of §4 of `company/policies/autonomy-and-decision-rights.md`. Agents may take R2
actions and close work on their own only because an independent checker stands between the maker and
the world. The costliest agent mistakes are confident false claims — "fixed" established by reading code
while the live system still fails, "not signed" inferred from a missing local copy. This process is the
structural answer: the maker never certifies its own result.

## Pre-conditions

- The claim is one falsifiable sentence.
- The maker states how it produced the result (`produced_by`).
- The class of the dependent action is known (R0..R3), classified by the acting agent under the policy's
  §1 rules. A class projected by dispatch or written in a triage or plan is a hint, never a reason to go
  lower.
- For R2: a plan exists — what changes, how it is rolled back, how the result will be verified.

## Steps

1. **Maker — frame the claim.** Rewrite "done / works / fixed" into what an outsider could observe
   ("GET https://example.com/ returns 200 and contains 'Y'"). Name the dependent action and its class.
   When the check is of what a document states, the claim points to or quotes the document's own sentence
   and adds nothing to it. Point, do not quote, when that sentence holds client, personal or deal data:
   the claim line is copied into the record. A claim about the document itself (complete, nothing material omitted, matches
   its source) stays a counted claim and is framed as one. Anything else the maker wants answered goes in
   as a separate entry of `open_questions`: the checker reports on it, and it does not count toward the
   verdict.
2. **Maker — spawn the checker.** `Task(subagent_type: result-checker)` with `claim`, `produced_by`,
   `risk`, `phase` (`plan` | `result`), `open_questions` (only if there are any) and pointers — to the
   subject and to every source the claim rests on, including older documents the maker cited. The checker re-establishes a premise taken
   from a cited source where the fact lives; the source is not evidence, and its other content is
   not part of the claim. For R2 ask for at least two independent methods; honour a higher number
   from the calling process's `checker:` field.
3. **Checker — verify** per its agent definition. `phase: plan` — is the class right (a secret, an
   access change, a schedule, client-data deletion or weakening a safeguard is R3, whatever the plan
   says), is the rollback real, would the planned verification catch a failure? `phase: result` — the
   live system / primary source / recomputation; different from the maker; looking for the failure;
   read-only.
4. **Maker — act on the verdict.**
   - `PASS` on the plan → the R2 action may proceed. `PASS` on the result → the result may be reported
     as done. The report names the method.
   - `FAIL` on the plan → do not proceed; fix the plan or re-classify. `FAIL` on the result of an action
     already taken → **roll back per the plan**, then fix and return to step 2, or report the true state
     the checker stated.
   - **A subject of several files, or a second result FAIL.** When the subject is more than one file,
     the fix includes a search of every file for each statement it changed (an older wording of a
     corrected rule tends to survive in another file), and the re-check brief lists the searches run.
     From the second result FAIL on the same subject, the brief asks the checker to mark each failure
     `blocking` (it would change the decision the subject serves) or `non-blocking`. When only
     non-blocking failures remain, the maker may stop looping and report the true state to the
     decision holder with those failures listed; the subject is not reported as done. This never replaces
     the rollback: an R2 action whose result FAILed is rolled back first, per its plan. A subject that
     states one rule in many places keeps failing on the copies: state each rule once and refer to it.
   - `UNVERIFIABLE` → treat the action one class higher (R2 → R3: a human decides). If the cause is
     missing access, file or increment a `kind: resource-gap` backlog item.
   - **A FAIL the maker believes is wrong** is not argued past: the maker does not reword the claim,
     narrow the brief or spawn more checkers until one passes. It puts the claim, the verdict and its
     own reason to the human who holds the decision, in one question. Only that human may go ahead
     despite the FAIL (the decision is then theirs, as at R3); the history entry of step 5 records
     `overridden: <who> — <pointer to their words>`, and `review-history` counts these.
5. **Maker — record.** The checker is read-only and writes nothing, so the maker (the session that
   spawned it) writes both records from the returned verdict. The verdict block goes in the issue
   comment or task report; a history entry goes in this skill's `history/` (`actor:` names the checker
   and the body says who wrote the entry; `outcome: success` means the check ran, whatever the verdict;
   the verdict goes in the body). Evidence is recorded as **pointers** — a path, a hash, a query, a URL,
   a command — never client figures, correspondence, personal data or confidential deal data.
   Any later note that reports the check (a corrections log, a summary line, a status update) quotes
   the verdict's own `VERDICT`, `claim` and `methods` lines instead of restating them, and copies any
   limit stated in `notes`: a paraphrase tends to come out wider than the verdict.
6. **Hand to the human where it matters.** For client, money and document classes, the PASS is evidence
   for the human who set the task, not a replacement of their check: name that human in the report.

## Done when

- A verdict exists from a separate checker instance, with methods and evidence.
- The dependent action followed the verdict (it proceeded only on a plan PASS; it was rolled back on a
  result FAIL).

## Verification

This process is itself the verification step. Its own quality is checked by `review-history`: a PASS
later contradicted by reality is filed as a `kind: lesson` item with `mistake_class: checker-false-pass`,
and the method that missed it is added to the checker's method rules.

## Rollback

Nothing to roll back in this process — the checker never writes to the subject. An R2 action whose
result FAILs is rolled back by the maker per the plan checked in `phase: plan`, through that action's own
process. A one-shot access scope that was used and then revoked is confirmed revoked by a checker run
from another session.

## History

Run records live in `./history/` — one file per run, `YYYY-MM-DD-<run-id>.md`, schema per `.claude/CLAUDE.md`.
