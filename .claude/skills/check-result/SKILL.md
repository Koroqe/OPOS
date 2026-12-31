---
name: check-result
description: Maker/checker gate. For an R2 action, a plan check before it (what changes, rollback, how the result will be verified) and a result check after it; for any "done" above R0, a result check. The result-checker agent re-establishes the claim by a different method (live system, primary source, recomputation) and returns PASS / FAIL / UNVERIFIABLE with evidence recorded as pointers. The verdict, not the maker's word, is what gets reported and what unlocks the R2 action.
version: 0.2.0
tags: [operations, verification, maker-checker, autonomy]
owner_agent: coo
tools: ["Read", "Grep", "Glob", "Bash", "Task", "Write"]
---

# check-result

Follow [`PROCESS.md`](PROCESS.md) (authoritative). Quick facts:

- **Caller** = the maker (any agent, or the steward). **Checker** = a fresh `result-checker` subagent via
  `Task` (`subagent_type: result-checker`), never the maker's own context.
- **Write the claim as one falsifiable sentence** and say how you produced it, so the checker can pick a
  different method. Vague claims ("it works") are rejected — rewrite them first.
- **Point the checker to every source the claim rests on**, including older documents the maker
  cited: an inherited premise can be stale while the new text is right. The checker re-establishes
  that premise where the fact lives; the cited source is not evidence, and its other content is not
  part of the claim.
- **Independent methods by risk**: R0 — none required; R1 "done" — 1; R2 — at least 2; negative claims
  about documents, money or obligations — every system the fact could live in, plus a behavioural check;
  external facts — sources of different types. A process may raise these numbers in its `checker:` field.
- **R2 = two checks.** `phase: plan` before the action (what changes, how to roll back, how the result
  will be verified) and `phase: result` after it. A result FAIL → roll back per the plan.
- **Only PASS unlocks.** FAIL → fix and re-check, or report the true state. UNVERIFIABLE → the action
  stays one class higher (R2 is handled as R3) and missing access is filed as a `kind: resource-gap`.
- **Several files, or a second FAIL.** Fixing a multi-file subject includes a search of every file for
  each changed statement; the re-check brief lists those searches. From the second result FAIL, ask the
  checker to mark each failure `blocking` or `non-blocking`; with only non-blocking ones left, report the
  true state to the decision holder (failures listed) instead of looping. This never replaces the rollback:
  an R2 action whose result FAILed is rolled back first, per its plan. State each rule once.
- **The checker never lowers a class.** If the claim or plan shows an action of a higher class than the
  maker assumed (e.g. writing a secret, changing access or a schedule, weakening a safeguard — always R3),
  the verdict is FAIL.
- **Evidence as pointers** (path, hash, query, URL, command) — never client figures, correspondence or
  personal data copied into an issue or chat.
- **A PASS is evidence for the responsible human, not a replacement of their check** for client, money
  and document classes.
- **Report the verdict with its method** in the issue comment or task report ("verified: <method>, PASS").
- Every run gets a `history/YYYY-MM-DD-<run-id>.md` entry, written by the caller from the checker's
  verdict — the checker is read-only and cannot write it.

Policy: [`company/policies/autonomy-and-decision-rights.md`](../../../company/policies/autonomy-and-decision-rights.md) §4.
