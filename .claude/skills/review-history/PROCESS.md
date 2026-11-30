---
process_name: review-history
owner: coo
collaborators: [chief-of-staff, ops-manager]
inputs: [dry_run]
success_criteria: [all_open_deltas_triaged_or_noted, pr_states_reconciled, core_targets_never_edited_locally, backlog_swept_and_routed_by_kind, derivation_check_applied_to_derived_targets, run_record_written]
slo: "20 minutes (scheduled, weekly)"
version: 0.2.0
schedule: "23 7 * * 1"
runtime: cloud
non_interactive: true
authority:
  - commit
  - push
  - write_proposal
  - file_issue
  - open_pr
# commands (OPTIONAL, v0.10): authoritative shell-command manifest; /schedule-process derives the
# settings allow-list and the GHA --allowedTools value from it verbatim; on the cloud runtime it becomes
# both the coarse allowed_tools grant AND an in-prompt command allow-list (schedule-process step 4b).
commands:
  - "Bash(git fetch origin:*)"
  - "Bash(git push origin:*)"
  - "Bash(git checkout:*)"
  - "Bash(git merge --ff-only:*)"
  - "Bash(git branch:*)"
  - "Bash(git add:*)"
  - "Bash(git commit:*)"
  - "Bash(git status:*)"
  - "Bash(git rev-parse:*)"
  - "Bash(git log:*)"
  - "Bash(git clone:*)"
  - "Bash(gh api repos/*)"
  - "Bash(gh api /repos/*)"
  - "Bash(gh api -X POST repos/*/pulls *)"
  - "Bash(gh api -X POST repos/*/issues *)"
  - "Bash(gh api -X PUT repos/*/pulls/*/merge *)"
  - "Bash(git remote get-url:*)"
  - "Bash(cd:*)"
  - "Bash(gh pr create:*)"
  - "Bash(gh pr list:*)"
  - "Bash(gh pr view:*)"
  - "Bash(gh issue create:*)"
  - "Bash(gh issue list:*)"
  - "Bash(gh repo view:*)"
  - "Bash(gh repo fork:*)"
  - "Bash(git -c:*)"
  - "Bash(grep:*)"
  - "Bash(date:*)"
  - "Bash(node .claude/skills/lease/lease.mjs:*)"
  - "Read"
  - "Edit"
  - "Write"
  - "Glob"
  - "Grep"
  - "Task"
---

# review-history

## Narrative

The consumer of the `proposed_delta` self-improvement signal. Every OPOS process records runs with optional improvement deltas; before this process existed, nothing read them — the framework's own docs promised "owner agents review history" with no mechanism. Weekly, this process triages every `status: open` delta: small fixes to consumer-owned (STARTER) files are applied directly, larger ones become backlog proposals for the owning agent, and defects in framework (CORE) files are routed to `propose-to-core`, which opens an anonymized upstream PR. It also reconciles previously-opened upstream PRs (merged → `applied`; closed-unmerged → human decision). Owned by `coo` (whose charter already carries the process-improvement mandate); `chief-of-staff` collaborates as owner of `propose-to-core`, `ops-manager` as owner of the process-design domain.

## Pre-conditions

- Repo is a consumer scaffold (`.copier-answers.yml` present) — classification needs `_src_path`/`_commit`.
- `gh` CLI authenticated for the reconciliation and upstream-routing steps (local triage degrades gracefully without it).
- Registered via `/schedule-process review-history` (registration is the human authorization moment for the declared authority, which includes the `push`/`open_pr` performed by invoked `propose-to-core` runs).

## Steps

Mirrors the 7-step procedure in SKILL.md:

0. Cloud step 0 (cloud only, unnumbered, runs first): record `SESSION_BRANCH`, resolve repo + default branch, fetch, create the work branch from `origin/<default-branch>` (`shared/cloud-integration.md`).
1. Glob all `history/` + `scheduled-runs/` entries. On `cloud`, a record read from the default branch is integrated whatever its `integration:` says; `pending` counts only from an open PR or a PR-less session branch (`shared/cloud-integration.md`).
2. PR-state reconciliation first (entries with `upstream_pr:` + ledger `pr-opened` rows): merged → `applied`/`merged`; closed-unmerged → issue + note; open → skip. Ledger writes obey the writer constraints in `propose-to-core/proposals/README.md` (outcome column + `rejected-local` rows only).
3. Select `status: open` deltas.
4. Classify (validated `delta_target` hint → inference → runtime two-part test at the pinned `_commit`).
5. Triage: CORE → `propose-to-core` (≤3 PR creations/run); STARTER within threshold (≤2 files, ≤20 lines, no sensitive path) → apply + commit; above threshold → `write_proposal` to dept backlog; stale/nonsense → `rejected` (+ ledger `rejected-local` for gitignored sources). Dated triage note on every touched entry.
5b. Backlog sweep: count + route items by `kind` at threshold (lesson ≥2 → generator-targeted propose-to-core; process-gap ≥2 → design-process candidate note; resource-gap → acquire-resource note; task → never auto-promoted).
5c. Conditional re-lint of derived artifacts when the last sync touched `shared/templates/` or `design-*/` (structural drift → `write_proposal` drafts, never autonomous edits).
6. Zero open deltas → `success` record with note.
7. ff-merge the dated work branch, push, run record (prelude routing). On `cloud` the record is committed (`integration: pending`, force-added) BEFORE the push, and a refused push falls back to the session branch + REST PR + REST merge (`shared/cloud-integration.md`); an unmergeable PR is left open and recorded per the `integration:` rule in `shared/cloud-integration.md`.

## Done when

- `all_open_deltas_triaged_or_noted` — every `status: open` delta either transitioned (`applied`/`rejected`), routed (PR, draft, backlog proposal), or annotated with an explicit hold reason (cap deferral, unclassifiable, fetch failure).
- `pr_states_reconciled` — every `upstream_pr:`/`pr-opened` item was checked against the live PR state this run.
- `core_targets_never_edited_locally` — no triage commit touches a CORE-classified path; CORE deltas exit only via `propose-to-core`.
- `run_record_written` — including zero-delta runs.

## Rollback

- **Undo a triage commit:** `git revert <sha>` (each applied delta is its own `chore(core): review-history — ...` commit).
- **Withdraw an upstream proposal made this run:** `propose-to-core`'s rollback (close PR, `withdrawn` ledger line).
- **Un-reject a delta:** edit the entry's `status:` back to `open` (and remove the `rejected-local` ledger row) — it re-enters triage next run.

## History

Manual runs record in `./history/`; scheduled runs in `./scheduled-runs/` (prelude routing). Every run records, including no-op runs — the records are the liveness signal for scheduled execution (RISKS Risk 20).

## Scheduled runs

Scheduled-run records live in `./scheduled-runs/` — sibling to `./history/`, never mixed. Schema: `shared/templates/scheduled-run.md.tmpl` (includes the v0.9.0 `delta_target`/`upstream_pr` fields).
