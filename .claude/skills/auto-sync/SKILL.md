---
name: auto-sync
description: Scheduled, non-interactive upstream sync — probe for a new OPOS release, apply it via `copier update`, auto-commit clean syncs, escalate conflicts to a consumer-repo issue
version: 0.2.0
tags: [meta, framework, sync, scheduling]
owner_agent: chief-of-staff
tools: ["Read", "Grep", "Glob", "Edit", "Write", "Bash"]
---

# auto-sync

## When to use

As a **scheduled routine** (registered via `/schedule-process auto-sync`, daily cron `17 6 * * *`) — the autonomous counterpart of `sync-from-core`. Also manually invokable as `/auto-sync` (e.g. to test the flow, or to pull an update immediately without the interactive review `sync-from-core` provides), or as `/auto-sync --dry_run` to see what a run would do without mutating anything.

The contract difference from `sync-from-core` is deliberate and absolute: `sync-from-core` **waits** for a human to review and commit; `auto-sync` **commits clean syncs itself** and escalates only when something needs a human. One skill cannot carry both postures — do not merge them.

## Authority mapping

The scheduled-run prelude instructs: refuse any action not in the declared authority list. For this skill the declared list `[commit, push, file_issue]` maps to concrete actions as follows — every action below is *inside* the declaration:

- **commit** — the full local mutation set needed to produce the sync commit: creating/deleting `opos-auto-sync-<tag>` work branches, the file writes performed by `copier update`, the CHANGELOG-only `.rej` auto-resolution (including deleting `CHANGELOG.md.rej`), refreshing `.claude/.last-update-check`, ff-merging the work branch to the default branch, and writing the run record.
- **push** — `git push` of the ff-merged default branch, and of the work branch on the conflict path. On the `cloud` runtime, when the direct push is refused, the fallback of `shared/cloud-integration.md` (push the session's `claude/*` branch, open and merge a PR via REST) is the same integration act under `commit` + `push`; it needs no additional authority entry.
- **file_issue** — `gh issue create` in the consumer's **own** repo (conflict, divergence, push-failure, and Action-mutual-exclusion escalations).

Anything outside this mapping (e.g. hand-editing files beyond the CHANGELOG rule, force-pushing, touching unrelated branches, writing to any other repo) is outside the declaration — refuse and record the refusal.

## Inputs

- `dry_run` (optional bool; default false): probe and print what would happen; mutate nothing (no branch, no cache write, no run record).
- `target_version` (optional; default: latest non-prerelease release tag from upstream). Must match `^v?[0-9]+\.[0-9]+\.[0-9]+$` — reject anything else before use (the value is interpolated into `--vcs-ref` and a branch name).

## Steps

0. **Cloud step 0 (cloud runtime only; detected from the prelude saying "on the cloud runtime" - skip on any other runtime).** Before any checkout or branch change, and after entering the repository (`shared/cloud-integration.md` step 0.0): (a) record `SESSION_BRANCH=$(git rev-parse --abbrev-ref HEAD)`; (b) if it does not start with `claude/`, record that the `shared/cloud-integration.md` fallback is unavailable, so a refused push ends as `local-only`; (c) resolve `<owner>/<repo>` and the default branch and run `git fetch origin <default-branch>`, exactly as in `shared/cloud-integration.md` "Cloud step 0". The rest of the cloud ordering (work branch from `origin/<default-branch>`, record committed before the push) is in steps 4b, 6, 10 and 12-13 below.
1. **Resolve repo root** via `git rev-parse --show-toplevel`.
2. **Non-scaffolded-repo posture:** read `<root>/.copier-answers.yml`. If missing (common when this repo IS the framework itself, not a consumer scaffold): print a one-line warning and exit 0 — same posture as `check-for-updates`. No run record.
3. **Mutual-exclusion preflight (v0.18.0):** the `sync-opos` GitHub Action is the active sync driver when `.github/workflows/sync-opos.yml` exists **and** the repo variable `OPOS_AUTO_SYNC` is `on` (`gh variable get OPOS_AUTO_SYNC`). Its `schedule:` block is always present since v0.18.0 — the variable is the switch — so the pre-v0.18.0 test "is `schedule:` uncommented" would now refuse on every run and must not be used. If the Action is active, refuse: file the one-time issue `[opos-auto-sync] disabled — the sync-opos Action is the active driver (one sync driver per repo)` (issue dedupe below), write a `partial` record, stop. Two drivers produce competing updates. On a repo where `gh variable get` is not permitted, treat an existing `sync-opos.yml` as active and refuse — the safe direction.
3b. **Default-branch guard (the runner may not own this working tree).** Resolve the repository's default branch — `git symbolic-ref --quiet --short refs/remotes/origin/HEAD` (strip the `origin/` prefix), falling back to `git remote show origin`, then to `main`. **On the `cloud` runtime this guard is skipped only when HEAD is the recorded `SESSION_BRANCH` and it starts with `claude/`** (the session's own branch is expected; the run still creates its work branch from `origin/<default-branch>` in step 10, so nothing the session branch carries rides in). If `SESSION_BRANCH` does not start with `claude/`, the guard applies on cloud like anywhere else. Where it applies, if `git rev-parse --abbrev-ref HEAD` is not that branch, a human has this tree checked out somewhere else: write a `partial` record naming the branch and STOP. Do not switch branches, do not stash, do not branch off theirs — applying an update from a feature branch writes the whole framework change into someone's in-progress work. **Escalate only when the stop actually costs a sync:** silent on the first occurrence (a colleague on a branch is not an incident, same reasoning as the clean-tree guard), but once a run is blocked while an update is available AND past its soak window, file the deduped issue `[opos-auto-sync] blocked — working tree on a feature branch` naming the pending releases and the one-line remedy (`git checkout <default-branch>` at a natural pause). The guard is also a no-op on the `gha` runtime, where every fire gets its own fresh checkout; it exists because `claude-schedule` shares a working tree with humans.

4. **Clean-tree guard:** if `git status --porcelain` is non-empty, write a `partial` run record noting the dirty tree and stop. Do **not** stash, and do **not** file an issue — a developer's in-progress work is not an incident, and a daily issue per dirty tree would be pure noise. The next scheduled run retries naturally.
4b. **Cloud pending-conflict check (cloud runtime only).** Step 5 cannot see a pending conflict on cloud (the pushed branch is the session's `claude/*` branch, not `opos-auto-sync-*`), so without this check every daily run would push another partial branch. List open issues over REST: `gh api "repos/<owner>/<repo>/issues?state=open&per_page=100"` (follow pages while 100 are returned; skip items that carry a `pull_request` key) and match titles locally. **Hold (`partial` record naming the issue URL, stop) only when an open issue whose title starts with `[opos-auto-sync] conflict — <tag>` exists and that `<tag>` is newer than the current `.copier-answers.yml` `_commit` pin.** If that tag is not newer than the pin, the conflict was resolved by other means: continue, the same self-heal as step 5 (there is no `opos-auto-sync-*` branch to delete on cloud). Open `[opos-run]` PRs from earlier clean runs (merge refused) must NOT block later runs, otherwise one unmerged record PR on a protected repository would deadlock every later sync; on a protected default branch each run may leave one PR for a human to merge, and the run notes any such PR in its record. The record stays local (nothing is integrated).
5. **Stale-branch self-heal / pending-conflict idempotency:** for each branch matching `opos-auto-sync-*` (local AND `origin/` remote — on the gha runtime the pending branch lives only on the remote), extract its `<tag>` and compare to the current `.copier-answers.yml` `_commit` pin:
   - tag **≤** pin → the conflict was resolved by other means (e.g. `/sync-from-core`): delete the stale branch and continue.
   - tag **>** pin → a conflict is still pending: verify the matching `[opos-auto-sync] conflict` issue is still open (file it if missing), write a `partial` record, stop. A stale branch must never disable autonomy permanently.
6. **Divergence guard:** `git fetch origin`. If the fetch fails because there is no remote or no network, note **degraded mode** (push and issue steps below become local-only notes) and continue. Otherwise `git merge --ff-only origin/<default-branch>` (**skipped on `cloud`**: HEAD is the session branch, which is not synced here; step 10 branches from `origin/<default-branch>`); if fast-forward is impossible (local default branch has diverged), file `[opos-auto-sync] diverged from origin — manual reconcile needed`, write a `partial` record, stop. Never run `copier update` on a diverged default branch — that is how the pin and the remote silently desync.
6b. **Take the run leases (v0.17.0).** Placed after the divergence guard on purpose: the lease refuses a clone that is behind, and this clone is only up to date once step 6 has fast-forwarded it.
   ```bash
   node .claude/skills/lease/lease.mjs acquire --key process:auto-sync --intent "scheduled OPOS sync" --ttl 30m
   node .claude/skills/lease/lease.mjs acquire --key "path:**" --scope "**" --intent "copier update rewrites framework files" --ttl 30m --paranoid
   ```
   `process:auto-sync` stops two schedulers — two machines, or a machine and a cloud runtime — from syncing at once. `path:**` makes the run stand down while any session holds a path lease, because `copier update` can rewrite any file under a live editor. Exit `9`: not configured, proceed as before. Exit `2` on either: another run or a live session has it — write a `partial` run record naming the holder and stop; that is not a failure, the next fire retries. **From here on every exit path — success, partial, failure — releases both leases first** (`lease.mjs release --key process:auto-sync` and `--key "path:**"`). A crash is still safe: the leases lapse on their TTL.

7. **Probe the upstream release directly** (this skill deliberately bypasses the 6h `.last-update-check` cache — a scheduled run must not no-op because an interactive session probed recently): parse `_src_path` to `<owner>/<repo>` exactly as `check-for-updates` does (`gh:`, `git@github.com:`, and full `https://` forms), then
   `gh api /repos/<owner>/<repo>/releases --jq '[.[] | select(.prerelease == false)] | first | {tag: .tag_name, at: .published_at}'`.
   Validate the returned tag against `^v?[0-9]+\.[0-9]+\.[0-9]+$`; a non-matching value is a probe failure. **Probe failure now records (v0.10):** write a `partial` run record with the one-line reason (network / auth / malformed tag) and stop — probe health must be visible in the record stream, not silent. **Soak window (v0.10):** if the release's `published_at` is younger than `min_release_age_hours` (optional PROCESS.md field; default 24), treat as no-update with the note `soaking — <tag> is <n>h old (< <min>h)`; the maintainer runs the loops on the framework repo itself and is therefore the canary during the window. Refresh `<root>/.claude/.last-update-check` (`YYYY-MM-DDTHH:MM:SSZ <tag>`) so interactive sessions don't re-nag right after this run.
8. **No update** (latest tag equals `_commit`): write a `success` run record with the one-line note `no update — pinned <tag> is current` and stop. (Unlike `check-for-updates`, whose documented conditional-history rule is scoped to that probe skill, every `auto-sync` run records — the run records are the only liveness signal for scheduled execution; see RISKS Risk 20.)
9. **If `--dry_run`:** print what would happen (current pin, available tag, the branch/copier/commit sequence that would run) and stop. In dry-run mode skip step 7's cache refresh too — a dry run must be a pure read.
10. **Apply the update on a work branch:** `git checkout -b opos-auto-sync-<tag>` (**on `cloud`: `git checkout -b opos-auto-sync-<tag> origin/<default-branch>`**), then `copier update --vcs-ref <tag> --conflict rej --defaults` (`--defaults` is safe: the sole question `COMPANY_NAME` persists in `.copier-answers.yml`; `--trust` is not used because `copier.yml` has no `_tasks`/`_migrations` — if upstream ever adds them, this is one of THREE sync drivers to update: `sync-from-core`, this skill, and `.github/workflows/sync-opos.yml`).
10a. **Verify the update — exit code AND result.** Record the pin before step 10 as `OLD_PIN`. Then:
   - **a non-zero `copier update` exit is a FAILURE.** v0.16.1 said a non-zero exit with a moved pin was "success with a warning". That was wrong and is withdrawn: on Windows the non-zero exit (`WinError 206`) comes from the very step that re-applies the consumer's local customisations, so accepting it commits a sync that has silently reset local edits to framework files;
   - run `node shared/scripts/verify-sync.mjs --from "$OLD_PIN"`. Exit `0`: continue. Exit `1` (rejects or wrong pin): continue to steps 11–12's conflict handling. **Exit `2` (a file changed that upstream did not change — a local customisation reverted) or `3` (cannot determine):** do not commit. `git reset --hard && git clean -fd`, return to the default branch, delete the work branch, file `[opos-auto-sync] <tag>: update would revert local customisations` listing the files, write a `failure` record, release the leases, stop.
   - On a Windows `claude-schedule` runtime the WinError 206 case is expected for any consumer with a large `departments/`/`company/` tree. Run the sync on a Linux runtime instead (the `cloud` or `gha` runtime, or WSL) — the failure is copier's command-line length on Windows, not something retrying fixes.

10a-bis. **`.gitignore` drift (v0.16.1).** Diff the consumer’s `.gitignore` against
   `shared/templates/gitignore.core` and note any missing framework rule in the run record.
   **Never apply it automatically** — an ignore rule re-added behind the operator’s back can
   hide the very files another process is looking for.

10b. **Reconcile consumer-owned settings.** Run
   `python3 shared/scripts/reconcile-settings.py --apply` from the repo root — same contract as
   `sync-from-core` step 6b, and the reason this runs in the scheduled driver too: a consumer whose only
   sync path is the nightly routine would otherwise never receive a framework settings change at all.
   Permitted without a fresh human gate because the manifest's `managed`/`additive` keys are framework
   posture, not privilege: **`permissions` is on the manifest's `never_write` list and is never written by
   any mode of this script**, so nothing here can grant an access the operator did not grant. Record the
   change lines in the run record's body; they are part of what the `verification_state` review checks. If
   the script exits non-zero for an unparseable `settings.json`, note it in the record and continue — a
   malformed consumer settings file is not a reason to abandon an otherwise clean upstream sync.

11. **CHANGELOG-only auto-resolution (mechanical predicate, BOTH directions — apply exactly, else treat as an ordinary conflict):** applies **iff** exactly one `.rej` exists and it is `CHANGELOG.md.rej`, AND every hunk in it has zero `-` lines. Then classify the `+` lines into exactly one of two shapes (mixed or neither → fail the predicate):
    - **Upstream-version shape:** the `+` lines are solely (i) at most one contiguous block whose first line matches `^## \[[0-9]+\.[0-9]+\.[0-9]+\]` and/or (ii) link-reference lines matching `^\[[0-9]+\.[0-9]+\.[0-9]+\]: https://`. Resolution: insert the version block immediately **before the first line matching `^## \[`** in `CHANGELOG.md` (no such line → fail); append link-ref lines to the end of the link-ref block (or file end).
    - **Consumer-day-block shape (v0.10 — the direction real syncs actually produce: `copier update` REPLACES the file with the upstream version and rejects the consumer's local hunk):** the `+` lines form one contiguous section whose first line matches `^## [0-9]{4}-[0-9]{2}-[0-9]{2}$` and whose remaining lines are only `### ` entry headings, `**Summary:**` / `**Details:**` / `**Technical details:**` lines, and blanks. Resolution: re-insert that section immediately **before the first line matching `^## \[`** (merging under an existing identical day heading if one is already present).
    In both shapes: delete `CHANGELOG.md.rej`, **then verify both assertions:** (a) the canonical awk from `release-from-changelog` — `awk '/^## \['"$V"'\]/{p=1;print;next} /^## \[/{p=0} /^\[[0-9]/{p=0} p'` — extracts the newest version section non-empty (in the day-block shape that section came from the clean copier merge itself — the assertion still validates the file's structure); (b) no `^## [0-9]{4}-` day heading appears below the first `^## \[` line (day blocks stay on top; the awk does not stop at day headings, which is exactly why). Either assertion failing → `git checkout -- CHANGELOG.md` to restore the copier-written state, keep the `.rej`, and fall through to step 12's conflict path.
12. **Evaluate remaining `.rej` count.** **On the `cloud` runtime, follow `shared/cloud-integration.md` instead of the ff-merge/push wording below, and split by `.rej` count.** *Clean (zero `.rej`):* make the commit(s) below (no local ff-merge, no `git checkout <default-branch>`), then do step 13's record (`integration: pending`, `git add -f`, one more commit) BEFORE any push, then `git push origin HEAD:refs/heads/<default-branch>`; if refused, the session-branch push (non-force; a refused non-force push is `local-only`, never a force), REST PR, REST merge. *Conflict (any `.rej`):* never push to the default branch and open NO PR: commit the conflict state (the `.rej` files and the moved pin) together with the record (`integration: pending`, `git add -f`), push non-force to `SESSION_BRANCH` only (`git push origin HEAD:refs/heads/$SESSION_BRANCH`) — **and only when `SESSION_BRANCH` starts with `claude/` and is not the default branch**; otherwise, or when that push is refused, push nothing, keep the commit local and mark the record `local-only` — then file the conflict issue via `gh api -X POST repos/<owner>/<repo>/issues` naming the branch that holds the conflict state, or stating that it is local-only; step 4b finds that issue. Release the leases (12b) after that on cloud. Non-cloud wording:
    - **Zero** → `git add -A && git commit -m "chore(core): auto-sync OPOS core <tag>"`. Record the commit sha (it goes in the run record — it is the rollback handle). `git checkout <default-branch> && git merge --ff-only opos-auto-sync-<tag> && git branch -d opos-auto-sync-<tag>`, then `git push origin <default-branch>` (explicit remote+ref — the `commands:` manifest allow-lists `git push origin`, and a bare `git push` would not match it in headless runs; per the Scheduled-run authority exception, the ff-merge to the default branch is the sanctioned integration step of the `commit` authority; work always happens on the branch first). **Push failure** → on the `cloud` runtime (the prelude says so; `SESSION_BRANCH` recorded in step 0), first follow `shared/cloud-integration.md`: push the session's `claude/*` branch, open a PR and merge it via REST — never `gh pr create`/`gh pr merge`. Merged → treat as a clean push (the `integration:` value follows the single rule in `shared/cloud-integration.md`). Otherwise, or on any other runtime, the commit stays local: file `[opos-auto-sync] push failed after clean sync <tag>` with reconcile instructions, write a `partial` record naming the sha, stop. In degraded mode (no remote): skip push and issue, `partial` record with an explicit local-only note.
    - **Non-zero** → commit the partial state **including the `.rej` files** on the work branch (`git add -A && git commit -m "chore(core): auto-sync partial sync <tag> — conflicts pending"`), **push the work branch — `git push origin opos-auto-sync-<tag>` — BEFORE leaving it** (on the `gha` runtime the runner workspace is destroyed after the job; an unpushed branch vanishes and the escalation issue would point at nothing; degraded no-remote mode skips this with a note), `git checkout <default-branch>`, file `[opos-auto-sync] conflict — <tag> needs manual resolution` listing the `.rej` files with instructions (*resolve on branch `opos-auto-sync-<tag>`, merge it to the default branch, then delete the branch; or discard the branch and run `/sync-from-core --target_version <tag>` interactively — delete the branch either way*), write a `partial` record, stop. The default branch stays clean for tomorrow's run, which will find the branch via step 5 and hold.
12b. **Release the run leases** (`process:auto-sync`, `path:**`) before writing the record (on `cloud`: after the integration, since the record is written before it).

13. **Write the run record** (on `cloud`, before the push: see step 12) — routing rule: if the invoking prompt contains the prelude string `"You are running as a scheduled routine"`, write to `./scheduled-runs/<YYYY-MM-DD>-<run-id>.md` (schema: `shared/templates/scheduled-run.md.tmpl`); otherwise write to `./history/<YYYY-MM-DD>-<run-id>.md` (the `.claude/CLAUDE.md` history schema). Include the outcome, the tag involved, and (on success) the sync-commit sha (on `cloud` the record is its own commit after the sync commit, so the sha is known, and it carries `integration: pending`).

**Issue dedupe (all `file_issue` paths):** issues use the canonical title prefix `[opos-auto-sync]`. Before creating one, fetch `gh issue list --state open --json title,number` and match the intended title **locally** (server-side search tokenization is unreliable). An open match → reference it in the run record instead of creating a duplicate. The target repo is resolved via `gh repo view --json nameWithOwner` — never from `.claude/task-tracking.config.json`. (On the `cloud` runtime GraphQL is blocked, so both calls fail there: list with `gh api "repos/<owner>/<repo>/issues?state=open&per_page=100"` — skipping items that carry a `pull_request` key — create with `gh api -X POST repos/<owner>/<repo>/issues`, and take `<owner>/<repo>` from `git remote get-url origin`; see `shared/cloud-integration.md`.)

## Terminal paths

| Path | Trigger | Terminal state | Record |
|---|---|---|---|
| non-scaffold | no `.copier-answers.yml` | warn, exit 0 | none |
| action-enabled | uncommented `schedule:` in sync-opos.yml | one-time issue, stop | `partial` |
| not-default-branch | HEAD is not the default branch (shared worktree; on `cloud` skipped only for a `claude/*` session branch) | stop; issue only once it blocks an available, soaked update | `partial` |
| dirty | non-empty `git status --porcelain` | stop, no issue | `partial` |
| pending-conflict | `opos-auto-sync-*` branch with tag > pin | issue verified/filed, stop | `partial` |
| diverged | ff-merge from origin impossible | issue, stop | `partial` |
| no-update | latest tag == pin | stop | `success` (note) |
| dry-run | `--dry_run` | printout, no mutation | none |
| clean | 0 `.rej` (after step 11) | commit + ff-merge + push | `success` (sha) |
| changelog-only | step-11 predicate holds | resolved, then clean path | `success` (sha + note) |
| push-fail | `git push` non-zero after clean sync (on `cloud`: after the `shared/cloud-integration.md` PR + REST-merge fallback also failed) | issue, commit stays local (on `cloud`: PR left open when one was opened) | `partial` (sha, `integration:`) |
| conflict | remaining `.rej` > 0 | partial commit on branch + issue (on `cloud`: session branch only, no PR, no default-branch push) | `partial` |
| cloud-pending-conflict (4b) | `cloud`: open `[opos-auto-sync] conflict` issue with tag > pin | issue referenced, stop | `partial` |
| degraded | no remote / no network | local commit only, no push/issue | `partial` (note) |
| mid-failure | `copier update` errors on the branch | checkout default, delete branch | `failure` |
| probe-failure | network / auth / malformed tag | stop | `partial` (reason) |
| soaking | release younger than `min_release_age_hours` | stop, retry next run | `success` (note) |

## Failure modes

- **Not a copier scaffold** (`.copier-answers.yml` missing) — warn, exit 0 (step 2). The framework repo itself hits this path.
- **Probe failure** (network, rate limit, `gh` auth, malformed tag) — `partial` record with the reason, stop; the next scheduled run retries. Manual remediation guidance lives in `sync-from-core`'s failure modes.
- **`copier update` fails mid-branch** — checkout the default branch, delete the work branch, `failure` record.
- **Self-update hazard** — a run may update THIS skill's own SKILL.md. Finish the current run on the already-loaded instructions; the new logic applies from the next run. Never re-read and switch instructions mid-run.
- All other failure shapes are enumerated terminal paths in the table above.

## Related

- Process definition: `./PROCESS.md`
- Run records: `./history/` (manual) and `./scheduled-runs/` (scheduled)
- Sibling skills: [`sync-from-core`](../sync-from-core/) (interactive, human-reviewed variant), [`check-for-updates`](../check-for-updates/) (cheap cached probe), [`schedule-process`](../schedule-process/) (registration)
- Opt-in alternative: `.github/workflows/sync-opos.yml` — **mutually exclusive with this skill** (one sync driver per repo; step 3 enforces the default case)
- Upstream answers: `.copier-answers.yml` at repo root
