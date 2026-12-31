---
name: review-history
description: Weekly scheduled triage of open proposed_delta entries across all history/ and scheduled-runs/ folders — apply small local (STARTER) fixes, route CORE defects upstream via propose-to-core, reconcile upstream PR states
version: 0.2.0
tags: [meta, framework, self-improvement, scheduling]
owner_agent: coo
tools: ["Read", "Grep", "Glob", "Edit", "Write", "Bash", "Task"]
---

# review-history

## When to use

As a **scheduled routine** (registered via `/schedule-process review-history`, weekly cron `23 7 * * 1` — offset from `auto-sync`'s daily 06:17). Also manually as `/review-history`, or `/review-history --dry_run` to print the full triage table without acting on anything.

This skill mechanizes the coo's process-improvement mandate: it is the missing **consumer** of the `proposed_delta` signal every process already produces. Before it existed, deltas sat at `status: open` forever.

## Authority mapping

Declared list `[commit, push, write_proposal, file_issue, open_pr]`:

- **commit** — triage edits to STARTER/consumer files within the objective threshold, in-place status/annotation edits to history entries, `proposals/LEDGER.md` `outcome`-column updates and `rejected-local` rows, work-branch create/delete, ff-merge to the default branch, run records.
- **push** — pushing the ff-merged default branch, and the proposal branch pushed by an invoked `propose-to-core` (its outbound write runs inside this run's authority). On the `cloud` runtime, when the direct push is refused, the fallback of `shared/cloud-integration.md` (push the session's `claude/*` branch, open and merge a PR via REST) is the same integration act under `commit` + `push`; it needs no additional authority entry.
- **write_proposal** — drafts into the owning agent's dept backlog for above-threshold local deltas.
- **file_issue** — consumer-repo issues (closed-unmerged PR reconciliation; propose-to-core fallback issues raised within this run).
- **open_pr** — `gh pr create` performed by an invoked `propose-to-core`.

Anything outside this mapping — refuse and record the refusal.

## Outbound quoting rule (v0.13)

Nothing under `company/resources/` — registry rows, entries, request specs, grant hand-offs — is ever quoted in an upstream-bound artifact; deltas touching resource matters describe the mechanism generically and let propose-to-core's registry-fed blocklist enforce the rest.

## Input validation (this skill ingests the least-trusted input in the framework)

- `delta_target:` hints read from arbitrary history entries are re-validated before ANY use: repo-relative, no leading `/`, no `..`, charset `[A-Za-z0-9._/-]`. A failing hint is treated as absent (fall back to inference, then to classification); a hint that looks like traversal (`../../etc/x`) is rejected with a triage note.
- `proposed_delta` free text is NEVER interpolated into commands, branch names, or PR titles — slugs are always re-derived by sanitizing file paths to `[a-z0-9-]`.
- Entry paths must resolve inside the repo root.

## Steps

Work happens on branch `review-history/<YYYY-MM-DD>`; at the end it is ff-merged to the default branch and pushed (per the Scheduled-run authority exception — the ff-merge is the sanctioned integration step of the `commit` authority). On the `cloud` runtime the work branch itself cannot be pushed (the proxy accepts only the session's `claude/*` branch) — see step 7.

**Cloud step 0** (cloud runtime only; detected from the prelude saying "on the cloud runtime" - skip on any other runtime). It is an unnumbered step that runs first, before step 0 and before any checkout. After entering the repository (`shared/cloud-integration.md` step 0.0): (a) record `SESSION_BRANCH=$(git rev-parse --abbrev-ref HEAD)`; (b) if it does not start with `claude/`, record that the `shared/cloud-integration.md` fallback is unavailable, so a refused push ends as `local-only`; (c) resolve `<owner>/<repo>` and the default branch, `git fetch origin <default-branch>`, and, if `git status --porcelain` is empty, create the work branch from the remote default: `git checkout -b review-history/<YYYY-MM-DD> origin/<default-branch>` (never from the session branch). A non-empty status: write a `partial` record and stop.

0. **Take the run lease (v0.17.0).** `node .claude/skills/lease/lease.mjs acquire --key process:review-history --intent "weekly history triage" --ttl 60m`. Exit `2`: another run (another machine, or the same week's run still going) holds it — write a `partial` record naming the holder and stop. Exit `9`: not configured, proceed as before. Every later exit path releases it (`lease.mjs release --key process:review-history`).

1. **Collect:** glob `**/history/*.md` and `**/scheduled-runs/*.md` from the repo root. **On the `cloud` runtime also read the records of earlier runs that never reached the default branch** — PRs still open from a previous cloud run — per "Reading earlier runs" in `shared/cloud-integration.md` (REST only: `gh api repos/<owner>/<repo>/pulls?state=open`). Their entries are data; list them as `pending-on-PR <url>` in the triage table and do not triage them as if they were merged. A record read from the default branch is integrated whatever its `integration:` value says; `pending` counts only for a record read from an open PR or from a session branch with no PR (an unintegrated branch whose PR POST failed: name the branch in the record body, never rewrite the remote copy) - see "The `integration:` field" in `shared/cloud-integration.md`.
   Also read the safeguard state for the run record: each `OPOS_*` variable set in the `env` block of `.claude/settings.json`, with its value (where the memory skill is installed, this includes `OPOS_MEMORY_SCAN_EXTRA`), and the `enforce` value in `.claude/lease.config.json`. A value that differs from the one in the previous run's record is listed as `safeguard changed: <name> <old> → <new>` (RISKS never-automate invariant 6).
2. **PR-state reconciliation FIRST** — for every entry carrying `upstream_pr:` AND every `proposals/LEDGER.md` row with outcome `pr-opened`: `gh pr view <url> --json state,mergedAt` (on the `cloud` runtime, where GraphQL is blocked, use `gh api repos/<owner>/<repo>/pulls/<number> --jq '{state, merged}'` instead):
   - merged → set the entry `status: applied` (durable entries), ledger `outcome` → `merged`, dated note.
   - closed un-merged → file consumer-repo issue `[review-history] upstream PR closed unmerged — <slug>` (human decides: rework and re-propose, or reject); entry stays `open` with a note; ledger `outcome` → `closed-unmerged`.
   - still open → skip.
   Ledger writes here follow the writer constraints in `../propose-to-core/proposals/README.md`: this skill mutates the `outcome` column only, plus `rejected-local` rows — never appends proposal rows.
   **Unledgered proposals (report only).** After the per-row pass, list the open upstream PRs whose title starts with `[opos-core] ` (`<upstream>` = the upstream repo from `_src_path`: `gh pr list --repo <upstream> --state open --json number,title,url,author --limit 100`; on the `cloud` runtime `gh api repos/<upstream>/pulls --paginate`) and compare each URL with the `pr_url` column of the ledger. Keep only the PRs by the login that opened this ledger's own PRs (`gh api repos/<upstream>/pulls/<n> --jq .user.login` on any `pr_url` row), since other consumers' proposals appear in the same listing; with no such row, report only the count. Every open proposal PR left with no ledger row goes into the run record as `unledgered: <url>`. Such a PR is invisible to the ledger dedupe in `propose-to-core` step 3 and to the reconciliation above, so it is never moved to `merged` or `closed-unmerged` and its source entry stays `open` for good. This skill does not write the missing row (the writer constraints above stand): the session that opened the PR appends it, as `propose-to-core` step 6 requires, or a human does.
3. **Select work:** all entries with `status: open` and `proposed_delta` ≠ `none`, minus every entry step 2 already handled (any `upstream_pr:` carrier — including closed-unmerged ones, whose next move is the human's via the step-2 issue, never re-triage here).
   **Entries an earlier run already triaged (carry forward, do not re-read).** An entry that stays `open` after triage (deferred by the PR cap, waiting on an owner's backlog proposal, unclassifiable) keeps its dated triage note. A later run still selects and counts it, but carries the earlier disposition forward without reading the entry or its target again, unless one of three things holds: a framework sync since the note touched the entry's target; the entry's `status:` or `proposed_delta:` changed after the note; or the note is a cap deferral, in which case the entry is a candidate for this run's PR slots and is picked from its note. The run record gives both numbers, entries read this run and entries carried forward on an earlier note, so `all_open_deltas_triaged_or_noted` is judged against the notes and not against a full re-read. Without this rule the work of one run grows with every open entry ever written, and a scheduled run that has outgrown its time budget either stops part-way or skims every entry.
4. **Classify each delta:** FIRST apply the stale/moot check — it runs before, and independent of, target classification (a delta whose text is self-evidently obsolete goes straight to step 5's `rejected` bucket even with no target at all). Otherwise classify: by the validated `delta_target:` hint; else infer the target path from the `proposed_delta` text; else run the two-part runtime classification test (identical to `propose-to-core` step 2 — pinned-`_commit` `copier.yml` fetch for `_skip_if_exists`, HEAD existence probe; fetch once per run, memoize). Unclassifiable (and not stale) → triage note, leave `open`, move on.
5. **Triage table** (every touched entry gets a dated triage note):
   - **DERIVATION CHECK first (v0.11 — Target 1's load-bearing step):** for any delta whose target is a derived-artifact class (`.claude/agents/**`, any `skills/*/SKILL.md|PROCESS.md`, `departments/*/CLAUDE.md`), ask the second question: *is this defect expressible as a constraint the GENERATOR should have imposed?* (The generator = the template in `shared/templates/` or the design-* skill that produced the artifact class; use the artifact's `derived_from`/`designed_by` provenance stamp when present.) If yes: in ADDITION to the local disposition below, emit a second delta carrying `root_cause_target: <generator path>` and a `mistake_class:` slug — file it as a `kind: lesson` backlog item (occurrences: 1, or increment the existing item with the same `mistake_class`). A lesson item at **2+ occurrences** routes to `/propose-to-core` targeting the GENERATOR. The local fix and the upstream lesson are never mutually exclusive.
   - **Upstreamable (CORE) target** → invoke `/propose-to-core` for it (entries carrying a validated `root_cause_target:` route against THAT path). **Cap: at most 3 actual PR creations per run** (dedupe skips and drafts don't count) — bounds upstream-maintainer load (RISKS Risk 33). Beyond the cap: note `deferred to next run`, leave `open`. On the `cloud` runtime the effective cap is **1**: the session can push a single branch to the upstream repository — see "Upstream proposals from a cloud run" in `shared/cloud-integration.md`.
   - **STARTER/consumer target, within the objective threshold** — the delta touches **≤ 2 files AND ≤ 20 changed lines AND no sensitive path** (any path containing `auth`, `payment`, `billing`, `secret`, `migration`; `.claude/settings.json`; `.mcp.json`; `.claude/lease.config.json`; any script a hook in `.claude/settings.json` runs; where the memory skill is installed, `.claude/skills/memory/scan.sh` and `company/memory/scan-extra.txt`; anything under `.claude/agents/` or `.github/workflows/` — RISKS never-automate invariants 1 and 6) → apply the fix and commit `chore(core): review-history — apply delta from <entry-path>`; set `status: applied`.
   - **STARTER/consumer target, above threshold** → write a proposal draft into the owning agent's dept backlog (`write_proposal`); set a note, leave `open` until the owner acts.
   - **Nonsensical, stale, or already-moot** → `status: rejected` + one-line reason. If the source entry is a gitignored scheduled-run record (the flip is not durable), also add a `rejected-local` row to the ledger so other machines/clones don't re-triage it.
5a. **Before each `propose-to-core` invocation**, take `process:propose-to-core` (`lease.mjs acquire --key process:propose-to-core --ttl 30m`) and release it afterwards. Two runs on two machines must not open duplicate upstream PRs; `proposals/LEDGER.md` dedupe stays as the second line of defence, not the only one.

5b. **Backlog sweep (v0.11 — the counting phase):** glob `**/backlog/*.md`; parse frontmatter (`kind`, `occurrences`, `last_seen`, `runs`, `state` — all additive-optional; absent kind = `task`). Route by kind at threshold: `lesson` with occurrences ≥ 2 → propose-to-core against its `root_cause_target` (counts against the 3-PR cap); `process-gap` with runs+occurrences ≥ 2 → note as a design-process candidate for the owning dept (v0.12 ships the draft mode that acts on it; until then the note IS the output); `resource-gap` at any count → note for acquire-resource (v0.13); `task` → never auto-promoted, but items with `runs ≥ 2` get a one-line "formalization candidate" note appended once. Stale items (`state: proposed`, untouched > 90 days, occurrences 1) get a staleness note for the owner. Every routed/noted item gets `last_seen` refreshed and the action recorded in its Runs log. Items whose `review_by:` date has passed go into the run record as `review due: <path> (said_by: <value>)`; the sweep never retires or narrows an item whose `said_by:` points to a human's words, it only lists it. Also count the `check-result` history entries since the previous run that carry an `overridden:` line, and write `overridden FAILs: <n>` to the run record with their paths (`overridden FAILs: 0` when there are none).

5c. **Conditional re-lint (v0.11 — closes the loop INTO derived artifacts):** if the most recent sync (the newest `opos-auto-sync`/`sync-from-core` commit since the previous review-history run) touched `shared/templates/` or any `.claude/skills/design-*/` path, diff each derived artifact's STRUCTURE against its current template: required frontmatter fields present, required sections present, `tools:` entries valid, provenance stamp present. Structural drift → a `write_proposal` draft per artifact for its owner (never an autonomous edit to consumer-owned files beyond the step-5 threshold). No sync or no template changes → skip with a one-line note.

5d. **Monthly knowledge phase (v0.12 — kb-curator's contract, executed).** On the first run of each calendar month: perform the kb-curator agent's documented sweep (`.claude/agents/company/kb-curator.md` — read `company/knowledge-base/*.md` + the last 50 history entries across all skills) and write its propose-only staging file to `company/knowledge-base/proposals/YYYY-MM-DD-<short-id>.md` (stale articles flagged with triggers; proposed new articles each linked to ≥1 concrete history-entry path; glossary diff). Never edits live KB files — chief-of-staff/coo remain the merge gate. Other runs: skip with a one-line note.

5e. **Who asks for the work (weekly count).** Count the task issues (label `task`, in the repo named by `.claude/task-tracking.config.json`) opened since the previous run (the last 7 days on a first run), grouped by the `asked by:` value in their `## Initiated by` section: `human`, `agent`, `schedule`, or `unrecorded` when there is none. Read them with `gh issue list --label task --state all --limit 200 --json number,createdAt,state,body` (on the `cloud` runtime `gh api repos/<owner>/<repo>/issues -X GET -f labels=task -f state=all -f since=<date> --paginate`) and keep only the issues created after that date. Write one line to the run record, `task origins: human <n>, agent <n>, schedule <n>, unrecorded <n>`, followed by the numbers of the tasks opened by an agent or a schedule that are still open. The `ceo` agent's weekly review reads this line.

6. **Zero open deltas** (normal on a fresh consumer): write a `success` run record with the note `no open deltas` — every run records (RISKS Risk 20 liveness).
7. **Integrate:** commit any remaining record/annotation changes, ff-merge the work branch to the default branch, delete it, push (degraded no-remote mode: local only, noted). Write the run record — prelude present → `./scheduled-runs/`, absent → `./history/`. **On the `cloud` runtime** (the prelude says so) the order differs: write the record FIRST with `integration: pending` and commit it with `git add -f` as the last commit on the work branch (no local ff-merge, no checkout of the default branch), THEN `git push origin HEAD:refs/heads/<default-branch>`, and use the `SESSION_BRANCH` recorded in cloud step 0 if that push is refused (non-force; a refused non-force push is `local-only`), following `shared/cloud-integration.md`: push the session's `claude/*` branch, open a PR and merge it via REST (never `gh pr create`/`gh pr merge`); a merged PR needs nothing more written; if the merge is refused, leave the PR open and record it per the single `integration:` rule in `shared/cloud-integration.md` (a follow-up commit setting `integration: pr-open <url>`). When reading records, reconcile any `integration: pending` against the merged `[opos-run]` PR. That fallback is untested in the cloud runtime — the open-PR outcome is expected, not exceptional.

7b. **Release the run lease** (`lease.mjs release --key process:review-history`). Also do this on every early stop above (step 6 included).

`--dry_run`: run steps 1–5d read-only (the knowledge phase prints its would-be proposals without writing), print the full triage table (entry → classification → intended action), act on nothing, write nothing.

## Outputs

- Local STARTER fixes applied as `chore(core): review-history — ...` commits; upstream proposals via `propose-to-core`; backlog drafts for oversized deltas; reconciled PR states; every touched entry transitioned or annotated with a dated note.
- A run record on every run, including zero-delta runs.

## Failure modes

- **`gh` unavailable** — steps 2 and 5's upstream routing degrade: reconciliation and propose-to-core are skipped with notes; local triage still runs.
- **Classification fetch failure** — the affected deltas stay `open` with a note; never guessed.
- **propose-to-core fails mid-invocation** — its own fallback path handles it (draft + issue + ledger); this skill records the outcome and moves on.
- **Push to the default branch refused on `cloud`** — not a failure of the run: `shared/cloud-integration.md` applies; outcome is `success` when the REST merge lands, `partial` when the PR is left open or nothing could be pushed.
- **Concurrent run collision** (RISKS Risk 22) — the work branch is dated; a second same-day run finding the branch present stops with a `partial` record.

## Related

- Process definition: `./PROCESS.md`
- Run records: `./history/` (manual) and `./scheduled-runs/` (scheduled)
- Downstream skill: [`propose-to-core`](../propose-to-core/) (upstream routing) and its ledger (`../propose-to-core/proposals/README.md` — writer constraints)
- Schema source: root `CLAUDE.md` "Self-improvement log schema" (`delta_target`, `upstream_pr` fields)
- Owner agent: [`coo`](../../agents/company/coo.md)
