---
process_name: memory
owner: chief-of-staff
collaborators: []
executor: chief-of-staff
checker: "mechanical (counts, paths and scan.sh before every commit) + content (the human reading the run summary)"
decision_classes: [R0, R1]
inputs: [mode, note, session_conversation, repo_activity_since_last_run]
success_criteria:
  - "Every change is inside company/memory/, and the run is one commit `chore(memory): YYYY-MM-DD`; its record is a separate commit under ./history/"
  - "Before the commit, scan.sh exited 0 on the staged diff; a hit or a scan that could not run committed nothing"
  - "Heading, Source and INDEX counts agree, and every slug is unique"
  - "The summary the human was shown is the journal's summary, word for word, and no memory text appeared anywhere else outside company/memory/"
  - "The run record holds counts only; with no proposed delta its status is n/a"
  - "Both leases were released on every exit path"
slo: "10 minutes"
version: 0.1.0
---

# memory

## Narrative

The company OS forgets everything between sessions unless it is written down. Most of what matters
already has a home: a policy, a decision record, a task issue, the knowledge base. What falls between
them is small and costly to lose. It is the preference a human stated once, who decides what, the
gotcha that cost an hour, the correction that should not be needed twice. This process keeps that in
`company/memory/`, in plain entries that each point to their source, so the next session starts from
it instead of asking again.

Two constraints shape it. First, memory is written for the humans: they must be able to read every
entry and correct it, and an agent never uses memory to keep something from them. Second, memory
complements the repository and never replaces it: the source wins.

Memory is also a second copy of what the company has seen, so it is the likeliest place for an
amount, a credential or a customer's words to end up. The never-remember list in the README is the
rule. `scan.sh` is an independent net over the staged diff before every commit, and it fails closed.

## Pre-conditions

- Meant for an interactive session, where a human reads the summary. Where `AskUserQuestion` is
  unavailable (a headless or subagent session), the run still completes and step 11 files a
  `founder-action` issue instead of asking.
- `company/memory/` exists (`init` creates it) and has no uncommitted edits.
- The run starts from the remote default branch: in place only when the session is on the default
  branch with no commits the remote lacks, else in a fresh worktree started from `origin/<default>`.
  The run's branch is always created from `<base>`, the commit step 1 recorded (`origin/<default>` at
  that time), never from whatever is checked out later.
- In place, the default branch fast-forwards cleanly (`git pull --ff-only`); a failed pull stops the
  run. A fresh worktree is already at `origin/<default>` and skips the pull.
- This session holds, or can acquire, `process:memory` and `path:company/memory/**`.

## Steps

Mirrors SKILL.md:

1. Pre-flight: run in place only on the default branch with nothing unpushed, else in a fresh worktree
   from `origin/<default>`; the folder exists and is clean; in place, `git pull --ff-only`. Then print
   `git rev-parse HEAD` and record it as `<base>` in the run's notes (agents keep no shell variables
   between calls).
2. Leases: `process:memory`, then `path:company/memory/**` (with a scope that also covers `./history/`).
   `0` proceed, `9` proceed as before leases existed, `3` bring the checkout up to date and retry (in
   place `git pull --ff-only`; in a fresh worktree `git fetch origin <default>`, then
   `git switch --detach origin/<default>`; either way, record the new HEAD as `<base>`), `2` stop and
   name the holder, anything else stop.
3. Gather the sources since the last run's commit: this session's human statements and decisions;
   commits, run records and task issues in the repository. Never read restricted folders, `.env*`,
   credentials or anything outside the repository. A source that cannot be read is a blind spot.
4. Decide the changes by the README: never-remember first, then written-for-the-humans, then add,
   update or retire.
5. Write the topic files, `INDEX.md` and the journal (summary first).
6. Mechanical checks: paths, counts, unique slugs, journal shape.
7. Stage `company/memory/` and run `scan.sh`. `0` continue; `1` reword and re-scan at most twice, then
   discard and file `kind: lesson` (`memory-scan-hit`); `2` discard.
8. `commit-gate`; check that `git rev-parse HEAD` still equals `<base>`, never `origin/<default>`, which
   every worktree shares and any other session's fetch moves (if not, discard and record a `failure`);
   then commit by path on a branch `memory/YYYY-MM-DD` created from `<base>`
   (`git switch -c memory/YYYY-MM-DD <base>`): `chore(memory): YYYY-MM-DD`.
9. Write and commit the run record (counts only).
10. Check the branch holds only the run's commits (two, or one when step 7 or step 8 skipped the memory
    commit), then land it without force: in place, fast-forward it into the default branch and push; in a fresh
    worktree, `git push origin memory/YYYY-MM-DD:<default>`. A refused push gets one
    `git pull --no-rebase origin <default>`, the count check again (its merge commit is expected) and
    one more push; a merge that stops on a conflict (`git merge --abort`) stops the run, and a second
    refusal stops it with the commits kept locally.
11. Show the human the journal summary word for word, each line on its own `>` quote line, in the
    report shape (the counts in words, how it was checked, the blind spots), ask with `AskUserQuestion`
    whether anything in it is wrong (a correction is typed as the free-text answer; non-interactive: a
    `founder-action` issue), release the leases, and remove a fresh worktree with `worktree-finish.mjs`.

## Verification

- **Mechanical, before every commit:** step 6 and `scan.sh` (step 7). Both are deterministic and
  independent of whoever wrote the entries. A failure stops the commit; it is never waived.
- **Content, after every run:** the human reads the summary. A correction becomes a fix, a
  `kind: lesson` backlog item (`memory-wrong-fact` or `memory-leak`) and a README rule
  (README, "Calibration"). `review-history` counts those lessons like any other `mistake_class`.

## Done when

- The run's memory changes are one pushed commit `chore(memory): YYYY-MM-DD` touching only
  `company/memory/`, or nothing was committed and the record says why.
- The run record exists under `./history/`, with counts only.
- The human was shown the summary and asked, with `AskUserQuestion`, whether anything in it is wrong.
- Both leases were released.

## Decision classes

- **R0:** reading memory and the sources; dry-running the scan.
- **R1:** writing `company/memory/` and committing it inside the session's own lease scope. The steward
  reports it in step 11's reply: the answer (the summary lines and counts), how it was checked, and the
  limitations.
- **R3, never done by this process:** rewriting git history to remove something that reached a pushed
  commit. A human decides it; the process prepares it.

## Fit with the never-automate invariants

- **Scheduling (invariant 3).** This version declares no `schedule`, `runtime`, `non_interactive` or
  `authority`, so it is manual-only and `/schedule-process` has nothing to register. Running it on a
  schedule needs those fields declared in a later version, and a human registering it with
  `/schedule-process`. No run ever creates or changes a routine.
- **Outbound writes (invariant 4).** Memory content never leaves the repository. It is not posted to
  issues, chats, e-mail or any other channel, and never copied into an upstream proposal: those cite
  sources, and `propose-to-core`'s redaction gates apply to them in full. The only place a run's content
  is shown is the session reply to the human who is present.
- **Credentials (invariant 1) and money (invariant 5).** Memory never stores either; see the README's
  never-remember list and the scan.
- **Safeguards (invariant 6).** `scan.sh`, `company/memory/scan-extra.txt` and the
  `OPOS_MEMORY_SCAN_EXTRA` variable are safeguards. A run never edits or weakens them: step 6 fails a
  run that changes `scan-extra.txt`, and a scan hit is reworded, never answered by loosening a pattern.
  Changing any of the three needs a human's explicit approval of that change.

## Rollback

Each run's memory changes are one commit, so rollback is `git revert`:

1. **The latest run:** `git revert --no-edit <hash>`, then push.
2. **Everything since a given run:** revert its commit and every later run commit, newest first, in one
   command.
3. **One older run, keeping the later ones:** by hand from that run's journal (README, "Rollback"),
   committed as `chore(memory): undo YYYY-MM-DD`.
4. **A leak in a pushed commit:** reverting removes it from the tip, not from history. Stop, revert,
   and file a `founder-action` issue for the history rewrite (R3). The issue names the commit and the
   file, never the leaked text.

Run records are separate commits and stay when a run is reverted; they are the audit trail.

## History

Each run appends a record to `./history/` per the schema in `.claude/CLAUDE.md`, with counts only:
entries added, updated, retired and total, and sources read. It never contains an entry's text.
