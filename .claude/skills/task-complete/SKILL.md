---
name: task-complete
description: Post the final report (summary + auto-generated changelog + deliverables) to the active task issue and close it
version: 0.1.0
tags: [meta, framework, task-tracking, github]
owner_agent: chief-of-staff
---

# task-complete

## When to use

At task completion: after the final slice is committed and the work is merge-ready. NOT for partial completion (use `task-update --status blocked` instead).

## Inputs

- `summary` — 2-4 sentence agent-written summary of what shipped and why (required), written in the shape of `.claude/CLAUDE.md` ("Reports to a human follow one shape").
- `since_sha` — git SHA where the task started. If omitted, resolve via the fallback chain below.
- `issue` — optional override; default: read from `<repo-root>/.claude/.current-task`. **As of v0.7.0** `.current-task` is a newline-delimited array of active issues; this skill auto-picks when exactly 1 is active and REQUIRES `--issue` when 2+ are active (see step 3).
- `deliverables` — optional markdown checklist of final deliverables state.

## `since_sha` fallback chain

When `--since_sha` is not passed, resolve in this order:

1. `git rev-parse origin/HEAD 2>/dev/null` — the default branch on the remote (e.g. `origin/main`).
2. If (1) fails: `git rev-parse main 2>/dev/null` — a local `main` branch if it exists.
3. If (2) fails: `git rev-list --max-parents=0 HEAD | head -1` — the first commit reachable on the current branch (works in any single-branch repo).
4. If (3) equals `HEAD` (single-commit branch): empty changelog; post the summary and proceed.

## Steps

1. *(Removed in v0.21.0 — do NOT invoke `check-for-updates`.)* Update checks belong to the SessionStart updater (`shared/scripts/opos-session-update.mjs`), which runs once a day for free. Invoking the skill here cost ~5 model requests per lifecycle call, each re-reading the whole session context. Step numbering is kept so the references below stay valid.
2. Resolve repo root via `git rev-parse --show-toplevel`.
3. **Read `$REPO_ROOT/.claude/.current-task` as a newline-delimited array** of active task issue numbers (v0.7.0 array semantics; v0.6.x single-task content parses as 1-element array — fully backwards-compatible). Apply defensive read-side filtering (drop non-digit lines per Risk 30). Then determine the target issue number:
   - If `--issue <N>` was provided → use it directly.
   - Else if the array has **EXACTLY 1 entry** → use that entry. **This preserves v0.6.x single-task workflow behavior.**
   - Else if the array has **>1 entries** (multi-active parallel-session workflow as of v0.7.0) → ABORT with: `Multiple active tasks: #<comma-list>. Pass --issue <N> to specify which one to complete.`
   - Else (array empty / file absent) → ABORT with: `No active task. Pass --issue <N> explicitly if completing a task you didn't open via task-register on this machine.`
4. Read and validate config.
5. Resolve `since_sha` via the fallback chain above (if not passed).
6. Compute the changelog: `git log <since_sha>..HEAD --oneline --no-merges`. Capture as a bulleted list. **Shared range:** when more than one task was active during the range, or the range holds commits whose `Refs:` trailer names another issue (parallel sessions) or untagged commits from a scheduled run, keep only the commits whose trailer names this issue: `git log <since_sha>..HEAD --oneline --no-merges -E --grep='^Refs:.*#<number>([^0-9]|$)'`. If the filter keeps nothing, list the unfiltered range and say the trailers are missing.
7. Find PR links via `gh issue view <number> --json closedByPullRequestsReferences` — extract URLs and titles from GitHub's native link references (PRs that say "Closes #N" or are otherwise GitHub-linked to the issue). More reliable than title or body search.
8. Scan commits in the range for the `Refs: #<issue>` trailer. Collect commits LACKING the ref. When step 6 filtered a shared range and kept at least one commit, collect only the commits with no issue trailer at all that touch a file those kept commits changed: `git log <since_sha>..HEAD --no-merges --format='%h %s' -E --invert-grep --grep='^Refs:.*#[0-9]' -- <files changed by the step-6 commits>` (never with an empty file list, which would list everything). Another task's or a scheduled run's commits are not this task's missing refs. If any are found, prepare a warning block for the final comment AND print to stdout.
9. Render the final comment: agent summary (verbatim from `--summary`), then changelog bullets (or "_no commits in range_" line), then PR-link section (skip if empty), then deliverables (if provided), then the warning block (if commits missed the ref). **When the warning block has 5 or more missing-ref commits**, wrap the list in a markdown `<details><summary>N commits missing Refs: #<issue></summary>...</details>` block so it doesn't visually dominate the final comment. Threshold (>=5) is intentional — under 5, the inline list is short enough to stay flat for quick scanning.
9b. **Lease gate (v0.17.2).** `node .claude/skills/lease/lease.mjs acquire --key "issue:<repo>#<number>" --intent "completing"` — a no-op exit `0` if this session already holds the task, a take if it is free, and exit `2` in every enforcement mode if another session holds it: then STOP and report the holder. Closing someone else's task from another machine is exactly the collision leases exist to stop. `9` = not opted in: skip the gate and proceed as before. `3` = stale clone: `git pull --ff-only`, retry.

10. `gh issue comment <number> --repo <repo> --body "<final>"`.
11. Ensure label `status:done` exists; create with `gh label create status:done --color <hex>` if missing (warn on creation). The color SHOULD come from `.claude/task-tracking.config.json`'s `_label_palette["status:done"]` field (defaults to green `0E8A16` in the shipped config); v0.1.1 documents the palette as the source of truth, but the config-read mechanic is currently still manual (the skill body picks the color; future v0.2.0 work will wire the read into the skill itself). Apply it: `gh issue edit <number> --add-label status:done`.
12. `gh issue close <number> --repo <repo> --reason completed`.
12b. **Release the lease.** `node .claude/skills/lease/lease.mjs release --key "issue:<repo>#<number>" --reason "completed"`. This also removes the index label. Exit `9` is fine; any other non-zero is reported but does not reopen the issue — the lease would lapse on its TTL anyway.

13. **Archive the task file to `tasks/closed/`** (new in v0.2.0; uses `git mv` since v0.6.1). Ensure the directory exists via `mkdir -p "$REPO_ROOT/tasks/closed/"` (idempotent — first task-complete after v0.2.0 creates it; subsequent calls no-op). Then move the task file via `git mv` so the deletion is staged automatically: `git mv "$REPO_ROOT/tasks/<number>.md" "$REPO_ROOT/tasks/closed/<number>.md"`. **Why `git mv` (v0.6.1 fix):** plain `mv` leaves the original `tasks/<number>.md` tracked in git's index (since the original was added in `task-register`'s step 11 — see task-register/SKILL.md), causing both paths to exist in HEAD. The v0.5.3 + v0.6.0 task-complete runs hit this bug and required a retroactive cleanup commit (`b775b0f`). `git mv` stages the deletion atomically with the add, fixing it at root. **Backwards-compat**: if `tasks/<number>.md` doesn't exist (e.g. task was opened pre-v0.2.0 before the `tasks/` convention), skip silently. If `tasks/<number>.md` exists but is NOT tracked (rare; only the first task ever opened on a brand-new consumer repo), `git mv` falls back to `mv` semantics — no error.
14. **Remove the completed issue from the local cache.** `node shared/scripts/task-state.mjs remove-active --issue "$ISSUE_NUM"`. An already-absent entry exits 0, so a concurrent `task-complete` from another session is harmless. Other active tasks are untouched.

15. Print one-line confirmation: `Completed: #<number> — closed; <N> commits, <M> PRs`.
16. **Write history entry** to `$REPO_ROOT/.claude/skills/task-complete/history/<YYYY-MM-DD>-<short-run-id>.md`. Outcome: `success` if all steps succeeded; `partial` if there were no commits in range; `failure` if any required step failed.

17. **Remove the session's own worktree (v0.24.0). Always the last step: it deletes the directory the session may be standing in.** Only when no other active task remains in this worktree (step 14 removes just the completed issue, so check `.claude/.current-task`; if it still lists another issue, keep the worktree and add a one-line note to the final line) and the work is merged into the default branch and pushed, and this session ran in a linked git worktree (`git rev-parse --git-dir` differs from `--git-common-dir`). Everything above, including the history entry and the step 13 archive move, must already be committed, merged and pushed: a dirty worktree is refused with exit 11 and simply stays. Run from the main checkout, never from inside the worktree: `cd <main-checkout> && node shared/scripts/worktree-finish.mjs --path <worktree>` (dry run), then the same with `--apply`. It removes the worktree and deletes the merged local branch with `git branch -d`; only when git answers "not fully merged" (it judges against the main checkout's HEAD, while the script already proved the merge into origin/<default>) it falls back to a guarded `git update-ref -d refs/heads/<branch> <old-sha>`, which fails if the branch moved. It never deletes remote branches. A non-zero exit (10 main checkout, 11 dirty, including an edit hidden by skip-worktree or assume-unchanged, 12 ignored files or a nested git repo, 13 not merged, 14 leases held, 15 locked, 16 own cwd, 17 removal failed or unverifiable, 18 default branch or fetch unavailable, 20 not this repository's worktree, 21 a non-empty `.current-task`: another live task remains in the worktree, 22 contains another worktree, 23 more than one worktree record or admin dir claims the directory (a stale registration was reused; resolve by hand), 24 the directory is missing (`--unregister-missing` unregisters only that record and keeps the branch), 26 `git status` itself failed; 25 "brand new worktree" is only a SKIP of `--all-merged`) is reported in the final line, never forced. Skip silently when the session was not in a linked worktree.

## Outputs

- A final comment on the issue.
- The issue is closed with reason `completed` and has the `status:done` label.
- The completed issue is **removed from `.current-task`** (v0.7.0 array semantics). If the array becomes empty, the file is optionally `rm`'d. Other active tasks (in the multi-active workflow) are untouched.
- A history entry.

## Failure modes

- **`.current-task` absent/empty and no `--issue`** → exit; `failure` entry.
- **Ambiguous active task** (v0.7.0) → array has >1 entries AND `--issue` was not supplied. Recovery: re-run with `--issue <N>` naming one of the active issues. `failure` entry.
- **Issue already CLOSED** → warn but proceed: post the final comment for the record; do not re-close; `partial` entry.
- **No commits in range** → still post the summary; `partial` entry; flag in the history body.
- **PR-link discovery returns nothing** → not a failure; just an empty PR section in the final comment.
- **Network or rate-limit** → retry once with 2-second backoff; surface on second failure; `partial` entry.

## Related

- Process definition: `./PROCESS.md`
- Run history: `./history/`
- Sibling skills: `task-register`, `task-update`
