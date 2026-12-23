# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html).
In `0.x.y` releases breaking changes are allowed.

## [0.26.0] - Unreleased

Agents now write so that the human who owns the work can follow and check it, every standing rule says who made it, agents never weaken their own safeguards without a human's approval, and a company can keep a memory its humans can read and correct.

### Added

- **Company memory: the `memory` skill** (`.claude/skills/memory/`). It keeps the durable facts, decisions, preferences and lessons of day-to-day work in `company/memory/`, written for the humans, so that the next session does not have to ask again. `init` creates the folder once from two new templates: `shared/templates/MEMORY-README.md.tmpl` (the company's rules: what is never remembered, the entry format, where a rule carries `Said by:`, `Scope:` and `Review by:`, the journal and calibration) and `shared/templates/MEMORY-INDEX.md.tmpl` (the index an agent reads first). `remember` runs at the end of a working session or when a human says "remember this". It starts from the remote default branch, in place or in a fresh worktree that it removes afterwards, holds two leases, and makes two commits: `chore(memory): YYYY-MM-DD` with the memory changes and a journal entry, then the run record on its own, so reverting a run keeps its record. Before the memory commit, `scan.sh` checks the staged diff for amounts, payment details, credentials and contact details. The scan fails closed and never prints what it matched. It also applies the company's own patterns from `company/memory/scan-extra.txt`, and `OPOS_MEMORY_SCAN_EXTRA` can add a further pattern file on top, never in place of it. The run ends with the journal's summary lines, each shown as a `>` quote line, in the report shape, and an `AskUserQuestion` prompt asking whether anything in it is wrong, where a correction is typed as the free-text answer (a `founder-action` issue when no human is present). `.claude/CLAUDE.md` gains "Company memory is a lead, not evidence": read `INDEX.md` first, check an entry's source before an action above R0, and let the source win when the two disagree. The steward owns the new skill, and its census counts it and the two templates. `copier update` never ships or touches `company/memory/`. New tests: `.claude/skills/memory/scan.test.mjs`, and a test in `ui/tests/test_copier_config.py` that `company/memory/` never ships while the skill and its templates do (#105, #107).
- **Risk 45 in `RISKS.md`: company memory is a second copy of what the company learned.** It names the exposure (amounts, credentials, contact details or a customer's words landing in memory, and a wrong rule spreading to every later session), the mitigations (the never-remember list and the scan, which are safeguards under invariant 6) and what the scan cannot catch (#105, #107).
- **Never-automate invariant 6: safeguards.** An agent never weakens a check that watches agents without a human's explicit approval of that specific change. Covered: the hooks in `.claude/settings.json` and the scripts they run; the gate scripts skills stop on (`lease.mjs`, `worktree-finish.mjs`); the lease `enforce` mode; every `OPOS_*` variable that switches a check off or points it elsewhere; and `check-result` with the `result-checker` definition. Where the memory skill is installed, its scan, the company pattern file and `OPOS_MEMORY_SCAN_EXTRA` are covered too. The lists of always-human actions name it; where a list spells the safeguards out, it is the same set. They are in `RISKS.md`, `.claude/CLAUDE.md`, the README, the steward's invariants, its decision-class step and its explicit-approval tier, the autonomy policy (the §1 table, Rule 3, §5 and §11), `eng-reviewer`'s review item 3, `result-checker`'s plan-phase rule 7, `check-result`, the `ceo`, `rnd-lead` and `eng-lead` definitions, the R&D charter (`departments/rnd/CLAUDE.md`) and the decision-rights rule that `design-department` and `design-subdept` give a new department. `rnd-lead` no longer rates the safeguards as ordinary ops scripts. The other department leads' R3 rows list only their own zone's actions (#103, #107).
- **Two rules on writing for the human** (`.claude/CLAUDE.md`). "Nothing is written to be hidden from the human": everything an agent writes is in words that the human who owns the work can follow, and a report or an escalation is held back only on that human's word, with the hold (who asked, why, until when) written on the task issue. "Reports to a human follow one shape": the answer or decision first, then how it was verified (the `check-result` verdict line, or "not checked"), then the one to three limitations that could change the reader's decision, in plain words, with detail linked rather than pasted. The steward's status reports and escalations follow both (#101).
- **Provenance on standing rules.** "A standing rule says who made it" (`.claude/CLAUDE.md`): a rule that outlives its task names its author, its scope and a date to review it by, and is applied no wider than that scope. A rule that blocks reasonable work is still followed and is raised with its owner, never worded or routed around. The steward's correction capture records `said_by:`, `scope:` and `review_by:` on a lesson, and `shared/templates/BACKLOG-ITEM.md.tmpl` documents them as optional fields (#102).
- **Who asked for each task.** `task-register` step 8 writes `asked by:` into the issue's `## Initiated by` line (`shared/templates/task-issue.md.tmpl` carries the field): `human`, `agent <name>` (with `from #<n>` when another issue led to it) or `schedule <process>` (#104).
- **An invisible-character check in the `propose-to-core` pre-gate** (`.claude/skills/propose-to-core/invisible-sweep.mjs`, with tests run in CI). A zero-width character inside a name passed the blocklist and could not be seen by the reviewer. Clean needs exit 1 and the `SWEEP CLEAN` line; an error exits 2 (#90).

### Changed

- **`review-history`.** Step 1 reads the safeguard state (each `OPOS_*` variable in the `env` block of `.claude/settings.json`, and the lease `enforce` value) into the run record, and lists any value that changed since the previous run as `safeguard changed: <name> <old> → <new>`. Step 5's sensitive paths, which the run never fixes by itself, add `.mcp.json`, `.claude/lease.config.json`, every script a hook runs, everything under `.claude/agents/` and, where the memory skill is installed, its scan and the company pattern file. Step 5b lists the items past their `review_by:` date as `review due:` (it never retires or narrows a rule a human made) and counts the `check-result` FAILs a human overrode. The new step 5e counts the task issues opened since the previous run by who asked for them: `task origins: human <n>, agent <n>, schedule <n>, unrecorded <n>` (#102, #103, #104).
- **`review-history`: open upstream proposals with no ledger row.** Such a PR was invisible to dedupe and reconciliation; the weekly run now lists it in its record (#94).
- **`check-result`: a FAIL the maker believes is wrong.** The maker no longer argues past it by rewording the claim, narrowing the brief or spawning more checkers until one passes. It puts the claim, the verdict and its own reason to the human who holds the decision, in one question. Only that human may go ahead despite the FAIL, and the history entry records `overridden: <who> — <pointer to their words>` (#102).
- **`check-result`: the re-check loop for a multi-file subject is bounded.** A fix to a multi-file subject includes a search of every file for each changed statement. From the second FAIL, the checker marks each failure blocking or non-blocking. The rollback of a failed R2 action still comes first (#84).
- **`check-result`: a note that reports a check quotes the verdict.** It quotes the VERDICT, claim and methods lines and copies any stated limit, because a paraphrase tends to come out wider than the verdict (#85).
- **`task-complete`**: the summary is written in the report shape (#101).
- **`ceo`**: the weekly review reads the `task origins:` line and tells the human CEO when the share of tasks opened by agents or schedules rises, listing the open ones (#104).
- **`adopt-proposal`: step 2 in a dialog.** When the decision is asked in a dialog, the full SKILL.md and PROCESS.md are printed first, and the items that need attention go in the question (#83).
- **`design-process`: one proposal per skill when a draft-mode design splits.** The proposals are linked in their frontmatter, and `adopt-proposal` checks every one of them first and moves the set in one commit (#86).
- **`task-complete`: the changelog of a shared range.** When several tasks or scheduled runs share the commit range, the changelog keeps only this issue's commits, found by their issue trailer, and the missing-trailer warning covers only untagged commits that touch its files (#92).
- **A cloud run opens at most one upstream PR.** A cloud session can push only the one branch it was given, so `propose-to-core` opens one upstream PR per run. `shared/cloud-integration.md`, `propose-to-core` and `review-history` say how to group related defects into it, how to record them in the ledger and how to fall back (#82).
- **`propose-to-core`: branch names.** A branch is named from the file slug and the defect slug, without a date, so two proposals on one file on one day no longer share a name. A collision is checked on the repository being pushed to, before the redaction gates (#87).
- **`propose-to-core`: the author's name and e-mail are separate blocklist lines,** so each can match. Only the public name of a CI service or coding agent may be left out, and every name left out is listed for `redaction-reviewer` (#88).
- **`propose-to-core`: sending an existing draft has a named path.** A draft's own ledger row no longer makes dedupe skip the send. Sending a draft is interactive only, and both redaction gates run again (#89).
- **`propose-to-core`: the pre-gate greps.** Both run in a UTF-8 locale, outside shell wrappers, and only exit 1 counts as clean. The planted-hit controls run first (#91).

### Fixed

- **`worktree-finish.mjs` no longer refuses a clean worktree in a large repository.** Git's output overflowed the default buffer, and the script reported that as exit 1. The buffer is larger, and a spawn error is named in the message (#95).
- **`check-result`: a framed claim says only what the subject says.** The claim points to the document's own sentence and adds nothing to it. Other questions go in the new `open_questions` input, which `result-checker` answers without counting them toward the verdict (#76).
- **Cloud step 0 enters the right repository.** A cloud session with several repositories attached starts outside all of them. `auto-sync`, `review-history` and `schedule-process` now enter the checkout whose origin is the repository named in the prompt (`shared/cloud-integration.md`) (#93).

### Migration

`copier update` does not touch the following consumer-owned files, so bring them in line by hand:

- **`company/policies/autonomy-and-decision-rights.md`**: Rule 3 in §1 says "The five OPOS never-automate invariants" and §11 says "the five never-automate invariants". Change both to six, and add "weakening a safeguard: hooks, their scripts, gate scripts, `OPOS_*` switches, lease enforce mode, check-result and the result-checker definition" to each list. In the §1 table's R3 row, add "**weakening a safeguard** (rule 3 below)" before "company priorities". In §5, change "Access, adopting an agent, schedules and money have no ladder." to "Access, adopting an agent, schedules, money and safeguards have no ladder." (#103, #107)
- **`.claude/agents/rnd/eng-reviewer.md`**: in review item 3, replace the v0.25.0 clause "or send outside the company (invariant 4)?" with "send outside the company (invariant 4), or weaken a safeguard (invariant 6: a hook or the script it runs, a gate script, the lease `enforce` mode, an `OPOS_*` opt-out, or `check-result` and the `result-checker` definition)? Weakening a safeguard needs the human's explicit approval of that specific change on record." (#103)
- **`.claude/agents/rnd/rnd-lead.md`**: in the `description:` line, change "anything a customer sees, contracts)" to "anything a customer sees, contracts, weakening a safeguard)". In the decision table, change "Ops scripts and automation in this repository" to "Ops scripts and automation in this repository, except the safeguards in the R3 row". In the R3 row, add "weakening a safeguard: a hook in `.claude/settings.json` or the script it runs, a gate script (`lease.mjs`, `worktree-finish.mjs`), an `OPOS_*` switch, the lease `enforce` mode, `check-result` or the `result-checker` definition", and cite "never-automate invariants 1, 3 and 6" (#107).
- **`.claude/agents/rnd/eng-lead.md`**: rename the bullet "Access management is R3, always." to "Access management and safeguards are R3, always.", and add to its list "weakening a safeguard (a hook or the script it runs, a gate script such as `lease.mjs` or `worktree-finish.mjs`, an `OPOS_*` switch, the lease `enforce` mode, `check-result` or the `result-checker` definition: never-automate invariant 6)" (#107).
- **`departments/rnd/CLAUDE.md`**: in the decision table, add "(not the safeguards under R3)" after "ops scripts with tests in the leased area" in the R0 row, and add "weakening a safeguard (a hook or the script it runs, a gate script, an `OPOS_*` switch, the lease `enforce` mode, `check-result` or the `result-checker` definition: never-automate invariant 6)" to the R3 row (#107).

## [0.25.0] - 2026-11-20

The console's error pages no longer echo what a request sent, and several skills were corrected where their text did not match how they run.

### Fixed

- **Console error pages reflected request text (security).** The 400 and 500 pages of `ui/console.py` put the error message into HTML unescaped. A validator's message quotes the rejected value and query values arrive percent-decoded, so a crafted link such as `/activity?since=%3Cscript%3E...` ran script in the console's origin, with read access to every console page; binding to loopback does not prevent this, because the operator's own browser follows the link. Both errors now return a fixed `text/plain` body with nothing from the request or the exception in it, and the cause of a 500 goes to the server log as `unhandled <type>: <repr of the message>`. Every response written through `_write` (every page and every error) now also carries `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. New tests: `ui/tests/test_console.py`. Proposed by a consumer ([#69](https://github.com/Koroqe/OPOS/pull/69)).
- **The lease command was missing from the scheduled command manifests.** `review-history` and `auto-sync` take a run lease as their first step, but the `commands:` manifest in their `PROCESS.md`, from which `/schedule-process` derives a routine's allowed commands, did not list it. A scheduled run had to either refuse its own first step or run a command outside its declared list. Both manifests now list `Bash(node .claude/skills/lease/lease.mjs:*)`. Proposed by a consumer ([#74](https://github.com/Koroqe/OPOS/pull/74)).
- **`design-process` draft mode contradicted itself.** It said steps 10-11 "run normally", but step 10 lists the new process in the owner's `owns_processes:` and marks the backlog item `designed`, both of which belong to adoption. In draft mode step 10 is now skipped: step 9 already sets the item to `state: drafted`, and `/adopt-proposal` step 4 does the rest. Step 11's history entry now uses `status: n/a` when `proposed_delta` is `none` and `status: open` otherwise, as the history schema requires, instead of always `applied`. Proposed by a consumer ([#78](https://github.com/Koroqe/OPOS/pull/78)).
- **`company-setup` step 8's token check could never pass.** It searched every `*.md` file in the repository for unsubstituted template tokens and expected zero matches, but framework docs describe the token syntax, so a fresh scaffold returned dozens of matches and a real leftover placeholder was lost among them. The check now searches only the consumer-owned files the setup writes (root `CLAUDE.md`, `company/`, `departments/`). Proposed by a consumer ([#79](https://github.com/Koroqe/OPOS/pull/79)).

### Changed

- **`check-result` 0.2.1** step 2: the maker points the checker to every source the claim rests on, including older documents the maker cited, not only to the subject. The checker re-establishes a premise taken from such a source where the fact lives; the cited source is not evidence, and its other content is not part of the claim. `SKILL.md` gains the same quick fact. Field report: a week-old cited "record does not exist" premise was already false when a new triage repeated it ([#54](https://github.com/Koroqe/OPOS/pull/54)).
- **`check-result` 0.2.1** step 5 is now "Maker — record": the checker is read-only, so the session that spawned it writes the verdict block and the history entry from the returned verdict (`actor:` names the checker, and the body says who wrote the entry). The step named no writer before, and a check could end with a verdict and no history entry. `SKILL.md`'s last quick fact says the same. Proposed by a consumer ([#75](https://github.com/Koroqe/OPOS/pull/75)).
- **Cloud routines are named per repository.** `/schedule-process` now registers a `runtime: cloud` routine as `opos-<process-name>-<repo-slug>` (the repository name, lowercased, limited to `[a-z0-9-]`). The routine list is account-wide, so a bare `opos-<process-name>` collides as soon as one account serves a second repository, and a lookup by name alone could update, disable or count another repository's routine. Every lookup (the idempotency step and the GHA mutual-exclusion check in `schedule-process`, the cloud branch of `unschedule-process`, the cloud liveness check in `list-scheduled-processes`) now matches the name and the routine's `sources` repository; a routine with a matching name on another repository is never updated, disabled or counted. A routine with the legacy bare name is still recognized when its source repository is this one. Proposed by a consumer ([#77](https://github.com/Koroqe/OPOS/pull/77)).
- **`LICENSE`** names the copyright holder in full. The license is still MIT, and `LICENSE` is not copied into generated companies, so consumers see no change ([#80](https://github.com/Koroqe/OPOS/pull/80)).

### Migration

- None required. Existing cloud routines with the bare name `opos-<process-name>` keep working: they are still recognized when their source repository is this one. A `review-history` or `auto-sync` routine registered before this release keeps its old command list until it is registered again with `/schedule-process`.

## [0.24.2] - 2026-10-23

Task files are now always readable by the console and the ones already broken can be repaired, and `lease.mjs commit-gate` no longer authorizes a commit on a lease its own heartbeat just released.

### Fixed

- **`lease.mjs commit-gate`** computed the allowed scope from the cached leases before its heartbeat renewal and ignored the renewal's result. If the heartbeat yielded a lease (the clone had fallen behind the base) or found it revoked, the gate still printed OK and exited 0, so a commit went through from a stale clone with no live lease. The gate now re-derives the scope after the heartbeat, from the leases it held before it (a heartbeat can only shrink authorization), and refuses when a staged path lost its cover. The exit code is the lost covering lease's own result: 5 if one was revoked, else 3 if one yielded, else 4; it is still only a warning under `enforce: warn`. A lost lease whose scope the staged paths do not need does not fail the gate. If the heartbeat itself aborts the process (no network or auth, exit 6/8), that exit is returned as before. The decision is a small pure function with unit tests.
- **Blank rows on the console Tasks page.** Task files were rendered by hand from `shared/templates/TASK.md.tmpl`, and four defects came out of that one step: the template's instruction comment was kept above the opening `---` fence; a blank line was left before the fence; a title containing `: ` made the unquoted YAML value invalid; and ` #` inside an unquoted value either swallowed the closing `]` of a list or silently cut the title short. The console reads frontmatter strictly and returned nothing without saying so, so a consumer saw rows with only an issue number (many task files, several of them hit by more than one defect) and no title, departments, date or owner. The template now starts with the fence, and the new renderer quotes every free-text value. The task reader in the console now recovers the values it can from such files instead of dropping them, and when it cannot guarantee that every word of a value is kept, it shows its best value with a warning. That covers a comment line that carries words inside a value or after a closing quote, text that no key owns in a file that does not parse, duplicate keys, a `[` list that never closes, a line indented under another key that starts with a task key name, a key line that YAML reads as part of another value, and a line-break character (U+0085, U+2028, U+2029) outside quotes. A non-numeric or infinite `issue_number` is a warning and the file name is used, never an error. Only `depts`, `success_criteria` and `related_skills` are read as lists, `created` and `completed` stay text (an invalid date cannot raise), and wrapped values, `- ` bullet lists, quoted commas, and unquoted values cut short at ` #` are handled.

### Added

- **`node shared/scripts/task-state.mjs write-task`**, the one supported way to create `tasks/<N>.md`. Every title, criterion and list item is written as a YAML double-quoted scalar (including characters YAML would fold or reject, such as line separators and C1 controls), an existing file is left unchanged, bad input and unknown flags exit 2 with a one-line message and write nothing, a failed write exits 1 with a one-line message and leaves no temp or partial file (on a filesystem without hard links the file is created exclusively instead), a missing template exits 4, and the file is re-read after writing (exit 5 and the file this run created is removed if the title does not round-trip). `owner` and `state` are quoted like the title, so values such as `no`, `on`, `123` or `0x1f` round-trip as text. Dates must be real calendar dates (year 1 or later), every flag except `--criterion` may be given only once, `--title` and `--depts` are required and the title is a single line, each flag takes the next argument as its value, the file is created without overwriting a concurrent writer, and a task that already exists under `tasks/closed/` is left alone. A template token the script does not know is left blank with a note on stderr.
- **`python3 -m ui.repair_tasks`** repairs task files that are already broken: dry run by default (exit 3 when repairs are pending), `--apply` to write, exit 1 when a file cannot be repaired. The repair makes exactly these changes: it removes a BOM, blank space and the old template's instruction comment before the opening fence (a slot of that comment may hold its token, nothing, or only words that appear, in order, on one line of the file after the opening fence; any other text there makes the file "edit by hand"); it puts back a ` #` comment YAML cut off a value; it gives an empty, `null` or all-comment title the text of the body's heading (or of the comment); and it writes a number or boolean of a rewritten key as its text. ACLs and Linux file attributes (`chattr +a`, `+i`) are only found when the file is written, so the page can say "repair" where `--apply` then reports "cannot repair"; a temp file the run cannot remove is reported as `left temp file <path>: <reason>` and the run exits 1. It rewrites only the keys the reader could not take as written, each as one quoted scalar or quoted flow list. Only the lines of those keys change (a comment line with no words inside one is removed with them); the fence lines, every other frontmatter line and the whole body stay byte-identical, and the file keeps its line endings (LF or CRLF). One grammar for every file, whether it parses as YAML or not: the repair reads a flagged key's own lines, never a value YAML made of them, and rewrites a key only when those lines are a plain one-line value, for `depts`, `success_criteria` and `related_skills` a one-line `[a, b]` list of plain items, or for those three a block list of plain `- item` lines. A value is plain when it does not start with one of `! & * " ' [ { | > % @`, a backtick or a backslash, nor with `- `, `? `, `: `, `,` or `#`, its line holds no U+0085, U+2028 or U+2029 and no tab before the value, and (in a list) the item does not read as a mapping (`a: b`). Anything else is "cannot repair" and the message names the check, the key, the line and the reason. The first item of a block list may sit on the key's own line (`key: - first`); in a file that does not parse, a one-line value of a scalar key that starts with an indicator character (`[Bug] login fails`, `@home`) is kept as its literal text when that key's own line does not parse on its own; a `title` whose whole value is a `#` comment is the comment's text. An item of `depts` that holds a ` #` comment is refused, not restored (it would become a name the console rejects). The console shows such a department as YAML reads it (`ops` for `ops #core`), with the warning. Also refused: so is a key that is not a task key, and any frontmatter with an anchor, an alias or an explicit tag (for those YAML's value is not the text of the line). The repair never drops a word, removes no key, and adds only a missing `title`, taken from the body heading. Before writing, every top-level key is compared with what YAML read in the original (when it parses). The repair changes a value in exactly these ways, each checked exactly: (1) a value YAML cut at a ` #` regains exactly the comment text it cut; (2) a title that was empty (blank, `~`, `null`, or all comment) takes the body's heading, or, when the comment holds words, the comment's own text; (3) a number or boolean of a rewritten key is written as the text of its line (`true`, `yes`, `1_000`, `0x1F`), accepted only when YAML reads that text as the same value and type. An impossible date such as `2026-02-30` needs no change: it is text under the console's loader before and after. Null, `""` and `[]` are one empty value. Any other change is refused with `check "backstop": the value of "<key>" would change; edit by hand`. It writes a file only if the new frontmatter parses with the console's loader and with PyYAML's standard `safe_load`, has no key that is not a task key (unless the original parse had it), misses no task key that an original line starts with, every value the console shows is unchanged, the reader has no warnings left, and every word of the original file from the opening fence onward is still there in order. A comment line that carries words inside a value, a line no key owns, a duplicate key, a list that never closes, or a recovery that would lose a word makes it refuse the file ("cannot repair", exit 1, file untouched). The new text goes to a temp file made with `mkstemp` in the file's own directory, the file read for the decision stays open until the replace is done or refused (so its inode cannot be freed and reused by another file), the target is looked at again just before it is replaced (same file, not a link, same bytes) and skipped if it changed. A full disk or an I/O error removes the temp file (one it cannot remove is reported with its path), counts that file as "cannot repair" and the run continues to its summary. A file `--apply` could not replace is refused up front with its reason: a symlink, a hard-linked file, a file with an immutable or append-only flag, a file in a directory the user cannot write to, one that carries immutable or append-only flags, or one that is sticky and holds a file of another user while the user is neither the directory's owner nor root (looked at again just before the temp file is made), and anything that is not a regular file (a FIFO or a device is never opened for reading). A `tasks/` directory that cannot be listed prints `cannot list tasks/: <reason>` and exits 1. A key line whose first colon is not followed by a space or tab (`state::`) is refused (`check "keys"`): the repair never guesses a key set. A rewritten file keeps its permission bits (a read-only file stays read-only), and a symlinked task file is reported as "cannot repair <file>: symlink (a link is never replaced by a regular file)" and never replaced. Any other error on one file is reported as "cannot repair <file>: internal error: <one line>" and the run goes on to its summary.
- **Console warning.** A recovered task shows a "frontmatter recovered" marker in the Tasks table, and its page lists what was wrong. It shows the repair command only when the repair would rewrite the file, and "edit the file by hand" otherwise; a warning the repair will not clear (an unusable `issue_number`) is a separate note beside the advice, never a change to it. The page asks the same function `--apply` runs (`decide`, on the file's raw bytes, symlink check included), so the two follow one code path; what neither can know beforehand is a full disk, an I/O error, an ACL or a Linux file attribute. A test checks the page against the on-disk outcome over many generated files.

### Changed

- **`task-register` 0.2.0** step 11 calls `write-task` instead of substituting template tokens by hand, and states the exit codes.
- **`shared/templates/TASK.md.tmpl`** no longer carries the instruction comment before the fence (one YAML comment line inside the frontmatter points to the renderer), and `depts` is rendered as a whole list.
- The task reader shows a blank `completed` or `owner` as empty rather than the text `None`, and reads null (`~`, `null`, a blank value), `""` and `[]` as one empty value, without a warning.

### Migration

- Run `python3 -m ui.repair_tasks` from the repository root to preview which task files need repair, then `python3 -m ui.repair_tasks --apply`. Files that are fine are not touched. A file the repair refuses (exit 1) keeps its original text and is still shown by the console with a warning. When the company uses leases, take a `path:tasks/**` lease before `--apply`.

## [0.24.1] - 2026-10-23

The steward no longer recommends `git stash` for syncing a checkout.

### Changed

- **Steward Dispatch step 4** gains one sentence after the shared-index guidance: never `git stash` to sync or tidy a checkout. In a shared checkout a stash carries another session's work away, and the stash stack (`refs/stash`) is shared by every worktree of a repository, so a `stash pop` in one worktree can apply another's entry. Separately, in a linked worktree on git 2.15 a `git stash && git merge --ff-only && git stash pop` sequence was observed once to leave the index with thousands of staged deletions while every file on disk was intact (a bare `git commit` would have committed those deletions). The cause was not established and this is not claimed as a git bug. The guidance is to commit your own paths first, then merge.
- **`sync-from-core` 0.2.1** step 1: a dirty tree now aborts with "commit your own paths first; if the dirty paths are another session's, wait for it; do not stash" instead of "commit or stash first". Proposed by a consumer ([#70](https://github.com/Koroqe/OPOS/pull/70)). `auto-sync` already said "Do not stash" and is unchanged.

### Migration

- None required.

## [0.24.0] - 2026-10-22

A session now removes its own merged git worktree instead of leaving it behind.

### Added

- **`shared/scripts/worktree-finish.mjs`, a deterministic worktree cleanup (zero dependencies).** Worktrees piled up because nothing ever removed them once their branch was merged; a consumer had about twenty, most long merged. The script is a dry run by default (`--apply` removes), targets the current worktree or `--path <dir>`, and `--all-merged` lists or removes every merged, clean linked worktree and skips the rest (a target that errors is reported as SKIP; the run never aborts mid-way). It refuses with a distinct exit code and a one-line message when the target is the main checkout (10), has uncommitted or untracked changes (11; read with `--untracked-files=all --ignore-submodules=none`, so user git config cannot hide a file; edits hidden by `skip-worktree` or `assume-unchanged` are found with `git ls-files -v` and compared to the index, a sparse-checkout absence is fine), has ignored files other than known OPOS local state, cannot have its ignored files enumerated, or contains a nested git repository anywhere below it (12; git does not descend into those, so the whole tree is walked and no subtree is skipped, allow-listed ones included; the allow-list is `.DS_Store` files, `*.pyc` directly in `__pycache__`, a `node_modules` git itself reports as an ignored directory, and OPOS state), whose HEAD is not an ancestor of `refs/remotes/origin/<default branch>` after a fetch (13; the default branch is detected, never hardcoded), holds leases (14), is locked (15; read from the repository's worktree admin directory, so it works when the directory is missing), contains the process's own cwd (16, `--apply` only), is not a worktree of this repository (20), has a non-empty `.claude/.current-task` (21: another live task remains in that worktree, in `--path` and `--all-merged` mode alike), or has another worktree inside it (22). Exit 17 means removal failed or could not be verified, 18 the default branch or fetch is unavailable, 19 `--path` is not a worktree of this repo. The ignored-file allow-list covers the framework's own per-clone state (`.claude/.sessions/`, `.claude/.opos-update-*`, `.last-update-check`, `.update-probe`, lease state, `.clone-id`, task caches); `.claude/scratchpad.md` and `settings.local.json` are user content and block removal. Removal uses `git worktree remove` on git 2.17 or newer and `rm -rf` on older git and then deletes only the target's own `worktrees/<id>` admin dir (never a global `git worktree prune`, which would orphan another worktree whose directory is temporarily missing), re-runs the status, hidden-edit, ignored and nested checks right before the delete, confirms the target is gone from `git worktree list` and every other worktree is still listed (else 17), then `git branch -d`; never `-D`, never a remote branch. Only when git reports the branch "not fully merged" (it judges against the main checkout's HEAD, while the merge is already proven against `origin/<default>`) is the ref dropped with a guarded `git update-ref -d`; any other branch error keeps the branch and exits 17. Not covered, as with git's own `worktree remove`: commits reachable only from the target's HEAD reflog (a detached HEAD that is not on origin/<default> is refused by 13), and, on git older than 2.17, a file created in the milliseconds between the final re-check and `rm -rf`. Round-3 hardening: exit 23 when more than one worktree record or admin dir claims the target's directory (git older than 2.20 lets `worktree add` reuse a registered path whose directory is gone; the stale merged record used to pass against the new clean directory and the removal deleted both admin dirs and an unpushed commit), in every mode, and `--path` never picks one record by list position; the removal deletes only the admin dir named by the target's own `.git` file after confirming it is the only match and its HEAD is the checked HEAD. Exit 24: a record whose directory is missing is skipped by `--all-merged` and refused by `--path` unless `--unregister-missing` is given, which unregisters only that record, keeps its branch and reports "unregistered (directory missing)" rather than "removed". Hidden-edit detection also compares on-disk size (and exec bit) to the index stat data, so a size-changing or mode-changing edit is caught even under a lossy clean filter (a same-size edit under such a filter is not, the same blind spot as `git status`). A failing `git status` is exit 26 with git's message instead of "not a repo". `--all-merged` skips (25) a brand-new worktree whose reflog shows only its creation (a live session's fresh worktree is trivially "merged"); `--path` is unaffected. Tests (`shared/scripts/worktree-finish.test.mjs`, 48) build throwaway origins and worktrees with real git, include a regression test for each review finding, and run under git 2.15; added to CI's `node --test` list.

### Changed

- **`task-complete` 0.3.0** gains a last step 17: when no other active task remains in the worktree and its work is merged and pushed, remove it and its merged branch with the script, from the main checkout. A refusal is reported, never forced.
- **Steward permission tiers.** Removing the session's own merged worktree and branch is part of finishing its own work (Notice tier). Only removal through `worktree-finish.mjs`'s gates is Notice: a hand-rolled `rm -rf` stays under Explicit approval, and removing worktrees the session did not create (`--all-merged` over others') is added to the Confirm tier. The Hard refuse "deleting other people's branches" means remote or shared branches; deleting fully merged LOCAL branches together with their worktrees via `--all-merged` is Confirm. The `tools:` frontmatter is unchanged.
- **`.claude/CLAUDE.md`** git rule gains one line stating the same.

### Migration

- None required. To clear an existing backlog: `node shared/scripts/worktree-finish.mjs --all-merged` to preview, then add `--apply` (Confirm tier, as the worktrees are not the session's own).

## [0.23.0] - 2026-10-21

The steward now asks the human directly, and a hook checks that it did.

### Added

- **Human prompts go through `AskUserQuestion`.** A new steward section makes every decision or action the human owes an `AskUserQuestion` call before the turn ends, in interactive sessions. Prose such as "reply `1` or `2`" or a "What I need from you:" list is text the human can scroll past, and a law firm waited a month for an answer that sat in one. The section sets the shape: one question per item, at most 4 per call and more in consecutive calls, context plus the issue link in the question, the recommended option first with its cost, steps or draft text in `preview`, and "Done, verify it now" / "Not now" for actions the human must perform. The answers are acted on in the same turn; an answer that names a specific outbound action approves that action only. Anything still owed stays a `founder-action` issue (Capture duty 3 is unchanged and remains the only prompt in headless, scheduled and subagent contexts, where `AskUserQuestion` does not exist). First-touch gains step 6: after the greeting, the open `founder-action` issues owed by the current human (`--assignee @me`, plus the company's owner-label mapping if its root `CLAUDE.md` declares one) are asked, deadline first, at most 4, with the remainder counted in one line. Fresh scaffolds and an unauthenticated `gh` skip it silently. `.claude/CLAUDE.md` carries one bullet pointing at the section.
- **`shared/scripts/human-prompt-gate.mjs`, a `Stop` hook.** At the end of a turn it analyses only the FINAL assistant message (`last_assistant_message` from the Stop input, else the last assistant message in the transcript, read from the end of the file, never in full) and blocks the stop once when that message asks the human for something in prose. Earlier messages of the turn are not re-checked, so a request from an earlier stop is not flagged again after a background-task wake-up; a leftover prose request in a final message that follows an `AskUserQuestion` call still blocks. English and Russian patterns live in one exported `CTA_PATTERNS` array and match addressed forms only: sentence-initial imperatives (reply, answer, choose, confirm, approve, let me know, type "approve"; ответь, подтверди, дай знать ...), headers ("What I need from you", "Next step for you", "Action required", "Что нужно от тебя"), direct questions (Should I, Want me to, Can you, Which ..., Хочешь ...; any paragraph for the strong forms, the closing paragraph for the rest), "needs your decision / approval / sign-off", a standalone "your call", and a founder-action addressed to the reader. Reporting text such as "should respond with 200", "routes answer 'unauthorised'" or "column of type `numeric`" does not match. Only paired fenced code blocks are ignored (a stray ``` hides nothing), so paste-prompts do not trigger it. `stop_hook_active` prevents loops, the hook reads `last_assistant_message` because the transcript can lag, and every error exits 0 silently. `OPOS_HUMAN_PROMPT_GATE=off` disables it. Claude Code gives a `Stop` hook no signal for headless runs, so a headless run may spend one extra turn; the block message tells the model to file `founder-action` issues there. Tests: `shared/scripts/human-prompt-gate.test.mjs` (in CI).
- **`human-prompt-gate` pattern adjustments (still 0.23.0).** Russian past tense «Пришли ответы / деньги / письма» no longer blocks; «пришли» is an imperative only with an addressee or object («пришли мне / сюда / вывод / результат»). New forms: sentence-initial "Please <action verb>" (sign in, log out, check, click, run, paste, reply, confirm, approve; "Please note" and "Please be aware" pass), lead-ins addressed to the human ("What's left for you:", "Two things for you:", "Your step:", «Тебе осталось:», «Твой шаг:»), and short closing questions ("Merge or hold?", "OK to send?", "I need your OK before ...", "Waiting for your go", «Отправляем?», «Подтверждаешь?»; a colon no longer lets a question escape: «Как поступим с инвойсом: платим сейчас или ждём?»). Negations pass: "does not need your approval", "Nothing here needs you", "What I need from you: nothing", "Action required: none", «Нужно от тебя: ничего». Tests added in `human-prompt-gate.test.mjs`. The `hooks.Stop` and `hooks.UserPromptSubmit` rationale in `required-settings.json` now describe the check accurately.
- **`human-prompt-gate` round 4 (still 0.23.0).** Quoted third-party text no longer triggers any rule: «…», “…”, a straight-quoted "…" span (only where the opening quote follows whitespace, an opening bracket, a colon, emphasis marks `*` / `_` or a dash, and the closing quote is followed by whitespace, punctuation, `*` / `_` or a dash, so an inch mark like `5"` never opens a span), '…' of 3+ words, `>` blockquote lines (except a callout, see below), and the rest of the sentence after `error:` / `error was:` / `error message:` (up to the sentence end or a spaced dash or hyphen) are stripped first (a 1-3 word quote right after reply / answer / type / say stays, so Reply "go ahead" still blocks, as does an instruction followed by a quoted draft). A negation ("nothing", "nobody", "no action", «ничего», «никто») now neutralises a "needs your ..." request only inside its own clause, ended by `;` `.` `!` `?`, " but ", " however ", " so ", ", а ", ", но " or a dash. «Пришлите» (plural/formal imperative, never past tense) always blocks; «пришли» is unchanged. Tests added.
- **`human-prompt-gate` round 5 (still 0.23.0).** Stripping quoted text no longer fuses the next sentence (a span that ends a sentence leaves ` . `); `said` / `says` / `replied` / `responded` are no longer lead words (reported speech is an action handed to the reader), `error` / `error was` / `message` remain and stop at a dash; a `>` line with an explicit action-required callout is kept; `5"` and `'90s` are not quote openers; a quoted answer token may be up to 6 words (`Type "yes, merge it now"`). A negation clause now also ends at `,` `:` ` - ` and `, and`; the bare ` so ` boundary is `, so` only. Tests added.
- **`human-prompt-gate` round 6 (still 0.23.0).** Bare `message:` is no longer a lead word (it swallowed real requests such as "I drafted the client message: please review it and approve"); only `error:`, `error was:` and `error message:` strip the rest of the sentence. A single quote does not open a quoted span before a common elision ('em, 'cause, 'til, 'tis, 'twas, 'n, 'bout, 'round). Known limit, accepted: an unbalanced curly opener still pairs with the next closing quote. Tests added.
- **`human-prompt-gate` round 7 (still 0.23.0).** Straight-quoted error texts wrapped in markdown emphasis or set off by dashes (`*"Deployment failed. Please check the build logs."*`, `**"..."**`, `printed—"..."—`) are stripped again. A `>` blockquote line is kept when, after removing the `>` and emphasis marks, it starts with any `en-header` / `ru-header` phrase ("Action needed", "Next step for you", "Нужно от тебя" ...; the same list as the rules) or holds one of the earlier callout keywords; plain blockquoted quotes still pass. The `error:` strip also stops at a spaced ASCII hyphen, so `Error: build failed - please paste STRIPE_KEY into the settings.` blocks. Tests added.

### Changed

- **Settings reconciliation appends missing hook entries to an event the consumer already uses.** `required-settings.json` gains `hooks.Stop`. A consumer with no `Stop` key receives it as before. `reconcile-settings.py` now also appends a manifest hook entry to an existing `hooks.<Event>` array when no entry there runs the same script (matched by script file name, otherwise by exact command), without editing, reordering or removing anything the consumer wrote and without duplicates. This also delivers the `SessionStart` entries earlier releases could not add to a consumer that already had a `SessionStart` array. An explicit alias list (`LEGACY_COMMAND_ALIASES`) marks the legacy inline `python3 -c` scheduler re-arm command as the same hook as `scheduler-rearm-notice.mjs`, so a settings file that still carries it is not given a second re-arm reminder; the `.claude/settings.json` shipped to new scaffolds now uses the `.mjs` entry. `permissions` is still never written. Tests: `ui/tests/test_reconcile_settings.py`.

### Known issues

- OPOS hooks are registered with project-relative paths, so a session opened in a subfolder (for example `departments/finance/`) gets `Cannot find module` from every OPOS hook, including the new `Stop` hook. Pre-existing and not fixed here; tracked in [#67](https://github.com/Koroqe/OPOS/issues/67).

### Migration

- None required. The `Stop` hook reaches a consumer through the next settings reconciliation (`sync-from-core`, `auto-sync`, or the unattended updater). To switch it off for a machine, set `OPOS_HUMAN_PROMPT_GATE=off`. A consumer whose root `CLAUDE.md` tells agents to end reports with "reply 1 or 2" style instructions should reword them to refer to the steward's new section.

## [0.22.2] - 2026-10-21

One consumer-proposed fix ([#65](https://github.com/Koroqe/OPOS/pull/65)).

### Fixed

- **`adopt-proposal` deleted every bundle file except SKILL.md and PROCESS.md** ([#65](https://github.com/Koroqe/OPOS/pull/65)). Step 4 moved only those two files into `intended_placement:` and then deleted the bundle folder. Anything else the design shipped was lost with it: a routine prompt, a launch checklist, a build spec, nested bundles, and the cover sheet `PROPOSAL.md` with its consultation record and UNVERIFIED list. Step 2 now lists every file in the bundle folder, nested bundles included, with where each one will land, so the human sees all of it before deciding. Step 4 moves every bundle file except the cover sheet into the placement, moves the cover sheet to `<placement>/proposal-record.md` so the decision record survives, and deletes the bundle folder only once step 2's listing shows every file moved. Skill text only; no code changed. Files lost in earlier adoptions are not restored by this release: if the bundle had been committed, they are in the parent of its `feat(core): adopt <name> process from draft proposal` commit.

## [0.22.1] - 2026-10-19

Two consumer-proposed fixes ([#63](https://github.com/Koroqe/OPOS/pull/63), [#64](https://github.com/Koroqe/OPOS/pull/64)).

### Fixed

- **Scheduled cloud runs never reached the default branch** ([#64](https://github.com/Koroqe/OPOS/pull/64)). A Claude Code cloud routine session can push only to the `claude/*` branch it was assigned, and the cloud proxy blocks GraphQL, so `gh pr create` / `gh pr merge` fail there too. Every `review-history` and `auto-sync` run on the `cloud` runtime therefore left its record and edits on a session branch that a human had to merge by hand. The new `shared/cloud-integration.md` defines the fallback. A new step 0 records the session branch before anything else. After a refused push to the default branch, the run pushes that branch, opens a PR and merges it over REST (`gh api`). The committed record says `integration: pending`, and `review-history` reconciles it against the merged PR. If the merge is refused, the PR stays open and a follow-up commit sets `integration: pr-open <url>`. If no PR can be opened, the record says `local-only`. A record that is on the default branch counts as integrated, whatever its `integration:` value says. An `auto-sync` run that hits conflicts never pushes to the default branch and never opens a PR: it pushes only its session branch and files the conflict issue, as on other runtimes. An open conflict issue holds later runs, but an unmerged record PR never does. `review-history` also reads records still sitting on open PRs from earlier runs. The command manifests gain only three narrow REST write patterns (`-X POST repos/*/pulls`, `-X POST repos/*/issues`, `-X PUT repos/*/pulls/*/merge`) plus `git remote get-url`, never a bare `-X POST repos/*`, and a test asserts that. `/schedule-process` now writes the fallback instruction into the cloud routine prompt it composes. **Existing cloud routines need two additions to their prompt by hand:** those patterns in the allowed-command list, and the fallback sentence. A routine prompt is not a framework file, so `copier update` cannot change it. See "Existing routines" in `shared/cloud-integration.md`.
- **CI did not run the stalled-loop notice tests** ([#63](https://github.com/Koroqe/OPOS/pull/63)). `shared/scripts/scheduler-rearm-notice.test.mjs`, shipped with v0.22.0's `[opos-loop]` notice, is now in CI's `node --test` list.

## [0.22.0] - 2026-10-16

Six consumer-proposed fixes ([#57](https://github.com/Koroqe/OPOS/pull/57)-[#62](https://github.com/Koroqe/OPOS/pull/62)).

### Added

- **A notice when the self-improvement loop has stalled** ([#59](https://github.com/Koroqe/OPOS/pull/59)). The SessionStart notice script now also prints one `[opos-loop]` line when `proposed_delta` entries that `review-history` would select are older than 14 days and `review-history` has no run record in that window (or none at all). Until it runs, no recorded fix reaches local files or upstream, and a company that never registered it looked exactly like a fresh scaffold. The steward's greeting now must show a `STALE: review-history` Loop line when the notice is present and offer to run or register it first. File-only, fail-open, silent when there is nothing to say.

### Changed

- **The steward finishes its own reversible work instead of asking** ([#61](https://github.com/Koroqe/OPOS/pull/61)). Committing within the session's own lease scope, fast-forward merge of its own branch, non-force push of its own commits, closing the task issue it took after a `check-result` PASS, and releasing its own leases are now Notice tier. For that work the risk class wins over a stricter tier. Releases, force-push, history rewrites, destructive operations, anything outside the lease scope, and the top risk class still need a human. Gate exit codes must be checked explicitly (never behind `;`, a pipe, or `|| true`), and in a checkout shared by two live sessions commits use `git commit -- <paths>`.

### Fixed

- **`task-update --status` could empty an issue body** ([#57](https://github.com/Koroqe/OPOS/pull/57)). Step 9 piped the status patch into `gh issue edit --body-file -`; when the canonical `**Status:**` line was missing the helper refused, but `gh` still ran on empty input and replaced the body with nothing. The step now stages through files and chains with `&&`, and a missing status line leaves the body untouched with a notice (outcome `partial`) instead of aborting after the comment is posted.
- **`PROCESS.md.tmpl` frontmatter was not valid YAML** ([#58](https://github.com/Koroqe/OPOS/pull/58)). The `## Verification` section added in v0.20.0 had been spliced into the middle of a frontmatter comment, so a process copied from the template had an unparseable frontmatter (empty owner in the console, scheduling validator failure) and no Verification heading. The comment is restored and the section sits in the body between `## Steps` and `## Done when`. A new test renders the template and checks it parses.
- **Cloud routines were flagged for re-arming** ([#60](https://github.com/Koroqe/OPOS/pull/60)). Registrations with a `cloud:<trigger_id>` routine id are hosted and durable, like `gha:` ones; the SessionStart re-arm notice no longer asks to re-register them. CI now runs the new test.
- **The lease registry failed through proxies that reject numeric-ID repository paths** ([#62](https://github.com/Koroqe/OPOS/pull/62)). Hosted cloud sessions answered HTTP 403 once a registry passed 100 comments, so every lease command exited 6. Claims are now read page by page over `repos/<owner>/<repo>` paths, and label listings use the REST issues endpoint instead of GraphQL. An unreadable predecessor registry now prints a warning instead of silently hiding its live leases. Remaining GraphQL-backed call sites in other skills are listed in the PR and not changed here.

## [0.21.2] - 2026-09-23

### Fixed

- **Companies already up to date still receive missing settings.** The unattended driver only ever runs its installed copy, so the v0.21.1 fix alone would reach a company's `.claude/settings.json` only at the release after next. The driver now also reconciles settings when there is nothing to update: idempotent (nothing missing, nothing committed), stands down while a lease covers the file, adds only missing non-permission keys, and commits the result as `chore(sync): reconcile .claude/settings.json with OPOS <pin> (automatic)`. This heals every company that applied v0.19–v0.21.1 unattended.

## [0.21.1] - 2026-09-23

### Fixed

- **The unattended updater never delivered settings changes.** `.claude/settings.json` is consumer-owned, so `copier update` never touches it; a release that adds a hook or a settings key reaches a company only through `reconcile-settings.py`. `sync-from-core` and `auto-sync` always ran it, but the script-based driver introduced in v0.19 (`opos-auto-update.mjs`, the `sync-opos` job) did not — so no settings change since v0.19 reached any company unattended. Measured on the canary: v0.21.0 applied, its `UserPromptSubmit` hook and `autoCompactWindow` absent. The driver now runs the merge after `copier update`, inside the same commit. Unchanged contract: it only adds missing non-permission keys, never overwrites a value the company set, and never writes permissions.

Companies that already applied v0.20.x or v0.21.0 unattended receive the missing keys with this release.

## [0.21.0] - 2026-09-23

### Added

- **A context-size notice before the next expensive turn.** A `UserPromptSubmit` hook (`shared/scripts/context-budget-notice.mjs`) reads the session's own transcript and, once the conversation passes 150k tokens of context (then every further 100k), tells the human and the steward: every request now re-reads all of it, so a new topic belongs in a fresh session and a continuing one wants `/compact`. Once per band, zero model requests, fail-open. Thresholds: `OPOS_CONTEXT_NOTICE_AT`, `OPOS_CONTEXT_NOTICE_STEP`.
- **`autoCompactWindow: 250000`** in `shared/templates/required-settings.json`. On 1M-window models Claude Code otherwise compacts at about 967k tokens. Verified three ways: the official model-config documentation (settings key, 100k–1M), `--autocompact` in `claude --help`, and the key in the shipped binary. A consumer's own value is never overwritten.
- **The steward's "Context economy" rules:** one topic per session (write a handoff to the task issue, then `/clear`); delegate multi-step grunt work (investigations, sweeps, syncs, long Bash sequences) to a subagent with a fresh context; never run a sync in the main thread; never read a large file whole.
- **`check-for-updates/check.mjs`** — the manual update probe as one Bash call. It reports only a **newer** release (semver): the old procedure reported any *different* tag, so a consumer pinned ahead of upstream's latest release would have been told to "update" to an older one. It keeps its own cache (`.claude/.update-probe`) and never touches the session updater's daily flag.

### Changed

- **Nothing invokes `check-for-updates` any more.** `task-register`, `task-update`, `task-complete` and the steward's First-touch ran it on every call, turn by turn: about five requests, each re-reading the whole session context. The daily SessionStart updater (v0.19.0) owns routine checks; the skill is on-demand only.
- **`sync-from-core` runs in a subagent**, and applies every pending release in one run.
- The session updater's per-clone `.git/info/exclude` list now also covers `.claude/.update-probe` and `.claude/.sessions/`.

### Why

Measured at the reference consumer from its local transcripts: one interactive session ran 28 hours across five unrelated topics, reached 925k tokens of context with zero compactions, and alone was 80% of a week's usage — 81% of its 244M tokens were spent at more than 400k context, where a single `git status` re-reads ~0.9M tokens. The usage dashboard's "16% from /check-for-updates" was mostly attribution (it charges everything after a skill to that skill; a `copier update` sync run inside that session followed the check), but the skill's turn-by-turn execution and its "different, not newer" comparison were real defects.

### Migration

- A consumer without a `UserPromptSubmit` key receives the hook automatically from `sync-from-core` / the updater's settings reconciliation, and `autoCompactWindow` likewise when unset. A consumer with its own `UserPromptSubmit` hooks keeps them and must add `node shared/scripts/context-budget-notice.mjs` by hand (the additive class never rewrites an existing value).

## [0.20.0] - 2026-09-23

An operating-model change. The agents were organised like a human company: an escalation chain (`eng-lead → rnd-lead → coo → ceo → human`), "design a sub-role when load justifies it", and "a deliberation costs ~15 calls, reserve it". Every hop was a wait paid in human attention, while an agent instance costs cents. At the reference consumer this showed up as a growing `founder-action` queue that was mostly errands an agent could have done with one-time access, finished work waiting days on a single "click", and lead agents carrying spend thresholds ("> $X") that nobody had ever set — so they escalated everything. This release moves decisions to whoever holds the right for that **risk class**, and puts an independent checker between agents and the world, because the costliest agent mistakes are confident false claims, and a fleet multiplies those as fast as it multiplies output.

### Added

- **`company/policies/autonomy-and-decision-rights.md` (STARTER).** Decision classes by risk, not rank: **R0** reversible and internal (act), **R1** visible to the team (act and report), **R2** costly to undo or production (act only after a checker PASS), **R3** money, anything a counterparty sees, access, contracts, hiring, adopting an agent, priorities (a human decides; the agent prepares it to one click as one `founder-action` issue). Escalation goes straight to the holder of the right. Also: a holders table only a human edits, maker/checker, the earned-autonomy ladder (`off → shadow → on` + cap, moved only by the holder), role vs worker (scale by instances; a new role needs a new zone), C-level agents as governance, dispatch over the issue queue, durable runtimes, model tiering, a thresholds section (unset = R3), and adoption switches — **R2 autonomy ships off** (R2 is handled as R3 until a human switches it on). The five never-automate invariants are never lowered; ladder actions under an invariant stop at `shadow`.
- **`result-checker` agent** (company tier, `opus`). Re-establishes a claimed result by a different method than the maker used — the live system, the primary source, a recomputation — and returns `PASS | FAIL | UNVERIFIABLE` with evidence. Tools are exactly `Read, Grep, Glob, Bash, WebFetch`: no `Write`, `Edit` or `Task`, pinned by a unit test.
- **`check-result` process** (owner `coo`). The maker/checker gate: a fresh checker instance before any R2 action and any "done" above R0; at least two methods for R2; only PASS unlocks; `UNVERIFIABLE` keeps the action one class higher.
- **Operating-model fields in `PROCESS.md.tmpl`** — optional `executor:`, `checker:`, `decision_classes:`, `autonomy_ladder:`, plus a `## Verification` body section. Documentation fields; nothing enforces them at runtime.
- **"Zone and decision rights" in `AGENT.md.tmpl`**, and a Decision rights section (new `<<DECISION_RIGHTS>>` token) in `DEPARTMENT.md.tmpl` and `SUBDEPT.md.tmpl`.
- **A "Decide by risk class, not by rank" principle in `.claude/CLAUDE.md`**, so the posture reaches existing consumers on their next sync.
- **Steward dispatch.** `chief-of-staff` routes each queue item by zone → owner, executor (agent / agent after an access grant / human), decision class per action, and lease; independent items go to parallel workers.

### Changed

- **`ceo`**: keeper of priorities and metrics, weekly strategy review, arbiter of zone conflicts between agents; prepares R3 decisions for the human CEO instead of approving work.
- **`coo`**: operator of the agent fleet — queue and dispatch health, stuck work, leases, runtime, process SLAs; now lists `lease` and owns `check-result`.
- **`ops-manager`**: designed processes declare executor, checker and classes; designed agents have a zone; "consult with purpose".
- **Department leads** (`commercial-`, `finance-`, `legal-`, `people-`, `pr-lead`): owners of a zone's process portfolio and metrics, with a Decision rights table; R0/R1 without asking. The unset "$X" thresholds point at the policy's thresholds section; the commercial "major deal" threshold is dropped (anything a counterparty sees is already R3). "Sub-roles when load justifies" is replaced by role vs worker.
- **R&D agents** (`rnd-lead`, `eng-lead`, `eng-reviewer` — STARTER): R&D does infrastructure through registered resources, R2 after a PASS; access gaps become `acquire-resource` requests for the whole class of task; product code in another repository is orchestrated, not edited from here. **`eng-lead` moves to `sonnet`** (execution roles on the faster model; leads, the reviewer and the checker stay on `opus`).
- `design-process` drafts the new PROCESS fields; `design-agent` applies a zone test and states the model-tiering default; `design-department` / `design-subdept` fill `<<DECISION_RIGHTS>>`.
- `deliberate-decision`, the consumer README, `company/decisions/README.md` and RISKS 27: "reserve for decisions whose stakes justify the cost" becomes "spend with purpose" — the test is whether a full panel changes the outcome. The guidance on when not to use it is kept.
- Starter department charters: Decision rights tables and the role-vs-worker rule.
- `chief-of-staff`'s framework counts brought current: 28 skills, 15 agents, 19 templates.

### Hardened after a consumer's adversarial review

Before release, a consumer adopted the policy and had four of its lead agents attack it (59 findings). The generic lessons are folded in:

- **Access management is R3, always.** Writing secrets, creating/changing/revoking access, aliases and memberships, and new or changed scheduled workflows were R2 in the first draft — against never-automate invariants 1 and 3. A granted access no longer lowers any class: only *using* it can be R1/R2.
- **Nothing derived lowers a class.** A triage, a plan or a dispatch projection is a hint; the acting agent classifies each action; the policy wins. Choosing the higher class when unsure is never a violation, and a process may gate more strictly than its class.
- **R2 = plan check before, result check after**, with rollback on a result FAIL (`check-result` gains a `phase`).
- **Checker evidence is pointers** (path, hash, query), never client data, correspondence or personal data. **A PASS is evidence for the responsible human**, not a replacement of their check for client, money and document classes.
- **Own area** = a live lease scope and, where tasks carry owner labels, the session's human as owner. R3 is one decision per issue, but per-message send approvals keep their own process channel; R1/R2 reports go to the issue, chat gets digests, R3 asks are batched per human per day.
- **The ladder was tightened**: classes defined positively, a per-draft compliance checklist in `shadow` whose failure resets the streak, a never-laddered list (outbound a client contract bars, securities/investment-solicitation content without counsel's opinion, accepting or changing terms), anyone demotes / only the holder promotes, automatic demotion on edits, FAILs, complaints and unsubscribes, an independent checker call per output in `on`, and a company-wide outbound pause flag.
- **Capacity**: a decision order (more workers → a process → a new role with its own zone → a human) and a default cap of 3 concurrent workers per role until a spend ceiling is set.
- **Access grants** carry an owner, an expiry, a revoke command and a listed task class; `browser-cdp` profiles are one per service and never the owner's personal mail or messengers; a break-glass second admin is named; one-shot revocations are verified from another session.
- Deleting client data and moving it to a new service or region are R3; scheduled runs act only within both their `authority:` list and their class, and widening `authority:` is R3; until a consumer syncs, the steward's permission tiers keep governing commit, push, release and destructive actions.

No agent's `tools:` line changed. Tool grants are never-automate invariant 1 and need their own human sign-off; leads without `Task` state that `check-result` is run by the session that dispatched them.

### Migration

- **CORE** (all company-tier agents, the five department leads, templates, design skills, `.claude/CLAUDE.md`, the new agent and skill) arrive with your next sync.
- **The policy** lives under `company/policies/**`, which is `_skip_if_exists`: it arrives on your next sync **as a new file**, and is yours from then on. Fill in §3 holders, §10 thresholds and §11 adoption switches. Nothing turns R2 on by itself.
- **STARTER files you already have are not touched**: `.claude/agents/rnd/*` and `departments/*/CLAUDE.md`. To adopt the new versions, copy the R&D agents and the charters' "Decision rights" sections from this release (or ask the steward to merge them).

## [0.19.3] - 2026-09-23

### Fixed

- **The daily updater's runtime files no longer show up as untracked in existing companies.** Their ignore lines shipped in `.gitignore`, which is consumer-owned and never updated after scaffold, so only new companies got them; in the canary consumer the files appeared in `git status`, one `git add -A` away from a commit. The script now registers them in the clone's own `.git/info/exclude` on every run, which reaches every company with no migration.
- **A clone that caught up is reported as updated** even when an even newer release is still inside its 24-hour wait. Before, that run said nothing although the clone had just moved to a new version.

## [0.19.2] - 2026-09-23

### Fixed

- **A literal `path:` lease conflicted with its own siblings, and a root-level literal file could never be leased at all.** `literalPrefix()` returns the *parent directory* for a wildcard-free path — that's correct for its own doc comment, but `conflicts()` used it for every path-vs-path comparison, including two plain files. So `path:company/policies/a.md` and `path:company/policies/b.md` (found live in a consumer: a new policy file could not be leased because an unrelated sibling policy file was already leased) were reported as contending for the same resource, and a root-level literal like `path:CLAUDE.md` got prefix `''`, which `startsWith`-matches every other path lease — making a root file impossible to lease while ANY path lease was held anywhere in the repo. `conflicts()` now only applies the prefix-overlap heuristic when both sides are real globs (contain `*`/`?`); two literals conflict only when they are the same path, and a literal against a glob is tested with the glob's own `RegExp`. Regression tests in `keys.test.mjs`.

## [0.19.1] - 2026-09-23

### Fixed

- **The unattended updater no longer waits for the whole repository to be idle.** It took a `path:**` lease, which conflicts with every path lease anywhere in the repo. At the reference consumer about 19 path leases are live at any given moment, so v0.18.3 was deferred night after night and would never have been applied. It now applies the release, lists the live path leases, and stands down only when one of them covers a file the release actually changes; leases on unrelated folders no longer block anything. `process:auto-sync` is still taken, so two drivers never run at once. Residual: someone can take a lease on a changed file in the few seconds between that check and the push (RISKS 43).

## [0.19.0] - 2026-09-23

### Added

- **A daily in-session updater that actually updates.** A SessionStart hook runs `shared/scripts/opos-session-update.mjs`. Once a day per clone — its own flag `.claude/.opos-update-check`, plus a lock so parallel sessions never both run — it starts a silent background job. The job:
  - checks upstream for a release newer than the repo's pin *on the remote*;
  - if one exists and is at least 24 hours old, gets it applied: by triggering and waiting for the repo's `sync-opos` job where that is switched on (the only safe place on Windows), otherwise by running the same updater locally in a throw-away clone on Linux or macOS;
  - fast-forwards the local clone to the remote, so every machine that opens a session ends up on the latest version without anyone pulling. It fast-forwards only, and only on the default branch; git refuses to touch files someone is editing, and then the job leaves the clone alone;
  - stays silent: one line at the next session start, only if something was updated or needs a human.

  It exists because the previous in-session mechanism, `check-for-updates`, only printed a notice, and only when the model chose to follow a prose instruction. At the reference consumer it left no run record at all while the company fell 14 releases behind; all 14 of its updates were applied by hand.

### Migration

- New consumers get the hook from `shared/templates/required-settings.json`. **An existing consumer with its own `SessionStart` hooks must add `node shared/scripts/opos-session-update.mjs` by hand** — the additive class never rewrites a value the consumer already set; `sync-from-core` reports the gap.

## [0.18.3] - 2026-09-23

### Fixed

- **The updater could have commented on — or closed — a human's issue.** It found its own `[opos-auto-sync]` issues through GitHub search, which is fuzzy: it tokenises and ignores brackets. At the reference consumer a human issue titled "…OPOS… auto-sync…" sat right next to the updater's issues; on this occasion the phrase search did not match it, but nothing guaranteed that. The updater now lists open issues and matches the exact `[opos-auto-sync] <tag>:` title prefix itself, for both deduplication and closing. Unit tests pin the case with that real issue's title.

This release touches no workflow file, so every consumer's updater applies it by itself.

## [0.18.2] - 2026-09-23

### Fixed

- **An escalation that a human resolved stayed open forever.** When a release is escalated (for example because it changes a workflow file) and a person then applies it, the next automatic run finds the repository up to date — but only the *applied* path closed `[opos-auto-sync]` issues. The *up-to-date* path now closes them too, with a comment naming the version the repository is on.
- **The nightly run no longer depends on a field the schedule event may not carry.** The default branch was read from `github.event.repository`, which scheduled runs may not include; it now falls back to `github.ref_name`, which is the default branch on a scheduled run. (The script already had a fallback, so no run was affected.)

This release changes `sync-opos.yml`, so — by design — every consumer's updater will escalate it rather than apply it: apply it once with `sync-from-core`. It is also the first release to exercise that escalation path live on the canary.

## [0.18.1] - 2026-09-23

### Added

- **A canary consumer that every release passes through first.** The README had long claimed "the maintainer's own instance is the canary", but the framework repo cannot be one: it has no `.copier-answers.yml`, so no update driver runs against it. `Koroqe/opos-canary` is a real consumer scaffold with the unattended updater switched on. Each release is dispatched to it immediately, so a release that breaks the update path shows up red there within minutes, well inside the 24-hour window before consumers apply it. This release is the first one to go through it. Documented in `MAINTAINER.md` and, briefly, in the consumer README.

## [0.18.0] - 2026-09-23

Automatic updates, for real. Until this release no consumer had a working unattended update path — checked against the reference consumer's entire history, every one of its 14 updates was applied by a person or an interactive session.

### Added

- **`sync-opos` is now an unattended updater.** It runs nightly on GitHub's Linux runners and is switched on with one repo variable (`gh variable set OPOS_AUTO_SYNC --body on`); scheduling is never self-registered (invariant 3). Logic lives in `shared/scripts/opos-auto-update.mjs` — plain Node, no LLM, no API key, no cloud app, no third-party action. It applies a release by itself only when that is provably safe:
  - `copier update` exits 0;
  - `verify-sync` confirms no local customisation was reverted;
  - there are no conflicts;
  - no workflow file is touched.

  Anything else turns the run red and files one `[opos-auto-sync]` issue with the exact fix; that issue is updated rather than duplicated, and closed automatically once a later run succeeds. Releases wait 24 hours before they apply. Where leases are in use, the run holds `process:auto-sync` and `path:**`, so it never updates under a live editor.
- **Contribution PRs are always based on fresh upstream code.** `propose-to-core` used to cut its branch from the contributor fork's own `main`, which is only as fresh as the last "Sync fork" click — producing PRs based on old code that could silently revert newer upstream work. It now best-effort syncs the fork with the contributor's credentials, then branches from upstream regardless and pushes to the fork. A stale fork no longer matters.
- Unit tests for the updater's decision logic, run by CI.

### Changed

- `auto-sync`'s one-driver-per-repo preflight reads the `OPOS_AUTO_SYNC` switch. The old test — "is `schedule:` uncommented" — would refuse on every run now that the schedule is always present.
- The consumer README's "Updating from upstream" section recommends the path that actually works, says plainly what the cloud routine needs, and tells Windows users to sync under WSL.

### Removed

- The `peter-evans/create-pull-request` dependency. The driver no longer opens PRs; it commits clean updates and escalates the rest through issues, which matches the `auto-sync` authority (`commit`, `push`, `file_issue`).

## [0.17.4] - 2026-09-23

### Fixed

- **Two sentences in `sync-from-core`’s Windows route shipped with their commands missing.** v0.17.3’s text read "then commit there, the branch back from , and verify…" and "materialise the fetched tree with to verify it". The maintainer wrote the edit through a double-quoted shell string, so the shell executed every backtick-quoted fragment and replaced it with its (empty) output. The fragments that executed were `git fetch` (harmless) and `git read-tree -u --reset` and a path (both failed without effect); nothing but the text was damaged. The two sentences are restored. Every other file edited in the v0.16.6–v0.17.3 series was checked for the same damage; none was found. Maintainer note: prose containing backticks is never passed through a double-quoted shell string.

## [0.17.3] - 2026-09-23

### Fixed

- **The documented Windows sync route had no safe place to verify.** v0.17.0 told Windows consumers to run `copier update` under WSL and fetch the commit back, and told them to run `verify-sync` — but `verify-sync` only inspected the working tree, and WSL usually has no `gh`. The obvious workaround, materialising the fetched tree with `git read-tree -u --reset` and verifying that, silently overwrites uncommitted work. It did exactly that during this release's own verification, costing a policy edit that happened to be recoverable. `verify-sync --rev <commit>` now judges a sync commit against its parent without touching the working tree (`--from` defaults to the parent's pin), and the route in `sync-from-core` is: fetch, `verify-sync --rev FETCH_HEAD`, and merge only on exit 0. Tested on a clean sync commit (0), and on a real destructive native-Windows run both uncommitted (2) and committed (2).

## [0.17.2] - 2026-09-23

### Changed

- **`task-update` and `task-complete` gate with `acquire`, not `check`.** Found by reading a consumer's request against what v0.17.0 actually does: they wanted every task a session works on to carry a visible 🔒 claim at the start and a 🔓 at the end. Under `issue:` enforcement `warn` — the default, and the right one until a company has checked every runtime can reach its registry — `check` merely logs a missing lease and returns `0`. So a session updating an *existing* task never took a lease, left no claim on the issue, and was not stopped by another session holding it. `acquire` fixes all three: it is a no-op if this session already holds the task; it takes the lease and posts the claim if the task is free; and it refuses with `2` if another session holds it, **in every enforcement mode**. Collision protection on tasks therefore no longer waits on flipping `issue:` to `on`.

## [0.17.1] - 2026-09-23

### Fixed

- **A lapsed lease no longer stops its own holder.** `check` returns `5` both when a lease was taken by someone else and when it simply lapsed during a long pause. The callers' rule was "stop writing immediately", which is right for the first case and pointless friction for the second. Callers now `acquire` again: `0` means it had merely lapsed and nobody took it, so carry on; `2` means someone else holds it, so stop and report who. This is safe because `acquire` performs the full conflict check. It is also what makes arming `issue:` enforcement reasonable for a company whose sessions routinely go quiet for longer than the TTL.
- **`stage2.mjs` scenario A no longer assumes an empty repository.** Run against a live consumer, the whole-tree lease was — correctly — refused because a real session was editing another folder at that moment. The test counted that as a failure. It now fails only if the whole-tree lease is blocked by the test's *own* already-released lease. A live editor elsewhere blocking `path:**` is exactly the protection the lease exists for.

## [0.17.0] - 2026-09-23

Stage 2 of the lease protocol: the framework now takes leases itself, instead of relying on agents to follow a rule in prose. This is also the release that makes the claims v0.16.6 retracted true — each one is now implemented and tested, rather than described.

### Added

- **The task lifecycle holds leases.** `task-register` acquires an `issue:` lease on the new issue; `task-update` and `task-complete` refuse to write without one (`check`), and `task-update` renews it as a heartbeat; `task-pause` yields it and sets the `paused` label; `task-resume` re-acquires it **before** touching any local state, and refuses — naming the holder — when the task was resumed on another machine. `.current-task` is demoted to a local cache. Verified across two clones against real GitHub (`lease/test/stage2.mjs` scenario L, 15 checks).
- **Scheduled runs are serialised.** `auto-sync` takes `process:auto-sync` and a `path:**` lease after its fast-forward (not before: the freshness gate would otherwise refuse a clone that is behind only because it has not pulled yet) and releases both on every exit path. A losing run writes a `partial` record naming the holder. Because `path:**` conflicts with any path lease, a sync now stands down while any session is editing files. `review-history` takes `process:review-history`, plus `process:propose-to-core` around each upstream proposal, so two machines cannot open duplicate PRs. The guards are verified by scenario A; a full scheduled run under real contention has not been exercised end to end.
- **Exit 9 — not configured — is the upgrade guarantee.** A company that has not run `lease.mjs init-ledger` has not opted in; every lease command exits `9`, and every caller then skips its gate and behaves exactly as before. Pulling this release changes nothing for such a company until it chooses to opt in (scenario N).
- **Registry rotation, and closed-registry detection** — both described in v0.16.0 and retracted in v0.16.6, now built. Past `rotate_at_comments` records, `reap` opens a successor with a `prev` link, points the old registry at it, and closes it. The order is chosen so that running `reap` again repairs a crash at any point. Live leases survive a rotation through the predecessor link; comment ids are repo-global, so the lowest-id tiebreak still holds across the two issues. A registry closed **by hand** makes every command exit `1` with the repair command, because GitHub still accepts comments on a closed issue and the protocol would otherwise keep working against a registry nobody watches (scenarios R, C).
- **`--offline-ok` does what it said.** It is honoured only by `check`, `commit-gate` and `list`; only an unexpired cached lease opens a gate; nothing that writes a claim works offline. It also works in the case it exists for — a cached login makes identity look healthy while the network is down, so the first failing call is the registry read or the claim verify, and both now degrade to offline mode instead of exiting 6 (scenario O, with the registry cache both warm and cold).
- **`shared/scripts/verify-sync.mjs`**, run by all three sync drivers after `copier update`: pin equals target, no rejects, and **no file changed that upstream did not change** — i.e. no local customisation silently thrown away. Tested on a real destructive Windows run (caught) and a clean Linux run of the same update (passed).
- **CI runs the Node tests.** The lease and `task-state` unit tests existed since v0.16.0 but CI never ran them.
- The steward's first-touch reads occupancy (zero network calls) and adds a **Leases:** clause to the greeting; `lease` operations are Auto-tier and `lease steal` is Confirm-tier.

### Fixed

- **`copier update` on Windows silently reverts local customisations — and v0.16.1 told the drivers to accept it.** Found this release by reading a sync diff before committing. It was about to delete a department lead's seven adopted process registrations, committed that same day. Copier re-applies local edits with one `git apply --exclude` per consumer file under a `_skip_if_exists` pattern. At around 1,300 such files the command line overruns the Windows 32K limit, `CreateProcess` fails with `WinError 206`, and copier exits 1 having written the new template but not the local edits. v0.16.1 called that exit "success with a warning". **That is withdrawn:** the exit code was reporting precisely the failure that mattered, and the v0.16.1 `.gitignore` incident was this same bug. All three drivers now treat a non-zero exit as a failure and verify by result; `sync-from-core` documents the WSL route on Windows. RISKS 42 is rewritten accordingly.
- **All five task-skill `PROCESS.md` files rewritten.** They still described v0.6.x single-task semantics and contradicted their own `SKILL.md`; the v0.7.0 array conversion had never been backported. PROCESS.md is the owner-binding-of-record, so the wrong version misled every reader.
- Leftover prose saying these steps use "a portable Python one-liner" — false since v0.16.5 — is removed.

### Changed — risk register

- **RISKS 15** mitigated for opted-in companies · **22** mitigated for opted-in companies (guards tested; full contended run not exercised) · **23** MEDIUM → LOW (double-firing is now harmless) · **30** closed · **41** rotation built, sharding still not · **42** rewritten.

### Migration

- Nothing changes until you opt in. To opt in: `node .claude/skills/lease/lease.mjs init-ledger --create`, then `doctor`.
- On Windows, run `sync-from-core` under WSL (or use the `gha`/`cloud` runtime) once your `departments/`/`company/` tree is large. `verify-sync` will stop the sync otherwise, which is the point.
## [0.16.6] - 2026-09-23

### Fixed

- **Retraction: v0.16.0 claimed things that were never built.** An audit of every statement v0.16.0 made against the code that shipped found six overclaims. They are corrected here, in every copy at once: `RISKS.md`, this changelog, the `lease` skill’s own `SKILL.md` and `PROCESS.md`, the v0.16.0 release notes and PR #31. The immutable v0.16.0 commit message still carries some of them, and this entry is the correction of record.
  1. **RISKS 22** said scheduled processes take a `process:` lease and the losing run stands down. `auto-sync` and `review-history` never call the lease skill; the risk is unchanged.
  2. **RISKS 30** was marked "closed at root". `task-register` still appends to `.current-task` with `>>`; the race is unchanged.
  3. **RISKS 15** was marked closed. Occupancy is visible across machines only for sessions that take a lease voluntarily; task state itself is still per-machine. Downgraded to partially mitigated.
  4. The lease `PROCESS.md` said a registry issue closed by a human makes `acquire` exit 1, and that a ledger closed with a `-next` pointer is followed as rotation. Neither is implemented.
  5. `SKILL.md` and `PROCESS.md` said `--offline-ok` requires an unexpired cached lease. It bypasses the auth check without looking at any cache.
  6. **RISKS 41** said ledger sharding and rotation were "designed in, so the fix is a config edit". Neither exists in code.

  How it happened: v0.16.0 documented the design, including the planned second stage, in the present tense. That tense was then read as a status report. Nothing in the release process compared the docs against the code, and that comparison is what caught these six.
## [0.16.5] - 2026-09-23

### Fixed

- **Three task-lifecycle steps and the SessionStart hook were silently dead on Windows.** They ran `python3 -c "..."`. On a stock Windows machine `python3` resolves to the Microsoft Store app-execution alias, which prints "Python was not found" and exits 49 — so `task-update`’s status-line patch, `task-complete`’s active-list prune, `task-pause`’s prune and the scheduler re-arm notice all did nothing while the skills read as working. Measured on a real machine: `python3 -c` exits 49 while `python` (3.8.6) and `py -3` (3.12.10) both work.
- **The fix is a file, not a third one-liner.** These steps were shell `grep -v … > tmp && mv` chains before v0.7.2 (failed reproducibly on first invocation) and `python3` one-liners after. Two interpreter choices failing the same way is a pattern, not bad luck: logic embedded in a JSON- or shell-escaped string is logic nothing can test or review. The work now lives in **`shared/scripts/task-state.mjs`** (`remove-active`, `add-active`, `list-active`, `patch-status`) and **`shared/scripts/scheduler-rearm-notice.mjs`**, both plain Node, which other shipped skills already require. Behaviour verified directly: non-numeric lines dropped, duplicates collapsed, the file deleted when the last entry goes, a no-op exit 0 when it is already absent, and exit 1 when the canonical `**Status:**` line is missing so the pipeline short-circuits before `gh issue edit`.
## [0.16.4] - 2026-09-23

### Fixed

- **The framework constitution has never reached a single existing consumer, and this is why.** `_skip_if_exists` listed `CLAUDE.md` unanchored. Copier matches those patterns with gitwildmatch, where a pattern containing no slash matches a file of that name **at any depth** — so the entry intended to protect the founder-owned ROOT constitution also froze `.claude/CLAUDE.md`, the CORE file introduced in v0.15.0 for the sole purpose of carrying framework posture to consumers who already exist. Its own header promises exactly that. Every operating principle, global rule and schema line added to it since v0.15.0 propagated to nobody; a consumer on v0.16.3 still had the v0.15.0 text. Found because a rule shipped in v0.16.0 was verifiably absent from a consumer that had just synced four releases in a row. The pattern is now anchored (`/CLAUDE.md`), which leaves the root file consumer-owned and unfreezes the framework one. `company/CLAUDE.md` and `departments/**` are listed separately and are unaffected.
- **Regression guard: `ui/tests/test_copier_config.py`.** A single unanchored pattern silently disabled the framework’s whole delivery mechanism and nothing in the suite noticed. Five assertions now pin the intent: the framework constitution must keep updating, the root one must not, deliberately-frozen `CLAUDE.md` files stay frozen, CORE skills and templates are never frozen, and consumer-owned config stays owned. The first assertion fails against v0.16.3.

### Migration

- Consumers scaffolded before v0.16.4 will receive the accumulated `.claude/CLAUDE.md` delta on their next `copier update` — for most, that is every framework rule added since v0.15.0 arriving at once. Read that hunk rather than accepting it blind; it is the file that governs agent behaviour.
## [0.16.3] - 2026-09-23

### Fixed

- **Identity resolution failed under a GitHub Actions `GITHUB_TOKEN`, and the failure was invisible.** `ghLogin()` called `gh api user`, which an App installation token cannot read — it returns `403 Resource not accessible by integration`. Every scheduled lease-maintenance run therefore exited 6 before doing anything; because such a job is reasonably wrapped in `continue-on-error` (protocol correctness does not depend on reaping), the job reported **success** while performing no work at all. A green check that did nothing is the precise failure class this skill exists to prevent, so it must not be the skill’s own behaviour. In Actions the login now comes from `GITHUB_TRIGGERING_ACTOR`/`GITHUB_ACTOR`; `gh api user` is never called there. Found by dispatching a real scheduled run and reading its step output rather than its conclusion.

### Changed

- **PROCESS.md scheduling guidance:** a maintenance job wrapped in `continue-on-error` must still surface step failures. A job whose conclusion is green while its steps failed is worse than a red one — nobody investigates a green check.
## [0.16.2] - 2026-09-23

### Fixed

- **`shared/templates/gitignore.core` no longer ships a framework-repo-only rule to consumers.** The manifest introduced in v0.16.1 was seeded from the framework’s own `.gitignore`, which ignores its dogfooded `scheduled-runs/` records. For a CONSUMER that rule is actively harmful: the constitution requires one run record per scheduled run, and observers find them with `git ls-files`, so a consumer that ignores them has processes whose traces never reach git — detectors then find zero by construction and report health while the company is blind. Caught within minutes of shipping v0.16.1, by the very drift report v0.16.1 added: it dutifully told a consumer it was "missing" the one rule it had deleted on purpose. The rule is now absent from the manifest, with the reasoning inline so it is not re-added by someone tidying up.
- **`lease acquire` now widens the scope of a lease you already hold.** Re-acquiring your own lease with a wider `--scope` silently kept the original scope, so a holder who legitimately needed one more path got a `commit-gate` refusal (exit 7) for a lease it already held, fixable only by releasing and re-acquiring. A gate that cannot be satisfied by doing the right thing teaches people to bypass the gate. Widening only — paths are added, never dropped, so this cannot quietly shrink a scope another step depends on.
## [0.16.1] - 2026-09-23

### Fixed

- **`.gitignore` is now `_skip_if_exists` — `copier update` was reverting consumers own ignore rules.** Found by applying v0.16.0 to a live consumer and reading the diff before committing. The update replaced `.gitignore` wholesale and silently removed every consumer-added rule: their `.env` line (a live secret-leak risk), per-tool `.state/` caches, draft folders — and re-introduced a run-record ignore pattern the consumer had deleted on purpose, because it hid exactly the scheduled-run files their constitution requires and left a detector finding zero by construction. `.gitignore` is the one CORE file every consumer inevitably edits, so it cannot be framework-owned. The framework set now ships as **`shared/templates/gitignore.core`** (which does update), and both sync drivers **report** missing framework rules rather than applying them — a consumer may have deleted a rule deliberately, and re-adding it behind their back is how an observer goes blind.
- **Sync drivers verify the update by its RESULT, not by copier exit code.** `copier update` was observed exiting 1 on Windows (`WinError 206`, from a subprocess spawned after the work is done) having applied every file correctly and advanced the pin. An unattended `auto-sync` that trusts the exit code escalates a successful sync as a failure while the pin has already moved — the worst of both states. Both `sync-from-core` and `auto-sync` now check pin-equals-target, expected files changed, and `.rej` count: a non-zero exit with a moved pin and no rejects is success-with-warning; a zero exit with an unmoved pin is a failure. New RISKS **42**.
## [0.16.0] - 2026-09-22

### Added

- **`lease` — cross-session, cross-machine mutual exclusion (the `.current-task` blind spot, closed).** An OPOS company is written to by several actors at once: interactive sessions on different machines, scheduled jobs, CI bots, cloud routines. Until now none of them could see what the others were doing, and the three signals that *looked* like occupancy each meant something else — `.claude/.current-task` is per-machine and gitignored, `assignee` means ownership rather than occupancy, and the issue-body `**Status:**` line is written through an unguarded read-modify-write. The new skill introduces one primitive: a **lease over a key**, taken before the first write to any shared area. Four key types — `issue:<owner>/<repo>#<N>`, `path:<glob>`, `process:<name>`, `branch:<name>` — with `path:` conflicting on glob OVERLAP in either direction, so a lease on a parent folder blocks a lease on a child. The store is a claim comment on GitHub, the only coordination plane every runtime can reach; ordering comes from GitHub's server-assigned monotonic comment ids (read → post → settle → re-read → lowest id wins → loser deletes its own comment).
- **The gate is an exit code, not a convention.** `0` ok, `2` conflict, `3` stale clone, `4` no lease, `5` revoked, `6` no auth, `7` scope violation, `8` clock skew. Two of those carry most of the value: **exit 3** refuses a lease to a clone that has fallen behind — *before* work starts rather than at push time, which is the class where a stale clone serves scheduled jobs and reports success; **exit 7** (`commit-gate`) refuses staged paths outside the lease's declared `--scope`, turning "only commit what you wrote" from a habit into a number.
- **Crash recovery with no daemon.** Expiry is authoritative and reaping is cosmetic: `acquire` beats a corpse whose TTL has lapsed even if no reaper has ever run. This is deliberate — a design whose correctness depends on a scheduled job firing inherits every way that job can silently stop firing. `reap` only tidies records and reconciles the index label in both directions.
- **Staged enforcement.** `enforce` accepts a string or a per-key-type map; in `warn` mode every would-be refusal returns 0 and is appended to `.state/would-block.jsonl`. That file is the evidence a human reads before switching enforcement on — a refusal rate that would have blocked legitimate work is a design bug, and warn-mode is the only way to see it before it costs a working day. `OPOS_LEASE_ENFORCE` overrides per invocation.
- **Setup is one command.** `lease.mjs init-ledger --create` opens, labels and pins the registry issue and records its number. `ledger.repo` may stay `null`, in which case the skill reuses `repo` from `.claude/task-tracking.config.json` — the repo is configured in exactly one place.
- **`.claude/lease.config.json` (STARTER).** TTLs per runtime, settle window, behind-limits per key type, enforcement mode, cross-post repos, projection path. `_skip_if_exists`, because an upstream edit would otherwise reset a live registry pointer on every sync.
- **RISKS 40 and 41.** The two honest limits of the design, stated rather than implied: claims are *ordered*, not serialised (with the reference measurement — 0 double-claims in 20 barrier-synchronised two-process rounds at 1500 ms — and the git-ref CAS that would remove the window entirely); and the scale ceiling is GitHub's **secondary** content-creation limit at roughly 50–100 concurrent acquires, not the 5000/hour primary.

### Changed

- **English is now the stated working language of an OPOS repository.** Commit messages, branch names, code and comments, `SKILL.md` / `PROCESS.md`, templates, agent definitions and history entries are English in every company running OPOS — including companies whose people work in another language day to day. The reason is mechanical rather than stylistic: a repository is read by agents, by whoever maintains it next, and by the upstream framework when a defect is proposed back, and a defect described only in one language cannot be contributed upstream without being rewritten first. **Company-authored content is explicitly exempt** — mission, values, policies, journals, decisions and customer-facing material stay in the company's own language, as do replies to a human. The split: artifacts about the machinery are English; artifacts about the business are the business's own.
- **`shared/templates/required-settings.json`** gains a second `hooks.SessionStart` entry that mints this session's identity and prints one line of current occupancy from the committed projection (zero API calls). Known hole, recorded in the manifest itself: the `additive` class never overwrites a value the consumer already set, so a consumer that *already* has a `SessionStart` array does not receive the new entry automatically — `sync-from-core` reports it and the consumer appends it by hand.

### Fixed

- **RISKS 15 (cross-machine task state) — partially mitigated, still open.** *(Corrected in v0.16.6. This line originally said CLOSED, which was wrong.)* Occupancy is now visible across machines through claim comments, but only for sessions that take a lease; the task-lifecycle skills do not take one yet, so task state itself remains per-machine.
- **RISKS 30 (intra-machine concurrent-register race) — still open.** *(Corrected in v0.16.6. This line originally said CLOSED AT ROOT, which was wrong.)* `task-register` still appends to `.current-task` with `>>`, so the race is unchanged.
- **RISKS 22 (concurrent scheduled-run collisions) — still open.** *(Corrected in v0.16.6. This line originally claimed that `process:` and `path:**` leases serialise scheduled runs; the scheduled drivers never call the lease skill.)* The primitive exists; the wiring does not yet.
- **RISKS 36 (single-operator assumption)** — impact reduced, risk stays open. The lease record is the first artefact in OPOS that names *who* is acting (login, host, clone, runtime, session), so multi-operator identity now has a substrate; authorization still does not.
## [0.15.0] - 2026-09-01

### Added

- **`.claude/CLAUDE.md` — a framework constitution that actually updates.** Root `CLAUDE.md` is `_skip_if_exists`, so no framework change to it has ever reached an existing consumer; this changelog records the workaround in plain sight three times ("existing consumers must copy the schema line by hand"). Framework-owned content — steward posture, operating principles, global rules, the self-improvement log schema, cascade and config notes — now lives in `.claude/CLAUDE.md`, which is CORE and refreshes on every `copier update`. Claude Code loads it as project memory after the root file, so the newer content also wins on ordering. Root `CLAUDE.md.jinja` keeps founder content only (Mission, Values, company-specific rules). `.claude/CLAUDE.md` has no `.jinja` sibling, so the v0.7.2 render-collision hazard does not apply; render-verified on a fresh scaffold.
- **Settings reconciliation — `shared/templates/required-settings.json` (CORE) + `shared/scripts/reconcile-settings.py`.** The same `_skip_if_exists` hole applies to `.claude/settings.json`, which must stay consumer-owned because it holds permissions. The manifest declares three key classes and the script applies them after `copier update` (`sync-from-core` step 6b, `auto-sync` step 10b): `managed` (framework owns the value; overwritten on drift), `additive` (framework owns only the default; the consumer's value always wins), and `never_write` (everything under `permissions` — never touched in any mode, per never-automate invariant 1, so a permissions gap is reported for Confirm-tier human approval instead). The `never_write` class is what makes running this inside the unattended scheduled driver safe. Verified against a real consumer's settings: adds the framework keys, preserves all 12 of its permission rules and its own SessionStart hook, idempotent on re-run, and refuses to rewrite an unparseable file.
- **Coverage check in the steward's goal decomposition (audit finding 1, CRITICAL).** Before executing a goal ad-hoc, `chief-of-staff` now globs existing skills, processes and agents plus `company/resources/REGISTRY.md`. A repeatable job with no process routes to `design-process`; a missing role to `allocate-resource`; missing tooling to `acquire-resource`. Capability-gap detection was previously keyed entirely on a human uttering the gap — the whole generative family had never fired at the reference consumer. Adoption stays the human gate; design does not.

### Changed

- **The steward is now the session, not a suggestion.** `.claude/settings.json` sets `"agent": "chief-of-staff"`, so Claude Code loads the steward's system prompt, tool restrictions and model onto the main thread. Previously the entire orchestration layer rested on one paragraph in a consumer-owned `CLAUDE.md` asking the model to voluntarily read a 149-line agent file before replying — and a competing user-level instruction outranked it silently and consistently.
- **`chief-of-staff` `tools:` grant (never-automate invariant 1; human sign-off recorded in-file).** The `agent` setting makes an agent's `tools:` list replace the whole main-thread toolset rather than narrow a default. The prior seven-tool list contained no `Skill`, so the steward would have been unable to invoke a single OPOS process, and no `AskUserQuestion`, so it could not run its own Confirm gates. Adds `Skill`, `AskUserQuestion`, `WebSearch`, `WebFetch`, `TodoWrite`, each against a named need.
- **The steward RUNS the task lifecycle instead of proposing it.** `chief-of-staff` said "propose `task-register`" while `task-register` said "the user explicitly invokes" — each deferred to the other, so nothing initiated and the lifecycle fired once across the reference consumer's entire history. A goal-shaped request that produces commits without a registered issue is now named a process failure. `task-register`'s stale refuse-guard sentence, contradicted by its own step 4 since v0.7.0, is dropped.
- **`claude-code-sdlc` plugin disabled in OPOS repos** via `enabledPlugins` in the scaffold settings. OPOS has its own execution model; running both produced two competing answers to "what do I do first". Scoped to the project only — other repos on the machine are unaffected.
- Ten skills pointed at "the root `CLAUDE.md` schema" across three distinct phrasings; all now name `.claude/CLAUDE.md`. README documents the two-file constitution split.

## [0.14.3] - 2026-08-28

### Fixed

- **The upstream→consumer update loop could fail silently and permanently.** A consumer scaffolded from a *local* clone (`copier copy /path/to/OPOS my-company -d COMPANY_NAME=...`) records `_src_path: /path/to/OPOS` in `.copier-answers.yml`. `check-for-updates` step 4 only knew `gh:` / `git@github.com:` / `https://github.com/` shapes, produced a garbage `<owner>/<repo>`, and its only documented failure contract was "silent exit 0" — so a broken checker was byte-for-byte indistinguishable from "you are up to date". First real consumer sat two releases behind with no signal. Fixes, all in `check-for-updates/SKILL.md` (v0.2.0) + `sync-from-core/SKILL.md` (v0.2.0):
  - Step 4 now classifies `_src_path` into four shapes: remote GitHub (portable, recommended), **existing local clone** (works via `git -C <path> tag`, prints a portability warning every run), **missing local path** and **unparseable** (both LOUD: one-line warning + history entry with `outcome: failure`). Configuration failures are permanent and visible; only network failures stay silent.
  - `sync-from-core` step 2 aborts with the concrete remediation (`edit .copier-answers.yml _src_path → gh:<owner>/<repo>, leave _commit untouched, commit, re-run`) instead of a misleading `gh auth login` hint. Documented in Failure modes: there is no CLI override for `_src_path` on `copier update`, so this one hand-edit is the only path.
  - `gh api repos/...` (no leading slash) in both skills — under Git-Bash/MSYS on Windows a leading `/repos/...` is rewritten to a Windows path and `gh api` fails with "invalid API endpoint".
- **`sync-from-core --check_only` was specified against a flag Copier does not have.** Step 4 called `copier update --dry-run`; Copier has no `--dry-run`, and `--pretend` is ignored by `copier update`'s patch-apply step. Rewritten as a throw-away preview branch: `git checkout -b opos-preview-<tag>` → `copier update` → print `git status --porcelain` + `git diff --stat` → `git reset --hard && git clean -fd` → back to the original branch. Nothing committed; tree left as found. `sync-from-core/PROCESS.md` step 4 + `Done when` wording updated to match.
- **`check-for-updates` had no trigger outside the task-lifecycle skills.** Its only three call sites were step 1 of `task-register` / `task-update` / `task-complete`. A consumer whose daily rhythm runs on native GitHub issues (the observed case) therefore never probed upstream at all. `chief-of-staff.md` First-touch gains step 3b: invoke `check-for-updates` on session open (Auto tier; 6h cache makes it free) and surface `update_notice` in the greeting. Greeting template now reads the version from `.copier-answers.yml` `_commit` instead of the hardcoded "OPOS at v0.7.0".
- **`.claude/settings.local.json` was not gitignored.** Claude Code writes approved commands verbatim into that file, so a one-off `curl`/`Invoke-RestMethod` against a tokenised URL persists the secret; a downstream instance was found carrying a live bot token there. Added to `.gitignore` (mid-file, after `.claude/scheduled-processes.json`, so consumers with locally-appended lines don't get an EOF-anchored `.rej`).
- **Self-improvement log schema lacked a terminal status for no-delta runs.** `status: open | applied | rejected` — a run with `proposed_delta: none` could only be marked `open` and then never closed (the other two assert a delta existed); downstream measured two entries sitting `open` for 41 days. Added `n/a` (REQUIRED when `proposed_delta` is `none`) to `CLAUDE.md.jinja`, `README.md.jinja`, `shared/templates/PROCESS.md.tmpl` (both occurrences) and `shared/templates/scheduled-run.md.tmpl`. Note: root `CLAUDE.md` is `_skip_if_exists`, so existing consumers must copy the schema line by hand; new scaffolds get it.

### Added

- **`.gitattributes`** (`* text=auto`) — normalises repository line endings to LF regardless of the contributor's OS. Consumers scaffolded on Windows otherwise end up with a CRLF working tree, and every `copier update` (git apply under the hood) reports whole-file conflicts that are pure line-ending noise. Ships as CORE. **Measured while preparing this release:** a `copier copy --vcs-ref v0.7.1` scaffold on Windows committed 100% CRLF blobs and the very next `copier update` produced 13 `.rej` files that were nothing but `
` (every hunk of every changed file); the identical scaffold from this branch (with `.gitattributes`) committed 125/125 text blobs as LF and updates cleanly.

### Notes

First contribution to originate in a consumer instance and travel back upstream via PR (`getdeal-ai/getdeal-os` → `MacDelorian/OPOS` fork → `Koroqe/OPOS`). Deliberately small: every change is generic and already proven downstream, and together they are the minimum needed for the update loop to be **observable** end-to-end — this release is the payload for the first `copier update` round-trip test on a real consumer. Follow-ups queued as v0.8.2 / v0.9.0 candidates: MAINTAINER.md CORE-file procedure (documents a `_envops` / `<<TOKEN>>` mechanism `copier.yml` does not implement — real mechanism is `.jinja` + `{{ COMPANY_NAME }}` + `{% raw %}`), CONTRIBUTING.md + LICENSE + PR template (all must be `_exclude`d so they don't relicense consumer repos), scheduling family port from session-scoped `CronCreate` to the MCP `scheduled-tasks` server (12 files / ~82 references; downstream v0.2.0 already in production), a `docs/framework-reserved-names.md` + `.claude/skills/local/**` namespace for consumer-authored skills, and consumer-owned `CHANGELOG.md`. No breaking changes; patch bump.

*Maintainer note on landing (2026-08-28): authored against v0.8.0 as “v0.8.1”; renumbered to v0.14.3 on merge — v0.8.1 was since taken and main moved to v0.14.2. Two changes were dropped as already landed upstream: the `docs/` exclude (v0.9.0) and — from the follow-up queue — consumer-owned `CHANGELOG.md`, which merged separately today from another consumer's proposal. Every remaining change verified still-applicable against v0.14.2.*

## [0.14.2] - 2026-08-21

### Fixed

- **Human escalations now have to be recorded, not just well-phrased.** `chief-of-staff`'s "Tools first, humans last" (v0.13) specified HOW an escalation must be worded — the tried-and-failed contract — but never that it must be written anywhere durable, so a perfectly-formed sentence in a closing chat report satisfied the doctrine in full and then evaporated with the session. Observed on a real consumer: at the end of a long autonomous deploy session the steward correctly escalated three human-only actions (a payment method needed on an infrastructure account before a trial lapsed, a provider spend cap, generated credentials to move into a password manager); all three lived only in the closing message and in comments on an issue the same session had already closed, so none reached the task store and the next session's first-touch protocol had nothing to surface. One carried a hard deadline whose lapse takes the consumer's production offline — a deadline held by nobody. The human asking "did you file those?" is the only reason they were recovered.

  Fix: "Capture conventions" gains a **third standing duty — human-action capture** — modelled on the two already there rather than inventing a mechanism. An action left with a human MUST exist as a task-store issue labelled `founder-action` before the turn ends; chat reports and comments on closed issues are named explicitly as *not* the task store; dedupe is stated in the existing shape (search open AND closed issues, comment on and correct a match, rewrite a superseded issue in place) because the naive fix — file everything at session end — produces duplicates on the next session over the same ground; deadlines must be stated where they exist, since silent staleness is the case that costs something. The duty is scoped explicitly downstream of the tried-and-failed contract so it cannot be read as licence to file errands an agent should have done itself.

  Note for adopters: `founder-action` is **not** in the shipped `_label_palette`, so the text instructs creating the label if absent. Nothing to migrate.

## [0.14.1] - 2026-08-20

### Fixed

- **Maintainer backlog leak, second occurrence — pattern tightened.** v0.13.1 excluded dated maintainer backlog items (`company/backlog/202[0-9]-*.md`), but the framework's own UNDATED items (e.g. `scheduled-processes.md`) kept shipping to consumers, as a real consumer sync revealed. `copier.yml` now excludes `company/backlog/*.md` with `!company/backlog/README.md` re-included, so the whole class is closed rather than one filename shape. Second occurrence of `mistake_class: maintainer-backlog-leaks-to-consumers` — exactly the recurrence the counting spine exists to surface, and the reason the fix landed in the exclude pattern instead of a delete-the-file workaround. Consumers who received `company/backlog/scheduled-processes.md` (or similar) may delete it.

## [0.14.0] - 2026-08-20

### Added

- **`runtime: cloud` — durable scheduling on the operator's Claude subscription, no API key.** Each fire spawns an isolated Claude Code session in Anthropic's cloud with its own fresh checkout of the repo, on the declared cron; `/schedule-process` registers it through `RemoteTrigger` (self-contained prompt carrying the authority prelude, the injection clause, and an instruction to execute the repo's own SKILL.md), with in-place updates, name-based idempotency, and the routine URL printed on success. `/unschedule-process` disables the routine (cloud routines cannot be API-deleted — permanent removal is the operator's at https://claude.ai/code/routines); `/list-scheduled-processes` treats `RemoteTrigger list` as authoritative for cloud rows, reporting DISABLED distinctly from MISSING and pointing at `list_runs`/`get_run_log` for failure triage. Prerequisite: the operator's GitHub account connected to claude.ai (the Claude GitHub App); registration surfaces the connect message verbatim when it is missing.
- **`auto-sync`, `review-history`, and `triage-incoming-prs` now default to `runtime: cloud`**, and `company-setup`'s activation step offers it — the out-of-the-box durable path for a consumer whose only Anthropic relationship is a Claude subscription.
- **Durable-record rule** (applies to `cloud` and `gha`): a non-local runner is ephemeral and `scheduled-runs/` records are gitignored, so a durable-runtime run **force-adds** its record (`git add -f`) into the commit its steps make, or onto a `<process-name>/<date>` branch — otherwise the run happens and its liveness signal dies with the runner. Carried in both the cloud prompt composition and the GHA workflow template.

### Changed

- **Runtime guidance is now three-way and honest about billing** (README, `PROCESS.md.tmpl`, RISKS 37): `cloud` = durable, subscription-billed, recommended; `gha` = durable but a CI runner cannot use a subscription login, so it needs an `ANTHROPIC_API_KEY` secret and usage-based API billing; `claude-schedule` = session-scoped, same-machine testing only. RISKS 26 extends the tool-name dependency note to `RemoteTrigger`; RISKS 35's mitigations now read across all three runtimes.
- The maintainer repo's own `triage-incoming-prs` registration moves from the GHA workflow (deleted) to a cloud routine, keeping the maintainer the first consumer of the recommended path. `ci.yml` (PR gates) is unaffected and needs no key.

### Security note (cloud tool grants are coarser)

The cloud API grants whole tools (`"Bash"`), not the fine-grained patterns `--allowedTools` accepts (`Bash(git push origin:*)`). Collapsing the `commands:` manifest into bare `Bash` would silently hand a cloud run unrestricted shell, so `/schedule-process`'s cloud branch **also embeds the manifest verbatim in the composed prompt as a declared command allow-list**, enforced in-band like the authority list (declared contract, not a sandbox — RISKS Risk 18 posture). `gha` remains the mechanically-enforced option for consumers who need that.

### Notes

**This release is itself a derivation-level fix.** v0.10 shipped `gha` as *the* durable runtime, silently assuming every consumer has Anthropic API billing; the first real consumer had a Claude subscription and no API account, so the "autonomous company" was one unavailable prerequisite away from inert. The lesson landed in the generator — the runtime taxonomy and the guidance that surrounds it — rather than in a one-off workaround. Migration: none required; existing consumers can re-run `/schedule-process <name>` to move an existing registration onto `cloud` (the old driver must be removed first — one driver per process).

## [0.13.1] - 2026-08-20

### Fixed

- **Maintainer backlog items no longer leak into consumer scaffolds.** The framework repo's own dated `company/backlog/` items (its roadmap-wave dogfood) shipped to consumers as new files under the `_skip_if_exists` path — observed live on the first v0.13.0 consumer sync and captured as the first counted `kind: lesson` item (mistake_class `maintainer-backlog-leaks-to-consumers`, root_cause_target `copier.yml`). Fix at the generator level: `copier.yml` `_exclude` gains `company/backlog/202[0-9]-*.md`, mirroring the `company/decisions/` precedent. Consumer-created backlog items are unaffected. Patch bump; nothing to migrate (consumers who received the four v0.1x wave items may delete them).

## [0.13.0] - 2026-08-20

### Added

- **The tooling registry — resources become first-class** (roadmap wave "Resources are first-class"; the leg that turns "the founder keeps mentioning agents can use his browser" into a framework primitive). New `company/resources/` (consumer-owned; README = the rules, `REGISTRY.md` = the index) + `shared/templates/RESOURCE.md.tmpl` with five kinds — `cli`, `mcp`, `browser-cdp`, `account`, `api`. The **`browser-cdp` kind** declares the operator's real logged-in browser as a drivable company resource under hard rules: non-headless (actions visible), per-machine `machines:`, try-it-first for account-bound work (DNS, domains, email, SaaS admin), payment actions never without per-action human go-ahead, the browser is used never harvested. Pointers only — no credential material anywhere in the folder.
- **Tools first, humans last** — the canonical doctrine, carried in the chief-of-staff charter (CORE — reaches existing consumers): every agent checks the registry and TRIES the matching resource before delegating to a human; escalation requires the **tried-and-failed contract** (resource attempted, exact failure, smallest unblocking action). First-touch now surfaces active resources and pending grants.
- **`acquire-resource`** (owner: people-lead — its charter's registry mandate, finally implemented): dedupe against registry + pending requests → pick the cheapest access kind (a declared browser often needs NO new grant — register the task class instead of new credentials) → spec the smallest human action into `company/resources/requests/` + a `[acquire-resource]` issue → **WAIT at the human grant gate** (never-automate invariant 1; the mcp kind's `.mcp.json` edit is performed/confirmed by the human) → on grant, register + index the resource and transition the source `resource-gap` item. `allocate-resource` Q0 now routes instrument-gaps here inline — "we need DNS access" finally has a route.
- **Registry-aware everything:** `design-agent` derives tool grants from declared resources (never invention; missing access → a "requires acquisition" proposal line); PROCESS.md gains optional `requires_tools:` and `/schedule-process` refuses registration when a required resource is missing, pending, or machine-mismatched (a `browser-cdp` resource can never back a `gha` process); `propose-to-core`'s pre-gate blocklist is now assembled FROM the registry, and `review-history` gains the outbound quoting rule — nothing under `company/resources/` ever leaves the repo.
- **Risk 39** — the registry as a map of the company's accounts: pointers-only, excluded requests, structurally-blocklisted content, browser-kind bounds; plus the gap-to-capability latency metric (target: exactly one operator decision per acquisition — the grant).

### Migration

Existing consumers: `company/resources/` (README + REGISTRY) arrives on your next sync as new files. Seed it in one sitting — declare your authed CLIs (`gh`, …) and, if you want agents driving account-bound work, your browser as a `browser-cdp` entry. Everything else activates by itself.

## [0.12.0] - 2026-08-20

### Added

- **Draft-mode design + `adopt-proposal` — a new process costs ONE human decision** (roadmap wave "Departments that build"). `design-process --draft --from <backlog-item>` runs the full design non-interactively (lite consultation, lessons pass, provenance stamps) and writes an inert proposal bundle to `<dept>/backlog/proposals/` — never into live skills. The new `adopt-proposal` skill (owner: ops-manager, interactive-only, refuses the scheduled prelude) is the one Confirm: adopt / adopt-with-edits / reject / defer; on adopt it moves the pair into place, validates scheduling frontmatter, backlinks `owns_processes:`, and transitions the source item. Double-gated by design: bundles are inert text, and scheduling (if any) is a second human gate at registration. Draft mode designs PROCESSES only — agent adoption stays fully interactive (never-automate invariant 2).
- **`allocate-resource` grows up:** a **Q0 instrument-vs-executor pre-check** (missing tool/access → `kind: resource-gap` item now, `acquire-resource` in v0.13 — "we need DNS access" is finally expressible); a **third route** (recurring job → `/design-process`, draft mode when non-interactive — a process, not a new agent, is the right artifact for repeatable work); the 4-question tree is **auto-computed** from evidence with the human vetoing conclusions instead of being interrogated; the v0.5 coverage-check hard-STOP is demoted to a confirm (2-token overlap is a hint, not proof); and the AI route now **invokes `/design-agent` inline at Confirm tier**, reconciling the stale emit-vs-invoke contradiction.
- **Departments carry a duty to build:** `DEPARTMENT.md.tmpl`/`SUBDEPT.md.tmpl` gain a `## Duties (self-building)` section (notice recurring work → process-gap items; notice missing tools → resource-gap items; own backlog health; adopt sweep drafts; grow knowledge) and `AGENT.md.tmpl` gains matching standing rules for every agent. Existing consumers receive these via the v0.11 re-lint phase's proposals (STARTER files don't sync).
- **From empty to counting:** `company-setup` step 8a2 seeds each dept's backlog with its 1-3 most frequent jobs as counted `process-gap` items; `design-department` files every new dept's first self-review item at creation — a dept born empty is born counting.
- **The knowledge leg lives:** `review-history` gains a monthly knowledge phase (step 5d) executing kb-curator's documented contract verbatim (propose-only staging files into `company/knowledge-base/proposals/`); kb-curator's dead `/kb-review` pointer corrected — the agent is the specification, the sweep is the executor.

### Migration

Nothing required. Existing consumers: the Duties/standing-rules sections reach you as re-lint proposals after your next sync (consumer-owned files are never overwritten); accept them per dept when proposed.

## [0.11.0] - 2026-08-20

### Added

- **The counting spine — Target 1 goes derivation-level** (roadmap wave "One signal, one sweep"). `BACKLOG-ITEM.md.tmpl` becomes the framework's ONE counting primitive: new `kind: task | lesson | process-gap | resource-gap` + `occurrences`/`last_seen` fields; every self-improvement signal class is captured as a counted backlog item and routed by kind at threshold.
- **Schema fields `root_cause_target` + `mistake_class`** (additive-optional, history/scheduled-run entries) — a delta can now say "the GENERATOR permitted this": the generator path and the mistake-class slug that keys occurrence counting. Plus the **additive-forever convention** (documented in `PROCESS.md.tmpl` + MAINTAINER.md): schema fields are additive-optional forever; sweeps tolerate absence; shipped fields are never renamed.
- **`review-history` grows three phases:** a **derivation check** in triage (defects in derived artifacts — agents, dept skills, charters — additionally emit a generator-targeted `lesson`; at 2 occurrences it goes upstream against the GENERATOR, so the local fix and the upstream lesson are never mutually exclusive); a **backlog sweep** (counts + routes items by kind; twice-run jobs surface as formalization candidates); a **conditional re-lint** (when a sync changed `shared/templates/` or `design-*/`, derived artifacts are structure-checked against the improved generator — `write_proposal` drafts, never autonomous edits).
- **Capture conventions** (chief-of-staff, Notice-tier): human corrections of agent output → `kind: lesson` items; steward executions of uncovered jobs → `kind: process-gap` items with run counting. The sensors that feed the sweep.
- **Provenance stamps** — the design family stamps `derived_from: <template>@<version>` + `designed_by: <skill>@<version>` on every artifact it writes (templates carry the fields; charters get an HTML-comment stamp), and every design skill gained a step-0 **lessons pass**: matching `lesson` items are applied as constraints and listed in the proposal.
- **Maintainer-side (framework repo only, copier-excluded):** `.github/workflows/ci.yml` — PR gates mechanizing the review checklist (unit tests, scheduling validators, scaffold smoke with exclusion assertions, jinja-render check, secret-shape redaction lint on the PR diff); `triage-incoming-prs` skill (scheduled weekly on `gha`) — clusters `[opos-core]` PRs by mistake class in `docs/triage/CLUSTERS.md`, and at **2 distinct consumers escalates the class to a generator fix**; MAINTAINER.md gains the clustering step + a release-cadence check (merged fixes ship within a week).

### Fixed

- **The v0.9 dedupe fix-loss bug**: `propose-to-core` matched `--state all` on file-slug alone, so one merged fix to a file permanently suppressed every future DIFFERENT fix to it fleet-wide. Now: open-state matching on the full `[opos-core] <file-slug>/<defect-slug>` prefix (defect-slug from `mistake_class`), with pagination.
- Redaction checklist gains class 8: `root_cause_target`/`mistake_class` values quoted in public PR bodies must name generator (CORE) paths and generic slugs only — consumer-artifact paths leak org structure.

### Migration

Nothing required: all schema additions are additive-optional; existing backlog items without `kind:` parse as `task`. The new phases activate on the next scheduled `review-history` run.

## [0.10.0] - 2026-08-20

### Added

- **`runtime: gha` — the durable scheduling runtime** (roadmap wave "Runs while you sleep"; closes the deepest autonomy hole from the 2026-08-20 audit). `/schedule-process` now renders a hardened GitHub Actions workflow (`shared/templates/opos-process.gha.yml.tmpl`) into the consumer repo for any process declaring `runtime: gha`: cron fires server-side and survives closed laptops. Hardening baked into the template: least-privilege `GITHUB_TOKEN` permissions mapped from `authority:`, `timeout-minutes: 30` + `concurrency: cancel-in-progress` (unattended-spend and overlap bounds), the only secret is `ANTHROPIC_API_KEY` (workflow skips with a notice until `gh secret set ANTHROPIC_API_KEY`), per-consumer cron-minute jitter, and the prompt travels via env. `unschedule-process` (delete the workflow file) and `list-scheduled-processes` (workflow-file presence = live; `gh run list` conclusion; missing-secret warning) gained matching branches. `ui/scheduling.py` `ALLOWED_RUNTIMES` now `("claude-schedule", "gha")`.
- **`commands:` manifest** (optional PROCESS.md field) — the authoritative shell-command allow-list per process; `/schedule-process` derives `.claude/settings.json` permissions AND the GHA `--allowedTools` value from it verbatim, with a pre-registration rehearsal that greps the SKILL.md for undeclared commands. `auto-sync` and `review-history` ship manifests and now declare `runtime: gha` by default.
- **Soak window** — optional `min_release_age_hours` (default 24 on `auto-sync`): releases younger than the window are skipped with a `soaking` note; the maintainer's own instance (which runs these loops) is the fleet canary. Fleet rollback runbook documented in the README: yank the release; every consumer's probe no-ops on it.
- **Both-direction CHANGELOG auto-resolution.** The step-11 predicate now handles the shape real syncs actually produce — `copier update` replaces the file and rejects the CONSUMER's day-block hunk — re-inserting the day-block section above the first version heading under the same two verification assertions. (Consumer-reported delta; both real v0.9.x syncs hit it.)
- **Ops panel** — the chief-of-staff greeting now reads loop health: per-process last-run age vs cadence (STALE detection), `verification_state: unverified` count, open `[opos-*]` issues.
- **Loop activation in `company-setup`** (new step 8b) — first-run onboarding offers to register `auto-sync` + `review-history` on the durable runtime and prints the residual-duties card (the complete list of what stays human).
- **Never-automate invariants** (RISKS, constitutional): credential/access grants; adoption of a designed agent (+ anti-recursion rule); scheduling of scheduling (`schedule-process` refuses non-interactive invocation of itself); outbound writes beyond the redaction gates (telemetry explicitly rejected); money. Mirrored in the chief-of-staff Permission tiers.
- **Risks 35–38**: fleet-wide auto-execution (soak+canary+hardened workflow), single-operator assumption, unattended token spend (+ optional `cost_estimate:` run-record field), prompt injection into authority-bearing scheduled runs (+ injection clause added to the scheduling prelude).

### Changed

- `auto-sync` probe failures now write a `partial` record (probe health visible in the record stream, no longer silent); PROCESS.md versions bumped to 0.2.0.
- Dept charters (`finance`, `commercial`): "MCP-gated store" references reworded honestly — a PLANNED home (Risk 1 hardening path, unimplemented); keep raw PII/CRM out of the repo until it exists.
- `copier.yml`: `docs` exclude now covers the directory itself (no empty `docs/` in scaffolds).

### Migration

Existing consumers: after syncing, re-run `/schedule-process auto-sync` and `/schedule-process review-history` once — they will offer the durable `gha` runtime (set `gh secret set ANTHROPIC_API_KEY` first) and replace any session-scoped registration. Nothing else to do; all new schema fields are additive-optional.

## [0.9.1] - 2026-08-20

### Fixed

- **`company-setup` resume-from-step-N** (#22 — the first consumer-proposed fix via the v0.9.0 loop). The step-1 guard is now step-aware: Mission set + the step-9 history entry present → populated repo, ABORT unchanged; Mission set + no history entry → PARTIAL run, detect per-step completion from each step's artifact and resume at the first incomplete step. Also fixes a stale "step 10" reference (the history entry is step 9).
- **Scoped canonical commit messages** (#23 — also consumer-proposed). `chore: auto-sync OPOS core <tag>` → `chore(core): auto-sync OPOS core <tag>`; the partial-sync and review-history triage messages likewise move to the `core` scope. Consumers whose tooling enforces `type(scope):` with a scope allow-list no longer fail the scheduled runs' commit steps.
- **`schedule-process` persistence contract surfaced** (from a consumer-recorded delta). `CronCreate`'s persistence varies by Claude Code build; current builds are session-scoped (in-memory, gone on session exit, 7-day auto-expiry on recurring jobs). New "Persistence contract" section + mandatory step 8a: print the tool's persistence markers to the user verbatim at registration; document the idempotent per-session re-arm rule and a `SessionStart` reminder-hook pattern for self-healing re-registration. Durable runtime (`runtime: gha` / account-level cloud routines) remains the tracked v2 path (Risks 20/23).

### Notes

All three changes originated from a consumer instance within hours of v0.9.0 shipping — two arrived as anonymized `[opos-core]` PRs through `propose-to-core`, the third as an open delta consumed directly by the maintainer. Patch bump; no template-structure changes; no Migration steps.

## [0.9.0] - 2026-08-19

### Added

- **The bidirectional self-improvement loop** — OPOS consumers now pull framework updates autonomously AND push anonymized fixes back upstream, closing the loop across every company running the framework. Three new CORE skills + one new company-tier agent, all pure Claude Code (no side software):
  - **`auto-sync`** (owner: `chief-of-staff`; scheduled daily `17 6 * * *`, `authority: [commit, push, file_issue]`) — the autonomous sibling of `sync-from-core`: probes the upstream release directly (bypasses the 6h cache, refreshes it after), applies clean updates via `copier update` on an `opos-auto-sync-<tag>` work branch, auto-commits + ff-merges + pushes, and escalates anything needing a human (conflicts, divergence, push failures) to a `[opos-auto-sync]`-titled issue in the consumer's own repo. Guards: clean-tree (no issue — dirty trees aren't incidents), `--ff-only` divergence check before any update, stale-branch self-heal, sync-driver mutual exclusion vs. the `sync-opos.yml` Action, and a mechanical predicate for the ONE auto-resolvable conflict class (a purely-additive `CHANGELOG.md.rej` carrying a new version section — inserted above older versions, verified with the canonical awk plus a day-heading position assertion). Every run writes a record, including "no update" runs — the liveness signal for Risk 20.
  - **`review-history`** (owner: `coo`; scheduled weekly `23 7 * * 1`, `authority: [commit, push, write_proposal, file_issue, open_pr]`) — the missing CONSUMER of the `proposed_delta` signal. Weekly triage of every `status: open` delta across all `history/` + `scheduled-runs/` folders: STARTER-file fixes within an objective threshold (≤2 files, ≤20 lines, no sensitive path) are applied + committed; larger ones become dept-backlog proposals; CORE-file defects route to `propose-to-core` (≤3 PR creations/run). Also reconciles previously-opened upstream PRs: merged → `applied`, closed-unmerged → issue for human decision. CORE files are never edited locally.
  - **`propose-to-core`** (owner: `chief-of-staff`; not scheduled — invoked by `review-history` or manually) — turns a CORE-file defect into a **fully anonymized** upstream PR. Runtime classification (fetches upstream `copier.yml` at the consumer's pinned `_commit` for `_skip_if_exists`; probes upstream existence at HEAD incl. `.jinja` variants); two-layer dedupe (committed `proposals/LEDGER.md` + local `[opos-core]` title-slug match); three-layer redaction gate — deterministic blocklist-grep + secret-regex pre-gate, adversarial `redaction-reviewer` pass (fail-closed on anything but the literal `REDACTION: PASS`), human-draft fallback; write path = direct branch (maintainer-consumers with push rights) or user-account fork (never a company org), neutral commit identity, ephemeral scratch clone. The named invariant: no outbound write before both gates pass.
  - **`redaction-reviewer` agent** (`.claude/agents/company/redaction-reviewer.md`, CORE) — the adversarial gate: judges only the bundle it is handed (diff, PR title/body, branch, commit message, orchestrator-supplied identifier blocklist); seven scan classes including secrets/credentials (automatic FAIL); uncertainty = FAIL.
  - **`shared/templates/core-proposal-pr.md.tmpl`** — the generic PR-body template (Problem / Observed failure mode / Proposed change / How verified + consumer-instance footer).
  - **`proposals/` convention** — committed drafts + `LEDGER.md` (the authoritative cross-machine dedupe ledger; schema + writer constraints in `proposals/README.md`: `propose-to-core` appends rows only, `review-history` mutates the `outcome` column only). Dated draft files are copier-excluded (they exist BECAUSE redaction failed); README + LEDGER ship, LEDGER under `_skip_if_exists`.
- **Schema fields `delta_target` + `upstream_pr`** (both OPTIONAL) on history/scheduled-run entries — mechanical-triage hint and upstream-PR tracking; added to `scheduled-run.md.tmpl`, `PROCESS.md.tmpl` schema lists, the consumer README, and root `CLAUDE.md.jinja`.
- **`/schedule-process` step 5b** — at registration, proposes the minimal narrowly-scoped `.claude/settings.json` allow entries the process's declared authority needs (never blanket `gh api` or bare `git push`), added only on the user's confirmation. Registration is the human authorization moment; scaffold defaults stay empty.
- **Scheduled-run authority exception** (governance) — documented canonically in the consumer README, referenced in the chief-of-staff Permission-tiers section and the coo charter: actions inside a scheduled process's declared `authority:` list are pre-authorized once at registration, including branch-then-ff-merge integration to the default branch.
- **MAINTAINER.md "Reviewing incoming [opos-core] PRs"** — genericity / leak-scan / `.jinja`-correctness / smoke-test checklist; never quote leaked content in review comments.
- **Six glossary terms** — Upstream, Consumer, CORE, STARTER, Delta, Redaction review.
- **RISKS 31–34** (outbound leak; fleet-wide bad-release propagation; upstream PR spam; fork/auth unavailability) + v0.9.0 extensions to Risks 22 (auto-sync × review-history overlap) and 23 (single-scheduler convention).

### Changed

- Root `CLAUDE.md.jinja` "Self-improving" principle, `README.md.jinja` self-improvement section, and `coo.md` delegation line — all three copies of "owner agents propose deltas to their own PROCESS.md" now route through `review-history` triage (CORE targets go upstream, never edited locally).
- `README.md.jinja` "Updating from upstream" — now three ways (auto-sync / check-for-updates+sync-from-core / GH Action) with the one-driver-per-repo rule; new "The self-improvement loop" section (anonymization guarantees + GitHub account-attribution disclosure + authority exception + non-interactive permissions).
- `chief-of-staff.md` — `owns_processes` 10 → 12 (adds `auto-sync`, `propose-to-core`); Framework-expertise counts 21 → 24 skills (12 owned + 11 framework-wide + 1 dept-scoped), 13 → 14 agents, templates corrected to 15 (the "9" was stale — 14 files pre-v0.9.0); Permission tiers gain the scheduled-run authority exception.
- `coo.md` — `owns_processes` adds `review-history`; process-improvement mandate now names its mechanism.
- `sync-from-core/SKILL.md` — the `--trust` note names all THREE sync drivers; `.github/workflows/sync-opos.yml` header carries the mutual-exclusion note.
- `copier.yml` — `_exclude` adds `docs/**` (framework SDLC docs) and `**/proposals/202[0-9]-*.md` (redaction-failed drafts must never ship); `_skip_if_exists` adds the proposal LEDGER.
- `ui/tests/test_scheduled_run_schema.py` — 11 → 13 expected fields + type assertions for the new optional pair.

### Migration

For existing consumers (STARTER/consumer-owned files the sync will NOT touch — apply by hand after `copier update`):

1. **Glossary** — add the six new terms to your `company/knowledge-base/glossary.md` (copy from a fresh scaffold or the upstream file).
2. **Root `CLAUDE.md`** — add the two schema lines (`delta_target`, `upstream_pr`) to your "Self-improvement log schema" section, and reword your "Self-improving" operating principle to route through `review-history` (see `CLAUDE.md.jinja` upstream for the exact text).
3. **Settings** — nothing to pre-add: `/schedule-process` proposes the narrowly-scoped allow entries at registration time; confirm them there.
4. **Charters propagate automatically** — `.claude/agents/company/**` is CORE (only `engineering/**` and `rnd/**` agents are consumer-owned), so the chief-of-staff/coo updates arrive via `copier update`. If you have LOCAL edits to those two charters, expect `.rej` files on this sync and merge by hand.
5. **Activate the loop** — `/schedule-process auto-sync` and `/schedule-process review-history`, on exactly ONE machine per company (Risk 23).

### Notes

The loop was dogfooded end-to-end before release: the framework's own first consumer ran `review-history` against a real `status: open` delta and produced the first genuine `[opos-core]` PR via `propose-to-core`. Minor bump: new capability, no breaking changes; v0.8.x consumers receive everything via `copier update` (plus the Migration steps above for their consumer-owned copies).

## [0.8.1] - 2026-08-19

### Fixed

- **Framework README no longer leaks into consumer scaffolds** (#20). The template root carried both `README.md` (the framework's own GitHub readme) and `README.md.jinja` (the consumer readme); both rendered to the same destination and the winner was filesystem-walk-order dependent — consumers scaffolded since v0.7.2 could receive the framework marketing readme verbatim (observed in practice on a fresh v0.8.0 scaffold). Adding `README.md` to `_exclude` is NOT a viable fix: Copier matches `_exclude` against the **rendered destination path**, so it would drop the `.jinja` output too (verified empirically). Instead the framework readme moved to `.github/README.md` — which GitHub prefers for repo display, so the repo homepage is unchanged — and the hero image to `.github/images/`; both are excluded in `copier.yml`, whose header now documents the collision hazard so a future bare-root file cannot reintroduce it. `.github/workflows/sync-opos.yml` still ships to consumers. Render-verified: `copier copy` on this commit produces the correct consumer README, no leaked framework files, no empty directories, Jinja substitution intact.

### Notes

No template content changes for consumers beyond the fix — existing consumers who already received a wrong `README.md` should re-render it from `README.md.jinja` (or take it via `copier update`). Patch bump; no breaking changes.

## [0.8.0] - 2026-06-26

### Added

- **`design-subdept` skill** — the 4th and final org-chart-shape primitive after `design-process` (v0.1.0), `design-agent` (v0.4.0), and `design-department` (v0.5.3). Owned by `ops-manager`. Creates a sub-dept under an existing top-level dept (e.g., `compliance` under `legal`, `data` under `rnd`) with REAL folder nesting at `departments/<parent>/<sub>/`. Charter cascade-inherits from parent + root. 12-step procedure mirroring `design-department`: parent-dept validation + name validation (5 conditions including cross-collision against the to-be-written `<sub-name>-lead` agent file); consult parent-lead + coo + optional peer; draft charter; present + iterate to approval; write the single charter file + emit `/design-agent` recommendation for the sub-lead (NOT auto-invoke; v0.5.1 anti-pattern). Sub-sub-depts (depth > 2) intentionally NOT supported — step 4 ABORT offers two recovery paths (promote-to-top-level OR use sub-role agent). Closes RISKS Risk 8 fully-fully (third + final tier).
- **`shared/templates/SUBDEPT.md.tmpl`** — forked from `DEPARTMENT.md.tmpl`. Same 6 substitution tokens from the parent template PLUS a new `<<PARENT_DEPT>>` token (7 tokens total). The fork was REQUIRED per plan-critic CRITICAL finding: `DEPARTMENT.md.tmpl`'s depth-2 relative paths (`../../company/CLAUDE.md`, `../../.claude/agents/<<DEPT_NAME>>/...`) would produce BROKEN LINKS from a sub-dept charter at depth-3 — every relative reference needed `../../../`. The fork keeps both templates simple at the cost of duplication; rejected alternative was brittle post-render path surgery. Ships as CORE (NOT in `copier.yml _skip_if_exists`).

### Changed

- `.claude/agents/company/ops-manager.md` — `owns_processes:` 6 → 7 (adds `design-subdept`). Role narrative gains a v0.8.0 paragraph: "ops-manager owns the COMPLETE org-chart-shape design family: design-process + design-agent + design-department + design-subdept. The quartet covers every primitive a founder might need to grow the org chart from natural-language input." Delegation pattern + Owned-processes sections updated.
- `.claude/skills/design-department/SKILL.md` — 4 places updated (per plan-critic count, not 3): line 21 paragraph rewritten (sub-depts are first-class as of v0.8.0; sub-role-agent vs. sub-dept decision tree); step 4 ABORT message rewritten (directs to `/design-subdept` with concrete `--parent` invocation); failure-modes "Sub-dept requested" entry rewritten (recovery is now `/design-subdept`); Related section gains a `design-subdept` cross-reference + Closes line updated to note v0.8.0 fully-fully closure.
- `.claude/agents/company/chief-of-staff.md` Framework expertise — "All 20 v0.6.1 skills" → "All 21 v0.8.0 skills" with `design-subdept (NEW v0.8.0)` marker. Skill-count math: 10 owned + 10 framework-wide + 1 dept-scoped (deploy) = 21.
- `README.md.jinja` — 8th "How to use OPOS day-to-day" example added: "We need a compliance sub-dept under legal" routes through `ops-manager` → `/design-subdept` → consultations with `legal-lead` + `coo` → charter from `SUBDEPT.md.tmpl` with sub-dept escalation chain → `/design-agent` recommendation for `compliance-lead` → files written under `departments/legal/compliance/`. Notes the org-chart-shape family is now COMPLETE.
- `RISKS.md.jinja` Risk 8 — title appended "or sub-dept structure" (now 3-class); status "FULLY CLOSED in v0.5.3" → "FULLY CLOSED in v0.8.0 (third + final tier)"; cross-references all 3 closing skills. New v0.8.0 resolution paragraph: full `design-subdept` overview; SUBDEPT.md.tmpl fork rationale; escalation chain detail; sub-sub-dept non-support with recovery; plan-critic re-discipline note. Closes with "the org-chart-shape design family is now COMPLETE" + quartet enumeration.

### Notes

Closes Koroqe/OPOS#18. **The org-chart-shape design family is COMPLETE.** ops-manager owns all 4 primitives (skills via `design-process` v0.1.0; agents via `design-agent` v0.4.0; top-level depts via `design-department` v0.5.3; sub-depts via `design-subdept` v0.8.0). RISKS Risk 8 fully-fully closed across all 3 tiers. The framework can now generate every org-chart-shape primitive a founder might need from natural-language input.

**Plan-critic discipline RE-ESTABLISHED for v0.8.0** after a 3-release skip (v0.7.0 + v0.7.1 + v0.7.2 all skipped because of small surface area / hygiene-only work). The critic round caught **2 CRITICAL findings** that would have shipped broken charters: (1) `DEPARTMENT.md.tmpl` has depth-2 hardcoded paths that render BROKEN LINKS from a depth-3 sub-dept charter — resolved by forking the template to `SUBDEPT.md.tmpl` with depth-3 paths; (2) the original draft used `<<DEPT_NAME>> = <parent>/<sub>` substitution which produced a Roles bullet pointing at `.claude/agents/legal/compliance/compliance-lead.md` while the actual lead lives FLAT at `.claude/agents/legal/compliance-lead.md` — resolved by splitting into two pure-slug tokens (`<<PARENT_DEPT>>` + `<<SUB_NAME>>`). Plus 5 MAJOR findings (collision-check missed `-lead` suffix; `.claude/agents/<parent>/` may not exist; sub-sub-dept ABORT wording; design-department line 137 not enumerated; slash semantics divergence) and 5 MINOR — all addressed before execution. **The critic round paid for itself.** Worth maintaining for v0.8.x+ substantive work.

No breaking changes; minor bump for the new capability (new skill + new template + sub-dept folder convention). Backwards-compatible: existing v0.7.x consumers receive `design-subdept` + `SUBDEPT.md.tmpl` via `copier update`.

## [0.7.2] - 2026-06-25

### Added

- **`requirements-dev.txt`** — pinned Python dev-deps required for `ui/tests/`, `ui/smoke.sh`, and `release-from-changelog`'s pre-release scaffold check. Range pins (`>=X.Y,<X+1.0`) cover `markdown` (used by `ui/render.py`), `copier` (used by `release-from-changelog` step 5), `pyyaml` (used by `ui/data.py` + `ui/scheduling.py` + multiple tests), `jinja2` (used by `ui/render.py`; Copier transitive but explicit-pinned for safety). Ships as CORE (NOT in `copier.yml` `_skip_if_exists`); existing v0.7.x consumers receive it via `copier update`.
- **`MAINTAINER.md` "Testing locally" section** gains a "Dev-deps prerequisite (v0.7.2+)" subsection documenting `pip install -r requirements-dev.txt` workflow, which deps go where, and why the prereq exists (catches the v0.7.0 + v0.7.1 fresh-machine failures at root).

### Fixed

- **`task-complete` step 14 + `task-pause` step 5 rewritten with Python one-liner.** The v0.7.0 shell pattern was:
  ```bash
  grep -v "^${VAR}$" .current-task > .current-task.tmp && mv .current-task.tmp .current-task
  ```
  This was reproducibly flaky — surfaced in v0.7.0 Slice 10 task-complete (closing #15) AND v0.7.1 Slice 4 task-complete (closing #16). Same failure pattern in both: first invocation leaves the file unchanged; manual standalone re-execution of `grep -v` works. Root cause unknown (possibly Bash variable expansion in the `"^${VAR}$"` pattern, redirect timing inside `&&`, or filesystem-cache hiccup). Both SKILL.md steps now use a Python one-liner: single process (no `&&` chain), env-passed variable values (no shell-quoting issues with `${VAR}$`), atomic write semantics (`open(target, "w")` truncates+writes in one syscall), defensive `os.path.exists` short-circuit. Identical semantics to v0.7.0 — only the execution mechanism is more robust. v0.7.0 + v0.7.1 history entries remain as immutable audit trail; the fix only affects v0.7.2+ invocations. **Slice 7 of this release is the validating exercise** — first task-complete under the new logic must work on first invocation; if retry needed, v0.7.3 candidate.

### Changed

- **`release-from-changelog` step 5 auto-installs `requirements-dev.txt`** before the scaffold check. Wraps with `|| warn-and-continue` so a broken pip doesn't hold the release pipeline hostage. New failure mode entry documents the cascade (`pip install` failed → scaffold check likely also fails → operator fixes env post-release).
- **`ui/smoke.sh` gains 8 dept-badge CSS rule assertions** — 7 starter depts (`company`, `rnd`, `finance`, `people`, `legal`, `commercial`, `pr`) checked for `data-dept="${dept}".*background` rules, plus 1 fallback assertion verifying `.dept[data-dept] { ... background: ... }` exists on the base rule. Catches the v0.7.1 white-on-white bug class: CSS structure regressions that pass the `/static/console.css` 200-status check but break visual rendering. Smoke count: 16/16 → **24/24 PASS**.

### Notes

Closes Koroqe/OPOS#17. **Pipeline-quality hygiene release.** 3 sub-items each addressed at root rather than mitigated: the `task-complete` step-14 reproducible anomaly that surfaced TWICE in v0.7.x is now eliminated at root via the Python one-liner; fresh machines can `pip install -r requirements-dev.txt && bash ui/smoke.sh && python3 -m unittest discover ui.tests && python3 ui/console.py` without per-package debugging; visual regression for CSS rule presence is now smoke-asserted (catches the v0.7.1 white-on-white bug class pre-release). No breaking changes. **Smallest substantive update in v0.7.x** — 1 new file + 7 updated, narrow edits per file.

## [0.7.1] - 2026-06-12

### Fixed

- **Console dept-badge rendered white-on-white for v0.5.1+ starter depts.** `ui/static/console.css` set `color: white` for all `.dept[data-dept]` badges, but the per-dept background-color rules only covered the stale pre-v0.5.1 dept names (`company`, `engineering`, `rnd`, `sales`, `marketing`, `ops`). The 5 v0.5.1+ starter depts NOT in that stale set (`finance`, `people`, `legal`, `commercial`, `pr`) fell through → white text on white page background → invisible. Visible on every v0.5.1+ consumer's `/agents` page and anywhere else the dept badge renders.
  - **Fix part 1:** added `background: var(--fg-dim)` as a default fallback on the base `.dept[data-dept]` rule. Any unmapped dept (e.g., one created via `/design-department`) now renders with a neutral grey background instead of invisible.
  - **Fix part 2:** mapped the 5 v0.5.1+ starter depts to the 6-color `dept_cycle` from `.claude/task-tracking.config.json` — `finance` → dept-2 (yellow + dark text for contrast); `people` → dept-4; `legal` → dept-5; `commercial` → dept-6; `pr` → dept-1 (cycles back since `pr` + `company` rarely appear adjacent).
  - **Fix part 3:** retained legacy `engineering`/`sales`/`marketing`/`ops` rules so consumers who haven't run `copier update` since pre-v0.5.1 still render correctly.

### Notes

Closes Koroqe/OPOS#16. **Bug-class observation:** CSS rendering quality isn't asserted by the unittest + smoke suite — this bug was discovered by user eyeball during live browser review of the v0.7.0 console. Worth noting as a v0.7.x candidate: visual regression test or `curl`-grep on rendered HTML asserting specific CSS classes work end-to-end. Single-file fix; no breaking changes; no schema changes. Demonstrates the release pipeline scales down to trivial patches as well as up to architectural beats.

## [0.7.0] - 2026-06-10

### Changed

- **`.current-task` is now a newline-delimited array of active issue numbers** (was: single-value file). Matches the existing `.paused-tasks` array pattern. **Backwards-compatible:** v0.6.x single-line content parses correctly as a 1-element array — no migration step required. Multi-active tasks are first-class as of this release; parallel Claude Code sessions can each open + close their own task without colliding.
- `.claude/skills/task-register/SKILL.md` — Step 4 was "refuse-on-exists" (the v0.6.x guard blocking parallel sessions); now "Parse current active-task array" with defensive read-side filtering. Continue regardless of count. Step 10 was `echo $ISSUE_NUM > .current-task`; now `echo $ISSUE_NUM >> .current-task` with duplicate-check. Failure modes section's "`.current-task` already exists" entry REPLACED with "Duplicate issue in active list" (skip + partial outcome, not refuse). History entry now records pre/post `.current-task` array contents for audit.
- `.claude/skills/task-update/SKILL.md` — Step 3 array-aware: auto-picks when exactly 1 entry; aborts with `Multiple active tasks: #<comma-list>. Pass --issue <N>` when 2+ entries and no `--issue` override. v0.6.x single-task behavior preserved as a special case.
- `.claude/skills/task-complete/SKILL.md` — Step 3 array-aware (same pattern as task-update). Step 14 was unconditional delete; now removes the specific completed issue from the array via `grep -v "^${ISSUE_NUM}$"` + optional `rm` if the file becomes empty. v0.6.1 `git mv` for `tasks/<n>.md` archival preserved unchanged.
- `.claude/skills/task-pause/SKILL.md` — Step 2 array-aware (Inputs gains optional `--issue`). Step 5 was unconditional delete; now removes the specific paused issue from the array via the same `grep -v` pattern. Other active tasks in the multi-active workflow are untouched.
- `.claude/skills/task-resume/SKILL.md` — Step 2's pre-v0.7.0 "verify `.current-task` absent" guard REMOVED — multi-active tasks are first-class. Step 5 was `echo $ISSUE > .current-task` (overwrite); now `echo $ISSUE >> .current-task` (append). Step 6's task-update call now passes `--issue $ISSUE_NUMBER` explicitly to avoid the new multi-active disambiguation guard.
- `.claude/agents/company/chief-of-staff.md` — Goal decomposition pattern + First-touch behavior + Owned-processes descriptions all updated for v0.7.0 array semantics. First-touch greeting template gains pluralization variant: `Active tasks: #N₁ — <title₁>, #N₂ — <title₂>, ...` for multi-active workflow (vs `Active task: #N — <title>` for single-task v0.6.x-compatible workflow). Step 4 now iterates `gh issue view` per task (was: ONE task); performance note added for future batch-fetching candidate.
- `README.md.jinja` "How to use OPOS day-to-day" — 7th example bullet added (parallel terminal workflow demonstrating both `/task-register` calls succeeding + each session's First-touch greeting seeing both tasks).
- `RISKS.md.jinja` — **Risk 15 updated** (the actual state-file per-machine risk; Risk 23 is about scheduled-process per-machine state, which is a different concern): "Single-machine parallel-session collision CLOSED in v0.7.0 via the `.current-task` array conversion. Cross-machine state sharing remains the v0.8.x+ work item." **New Risk 30 added** (Intra-machine concurrent-register race; LOW impact; defensive read-side filtering mitigates; future `flock`-based locking is v0.8.x candidate).

### Notes

Closes Koroqe/OPOS#15. **Multi-active-task support landed** — the architectural concern surfaced in this session (parallel Claude Code sessions colliding on `.current-task`) is resolved. Backwards-compatible: existing v0.6.x consumers' single-line `.current-task` content parses as a 1-element array; no migration step. Claude Code provides no session identifier so cross-session race on concurrent `task-register` IS possible but window is small and defensive read-side filtering (drop non-digit lines, dedupe issues at read time) mitigates. **Survey-confirmed isolation:** scheduled-vs-manual architecture untouched (scheduled processes write to `scheduled-runs/`, never touch `.current-task`, use `--issue` overrides for GitHub issue work). Console UI also unaffected (zero `current-task` references in `ui/`). Cross-machine coordination still deferred (Risk 23 unchanged for that dimension). Why minor-bump (0.7.0): semantic contract of `.current-task` changes from "single value, second register refuses" to "array, second register appends" — consumers scripting against the file should be aware. No new files; no new skills.

## [0.6.1] - 2026-05-31

### Added

- **`deliberate-decision` skill** — the framework's missing agent-to-agent critique loop, owned by `coo`. Multi-round propose → critique → revise pattern for high-level company decisions (strategic direction, hiring, market entry, major policy changes). 12-step procedure:
  - **Direct parallel Task calls** for round-N critiques (one per critic — all 6 dept-leads + escalation-target), executed in a SINGLE executor message so they run concurrently. **NOT** through `consult-agent` middleware: `consult-agent` is a skill, not an agent — `Task → skill` doesn't work. The simulation prompt template is reproduced INLINE.
  - **Round-N critic-memory:** each round-N critic receives, as part of the prompt, their own round-(N-1) stance + the proposer's specific response to them. Prevents re-raising already-addressed concerns across rounds.
  - **STANCE parser** (`re.compile(r"^STANCE:\s*(AGREE|CONCERNS|BLOCKER)\s*$", re.MULTILINE)`) with PARSE_FAILED → CONCERNS (critic-side) / DEFER (arbiter-side); UNAVAILABLE classification for failed Task calls (silence is NOT endorsement).
  - **All-AGREE early-exit** at round 1 short-circuits to arbiter.
  - **`/tmp/deliberation-<decision_id>.md` persistence** between rounds — executor reads from disk for the arbiter prompt + artifact render rather than holding the full log in working memory.
  - **Verbatim ESCALATION dict** (verified against agent files): eng-lead → rnd-lead; rnd-lead + finance-lead → coo; people/legal/commercial/pr-lead → ceo; coo → ceo; ceo → None (self-arbitrates with a prepended warning).
  - **UUID-suffixed decision_id** (`<slug>-<6char-uuid>` via Bash `uuidgen`) — collision-free across machines / rapid succession.
  - **Human-in-the-loop at step 12:** user APPROVE → artifact written + tmp cleaned; REJECT → tmp cleaned, partial outcome history; REQUEST_ANOTHER_ROUND → loop (absolute cap 5 rounds total).
  - **mkdir -p company/decisions/** before write — handles old consumers who scaffolded pre-v0.6.1.
- **`shared/templates/decision.md.tmpl`** — 10-field frontmatter (date, time, decision_id, proposer, critics, arbiter, rounds_run, verdict, tags, early_exit_at_round) + body sections (Proposal, Round N × M, Arbiter verdict, Rationale, Follow-ups, Audit). Audit section explicitly notes deliberation-induced Task calls do NOT write to `consult-agent/history/`.
- **`company/decisions/` folder convention** — sibling to backlog/strategy/policies/knowledge-base/hiring. Ships with README + `.gitkeep` as framework CORE (propagates to existing v0.6.0 consumers via `copier update`); per-decision dated files (`202[0-9]-*.md`) are runtime-only and excluded.

### Changed

- `.claude/agents/company/coo.md` — `owns_processes:` `[company-setup]` → `[company-setup, deliberate-decision]`. Role narrative gains v0.6.1 paragraph; Outputs gains 4th bullet on decision artifacts; Owned processes gains `deliberate-decision` entry.
- `README.md.jinja` — "How to use OPOS day-to-day" gains a 6th example (Berlin sales-office hypothetical → coo → deliberate-decision → arbiter → artifact). Inline cost note: "~15 consult-agent-pattern Task calls per deliberation; trigger only for decisions whose stakes justify the cost."
- `.claude/agents/company/chief-of-staff.md` Framework expertise bullet — `"All 16 v0.5.3 skills"` → `"All 20 v0.6.1 skills"`. Backfills the v0.6.0 omission (3 scheduling skills) AND adds `deliberate-decision (NEW v0.6.1)`. Skill-count math explicitly: 10 owned + 9 framework-wide + 1 dept-scoped (deploy) = 20. owns_processes UNCHANGED (Framework expertise is a knowledge claim, not ownership).
- `copier.yml` — `_exclude` adds `company/decisions/202[0-9]-*.md` (per-adopter decision artifacts).
- **`.claude/skills/task-complete/SKILL.md` step 13 — `mv` → `git mv`** (bonus fix). Closes the v0.5.3 / v0.6.0 dual-tracking bug at root: plain `mv` left `tasks/<n>.md` tracked alongside `tasks/closed/<n>.md` in HEAD, requiring retroactive cleanup commit `b775b0f`. `git mv` stages the deletion atomically; backwards-compat fallback to `mv` semantics if file is untracked.
- `RISKS.md.jinja` — new Risk 27 (deliberation cost burn).

### Notes

Closes Koroqe/OPOS#14. **The framework gains agent-to-agent deliberation** — the propose→critique→revise loop that's been load-bearing on 6 consecutive releases via plan-critic is now a first-class company process for high-level decisions. Cost: ~15 subagent invocations per default 2-round deliberation (Risk 27). Plan-critic + post-ExitPlanMode pressure-test load-bearing for 7 consecutive releases (v0.4.0 through v0.6.1) — this release's plan went through both layers: plan-critic surfaced 27 findings (including a CRITICAL ESCALATION-dict-wrong: people/legal/commercial/pr-lead escalate to CEO, not COO); pressure-test surfaced 8 architectural issues (direct-Task-vs-consult-agent ambiguity, tmp-file persistence, round-N critic-memory, etc.). **New convention candidate this release:** post-ExitPlanMode pressure-test for any skill that orchestrates multi-step subagent work — plan-critic catches paper-level issues, pressure-test catches execution-mechanics issues. No breaking changes.

## [0.6.0] - 2026-05-30

### Added

- **Scheduling mechanism** — three new `ops-manager`-owned skills that turn OPOS from request-driven to autonomous-capable. Any process with the 4 optional scheduling frontmatter fields (`schedule`, `runtime`, `non_interactive`, `authority`) can fire on a cron schedule via Claude Code's built-in cron tools:
  - `/schedule-process <name>` — wraps `CronCreate`. Validates frontmatter, composes a routine prompt with an authority prelude (declared-contract enforcement via prompt injection + in-band self-check), registers the routine, caches the routine id locally. Idempotent (no-op on re-run with no diff; confirm-on-diff for updates). Partial-failure rollback: if local cache write fails after live `CronCreate` succeeds, attempts `CronDelete` automatically; if that fails, prints orphan routine id for manual cleanup.
  - `/unschedule-process <name>` — wraps `CronDelete`. Cache fast-path with `CronList` fallback for fresh-machine bootstrap. Leaves source PROCESS.md frontmatter untouched (re-activate via `/schedule-process` without re-editing). Idempotent (no-op if not scheduled).
  - `/list-scheduled-processes` — wraps `CronList`. Read-only drift detection: classifies each row as OK / MISSING / ORPHAN / DRIFT / INVALID_INTENT. CronList is authoritative — fresh-machine safe. Warns on overlapping cron times (file-conflict risk).
- **`ui/scheduling.py`** — new Python module (sibling to `ui/validate.py`). Exposes `validate_frontmatter(process_md_path) -> (ok, errors)` enforcing 5 rules: all-or-nothing (4 fields must move together), 5-field POSIX cron format + reject every-minute, runtime allow-list (`claude-schedule` only in v1), `non_interactive` literal boolean (not string), `authority` non-empty list with allow-list members and `read_only` mutex.
- **`shared/templates/scheduled-run.md.tmpl`** — new per-run record template. 11-field schema (superset of history): `date`, `run_id`, `skill`, `triggered_by: schedule`, `outcome`, `duration_min`, `authority_declared`, `authority_used`, `verification_state` (unverified | verified — human marks verified after first review), `proposed_delta`, `status`.
- **`scheduled-runs/` folder convention** — sibling to `history/`, never mixed. Scheduled invocations write to `scheduled-runs/`; manual invocations continue writing to `history/`. Split keeps daily-cron noise from drowning out rare manual process-improvement signal.
- **Design-time integration** — `/design-process` step 7 now enumerates 4 trigger-mechanism options (was 3): manual / hook-driven / hybrid / **scheduled (cron-driven)**. Picking "scheduled" populates the 4 frontmatter fields and eager-creates `scheduled-runs/.gitkeep`.
- **`ui/tests/test_scheduling.py`** — 11 unittest fixtures (manual-only valid + 10 validation cases).
- **`ui/tests/test_scheduled_run_schema.py`** — 5 unittest fixtures asserting template schema parses + all 11 fields present + `triggered_by` literal `schedule`.

### Changed

- `shared/templates/PROCESS.md.tmpl` — 4 commented-out scheduling frontmatter fields added under `state_schema`; new "Scheduled runs" body section documenting the 11-field per-run schema and the prelude-string convention for distinguishing scheduled vs manual at run time.
- `.claude/agents/company/ops-manager.md` — `owns_processes:` extended from 3 (`[design-process, design-agent, design-department]`) to 6 (adds `schedule-process`, `unschedule-process`, `list-scheduled-processes`). Role narrative + delegation pattern + Owned processes section all updated. ops-manager now owns BOTH meta-design family AND meta-scheduling family.
- `.claude/skills/design-process/SKILL.md` — steps 6 + 7 + 9 updated for the new "scheduled" trigger option (populate 4 fields; eager-create `scheduled-runs/.gitkeep`). PROCESS.md step summary mirrors.
- `CLAUDE.md.jinja` — addendum to "Self-improvement log schema" documenting `scheduled-runs/` folder convention.
- `copier.yml` — `_exclude` adds `**/scheduled-runs/202[0-9]-*.md` (runtime entries, never shipped) + `.claude/scheduled-processes.json` (per-machine cache).
- `.gitignore` — same patterns.
- `MAINTAINER.md` — "Adding runtime state" section gains v0.6.0 subsection documenting the new paths + the Claude Code internal-tool-name dependency.
- `README.md.jinja` — new "Scheduling processes" section between "How to use OPOS day-to-day" and "Updating from upstream"; documents the 4 frontmatter fields with copy-paste example, the 3 skills, the design-time integration, the declared-contract semantics of `authority:`, the `scheduled-runs/` vs `history/` split, and a 10-use-case condensed narrative.
- `RISKS.md.jinja` — 9 new risks (18-26): Authority is declared contract (HIGH, documented limitation); Subscription quota burn; Silent cloud failures; Manual-vs-scheduled behavior divergence; Concurrent-run collisions; Live registrations per-machine; Drift between PROCESS.md and live; Partial-failure during schedule-process; Tool-name dependency on Claude Code internals.

### Notes

Closes Koroqe/OPOS#13. **OPOS becomes autonomous-capable.** This is the first release where the framework can run unattended — weekly metrics reports, monthly summaries, scheduled audits all fire without an open Claude Code session. Architecturally significant: ops-manager now owns 6 skills (3 meta-design + 3 meta-scheduling) and is the single owner of the framework's two self-extension axes (what processes exist; when they run). Plan critic load-bearing for 6 consecutive releases (v0.4.0 + v0.5.0 + v0.5.1 + v0.5.2 + v0.5.3 + v0.6.0); pre-execution tool-name validation (new convention this release) caught a critical brainstorm-plan naming error (`create_scheduled_task` → `CronCreate`) before any wrapper SKILL.md was written — saving 3 wrapper files from being wrong. `authority:` v1 enforcement is a declared contract (prompt injection + in-band self-check), NOT a runtime sandbox; post-run guard deferred to v2. No breaking changes (all 4 scheduling frontmatter fields are optional collectively); existing v0.5.x consumers receive the new skills + template + ui/scheduling.py + design-process update automatically via `copier update` (`.claude/skills/`, `shared/templates/`, `ui/` are NOT in `_skip_if_exists`).

## [0.5.3] - 2026-05-30

### Added

- **`design-department` skill** — third member of the `design-*` family (after `design-process` v0.1.0 and `design-agent` v0.4.0). Closes the final org-chart-expansion gap; RISKS Risk 8 is now **FULLY CLOSED**. Owned by `ops-manager`. Top-level depts only; sub-depts deferred to a future `design-subdept` skill.
  - **12-step procedure** mirroring `design-agent`'s structure: framework read → dept-intent parse → name + slug + reserved-list validate → top-level placement → lead-agent decision → `consult-agent` calls (ceo + coo always; one optional dept-lead/sub-lead) → artifact-type capture → draft from `DEPARTMENT.md.tmpl` → present → iterate → approval gate → write the charter (ONLY the charter — no auto-scaffold of `data/` or `backlog/` subdirs, matching 5 of 6 v0.5.1 starters) → history entry.
  - **Context-detected charter suffix.** 2-stat check: `copier.yml` at repo root AND root `CLAUDE.md.jinja` present → framework context (write `.md.jinja`); otherwise consumer context (write `.md`).
  - **Verbatim slug regex** `^[a-z][a-z0-9-]{0,63}$` (matches `ui/validate.py:_SLUG_RE` line 15 exactly). Earlier design-* skills' `{1,62}` documentation drift acknowledged but not retroactively corrected (out of v0.5.3 scope).
  - **Framework-reserved dept-name list** `{rnd, finance, people, legal, commercial, pr, engineering, company}` blocks adding a parallel `engineering/` dept (the v0.5.1 merge folded engineering under `rnd`). Exact whole-string equality; sub-tokens like `customer-success` are allowed.
  - **Lead-agent step 5** asks the user (default yes); the skill EMITS a `/design-agent` recommendation at step 11 for the user to invoke in the next turn — does NOT auto-invoke per the v0.5.1 `allocate-resource` anti-pattern (the `Task` tool spawns subagents but cannot execute slash commands).
  - **Sub-dept ABORT** at step 4 with a pointer to `/design-agent` for sub-lead patterns under existing depts.

### Changed

- `ops-manager.md` `owns_processes:` extended `[design-process, design-agent]` → `[design-process, design-agent, design-department]`. Body Role narrative adds the "As of v0.5.3, ops-manager owns the FULL design family" sentence. New delegation-pattern bullet for new-department gaps. Escalation rules case (a) reworded from "department creation out of scope" to "user rejects a `design-department` proposal" — the tooling gap is gone; escalation now fires only on user rejection.
- `RISKS.md` Risk 8 — status flipped from `**CLOSED in v0.4.0**` to `**FULLY CLOSED in v0.5.3**`. Risk title widened from "cannot create new agent roles" to "cannot create new agent roles or new dept charters". New v0.5.3 Resolution paragraph mirrors the v0.4.0 one with full implementation detail (12 steps, context-detection, reserved list, emit-not-invoke pattern). Sub-dept gap explicitly noted as the future `design-subdept` candidate.
- `design-process/SKILL.md` Failure modes — "new agent role required" branch's dept-charter sub-clause now invokes `design-department` inline instead of escalating to `coo`. `coo` escalation preserved as fallback when the user rejects the dept design.
- `README.md.jinja` "How to use OPOS day-to-day" — added a 5th example user prompt ("We need a customer-success department" → ops-manager → design-department → consultations → charter + lead-agent same-session) between the marketing-analyst and deploy-status examples.
- `chief-of-staff.md` Framework expertise bullet — skill count `15 v0.5.1` → `16 v0.5.3`; `design-department (NEW v0.5.3)` highlighted in the listing.

### Notes

Closes Koroqe/OPOS#12. **The full design family is now operational** — `ops-manager` can generate any framework primitive (skill via `design-process`, agent via `design-agent`, dept via `design-department`) from natural-language input. The framework's self-extension loop is fully closed at the org-chart level. Plan critic load-bearing for 5 consecutive releases (v0.4.0 + v0.5.0 + v0.5.1 + v0.5.2 + v0.5.3): 13 findings this round (0 critical, 5 major, 8 minor); all CRITICAL/MAJOR addressed in-plan before execution. No breaking changes (patch); `.claude/skills/` is NOT in `_skip_if_exists` so existing v0.5.0/v0.5.1/v0.5.2 consumers receive `design-department` automatically via `copier update`.

## [0.5.2] - 2026-05-30

### Added

- **`chief-of-staff` promoted to the explicit OPOS steward** — single conversational entry point for any session opened at the repo root. Five new body sections in `.claude/agents/company/chief-of-staff.md`:
  - **Steward role** — codifies the user → chief-of-staff → everything mental model. Steward never asks user to invoke `/some-skill`; user describes intent, steward maps to capability.
  - **Framework expertise** — what the steward knows by heart (15 skills, 13 agents, 9 templates, 6 depts, the `allocate-resource` AI-first kernel, the CLAUDE.md cascade, the release pipeline). Knowledge stays current by reading `.claude/skills/*/history/` on demand; in doubt, the steward consults via `consult-agent` rather than guesses.
  - **Goal decomposition pattern** — 5-step procedure when user states a goal-shaped intent: read state autonomously → parse intent → 1-3 line plan → execute → concise report.
  - **Permission tiers** — 5 levels (Auto / Notice / Confirm / Explicit approval / Hard refuse) with concrete examples for each. Includes the **heuristic for tier selection** (if the undo path requires more than `git checkout` of a file or `gh release create` to recreate, escalate at least one tier). Documents the convention-vs-enforcement distinction (these tiers are convention; Claude Code's `.claude/settings.json` handles hard enforcement).
  - **First-touch behavior** — greeting protocol at session start. Step 0 is the ad-hoc-skip heuristic ("what is…", "show me…" first-message patterns skip the greeting entirely). Steps 1-5 handle missing `.current-task` / `.paused-tasks` / empty history / unauthenticated `gh` gracefully (no errors on fresh scaffold). Greeting template: ≤3 lines, status + open question, no setup prompts, no menus.
- **Root `CLAUDE.md.jinja` "Default posture for sessions opened at this repo root"** section — activates the steward UX automatically. Placed between Values and Operating principles. Instructs Claude to read `chief-of-staff.md` in full, read `.current-task` + recent history + GitHub state, and greet per First-touch behavior — all before responding to the user's first message. Explicit dept-folder fallback (e.g. `cd departments/finance && claude` → act as `finance-lead`).
- **README "How to use OPOS day-to-day"** section — placed immediately after "First steps after scaffold". Shows 4 example user prompts and how the steward decomposes each ("Let's ship a feature for X" → slice plan + task-register + commits + release-from-changelog + close; "We need a marketing analyst" → people-lead → allocate-resource → AI/human route; etc.). Closing line: "You don't memorize skill names. You state intent — the steward maps it to capability."

### Changed

- `chief-of-staff.md` `description:` rewritten from `"Coordinates between CEO/COO and departments, manages company-level backlog and task tracking"` to `"The OPOS steward — single conversational entry point. Knows the entire framework; decomposes user goals into primitives; executes autonomously by default; asks permission only for commits / releases / agent creation / destructive ops."`
- `chief-of-staff.md` `## Delegation pattern` Calls section expanded — explicit mention of `consult-agent` as the dispatch mechanism + "can consult ANY of the 13 framework agents" framing.
- `chief-of-staff.md` `## Inputs` section adds **natural-language goals** as the most common input type.
- `chief-of-staff.md` `## Outputs` section adds **concise status reports** (1 line per executed step; full detail in history entries).

### Migration

The root `CLAUDE.md` "Default posture" section will NOT auto-propagate to existing v0.5.0 / v0.5.1 consumers via `copier update`. Reason: root `CLAUDE.md` is in `copier.yml _skip_if_exists` (v0.5.0 introduced this so founder-written Mission/Values survive updates). The trade-off: framework changes to root `CLAUDE.md` (rare; previous changes were v0.3.1's `time:` schema field and v0.5.1's engineering→rnd cascade example) require manual application by existing consumers.

**For existing consumers** (those who scaffolded from v0.5.0 or v0.5.1 before this release):

```bash
# 1. Pull v0.5.2 framework changes
copier update --vcs-ref v0.5.2

# 2. Manually copy the "Default posture" section from the framework's CLAUDE.md
#    at the v0.5.2 tag into your root CLAUDE.md between Values and Operating
#    principles:
gh api repos/Koroqe/OPOS/contents/CLAUDE.md.jinja?ref=v0.5.2 \
  --jq '.content' | base64 -d | \
  awk '/^## Default posture/{p=1} /^## Operating principles/{exit} p'

# Paste the printed section into your local CLAUDE.md between Values and
# Operating principles. Save.

# 3. Verify the steward UX activates: open Claude Code at your repo root,
#    type "hi", expect the chief-of-staff greeting (≤3 lines, status + "What
#    can I do?", no setup prompts).
```

`chief-of-staff.md` and `README.md` updates DO auto-propagate (those files are not in `_skip_if_exists`). New consumers scaffolding directly from v0.5.2 get the Default posture section on initial scaffold — no manual step needed.

### Notes

- Closes [#11](https://github.com/Koroqe/OPOS/issues/11) — "v0.5.2 — chief-of-staff as explicit steward."
- **The framework now has a single conversational entry point.** Users state goals; the steward executes. The OPOS UX shifts from "user learns 15 skill names and routes manually" to "user states intent, steward routes." This is the natural conclusion of v0.5.1's opinionated-framework direction.
- **Plan critic step now load-bearing for 4 consecutive releases** (v0.4.0 → v0.5.0 → v0.5.1 → v0.5.2). Each release surfaced findings the original plan would have left broken. This release: 9 findings (5 MAJOR + 4 MINOR), all CRITICAL/MAJOR addressed in-plan.
- **Smallest v0.5.x release** by design: 7 slices, 4 files updated, 0 new framework files. Promoting an existing agent rather than adding new primitives.
- **The chief-of-staff agent is now formalizing itself.** Meta-step in the framework's evolution: the agent who orchestrates every release is the deliverable.

## [0.5.1] - 2026-05-30

### Added

- **5 new starter departments** — `finance`, `people`, `legal`, `commercial`, `pr`. Each with a `CLAUDE.md.jinja` charter (Mission/Roles/Escalation/Data scopes/Processes-as-skills/Pointers sections) rendered from the new `shared/templates/DEPARTMENT.md.tmpl`. Each dept also gets its own lead agent (see below). Total starter depts: 2 → 6 (`rnd` umbrella + the 5 new).
- **5 new dept-lead agents** — `finance-lead`, `people-lead`, `legal-lead`, `commercial-lead`, `pr-lead`. All `model: opus`. Tools sized for AI-first execution per the v0.4.0 design-agent ladder. `people-lead` owns the NEW `allocate-resource` skill.
- **`allocate-resource` skill** (owner: `people-lead`) — **the AI-first kernel**. 9-step interactive procedure that runs the 4-question decision tree (text-based work? avoids physical action? avoids legal accountability? avoids needing lived experience?) → AI route EMITS `/design-agent` recommendation (does NOT auto-invoke; honest about the Task-tool semantic gap per the v0.5.1 plan critic finding); human route writes a job spec to `company/hiring/<slug>.md` using the new `HIRING-SPEC.md.tmpl`. Explicit slug-derivation algorithm (stop-word list + first 3-5 tokens + `safe_slug` regex + `-2`/`-3` collision-check). Glob-based coverage check against existing agents/skills. PROCESS.md state_schema commented per template convention.
- **2 new templates** — `shared/templates/DEPARTMENT.md.tmpl` (6 tokens: DEPT_NAME, DEPT_TITLE, MISSION, LEAD_NAME, ESCALATION, DATA_SCOPES) used by Slice 2's 5 charters and (eventually) `design-department` skill; `shared/templates/HIRING-SPEC.md.tmpl` (9 tokens) used by `allocate-resource` step 6 human route. Both follow the v0.5.0 POLICY.md.tmpl comment-header-stripping convention (rendered files don't show token instructions).
- **`company/hiring/` folder convention** — `.gitkeep` + README documenting the `pending → approved → posted → filled` lifecycle. First explicit application of the kb-curator dogfood `proposed_delta` finding from v0.4.0 ("ship `.gitkeep` + README when an agent introduces a new folder convention").
- **AI-first kernel** section in `README.md` documenting the philosophy + the 4-question decision tree + how the 6 default depts are designed around it.
- **RISKS Risk 17** — v0.5.1 dept restructure migration steps for theoretical v0.5.0 consumers.

### Changed

- **Engineering folds into R&D as the building branch.** `departments/engineering/` removed entirely; `.claude/agents/engineering/` removed entirely. `eng-lead.md` and `eng-reviewer.md` moved to `.claude/agents/rnd/`. The `deploy` dept-nested skill moved to `departments/rnd/.claude/skills/deploy/`. The `example-add-rollback-step.md` backlog item moved to `departments/rnd/backlog/`. Engineering's `backlog/README.md` and `data/README.md` content was MERGED into R&D's existing READMEs (rather than overwriting). `eng-lead.md` frontmatter: `department: engineering → rnd`; Escalation rules body: `coo → rnd-lead`. `eng-reviewer.md` frontmatter: `department: engineering → rnd`.
- **`rnd-lead.md` scope expansion** — description + body rewritten for the umbrella role (research + engineering execution + production + product/service delivery). `Calls:` adds `eng-reviewer` as sub-lead. `owns_processes: [] → [deploy]` (binding-of-record stays with `eng-lead` who executes; rnd-lead owns at the umbrella level).
- **`departments/rnd/CLAUDE.md.jinja`** Roles section: adds `eng-lead` + `eng-reviewer` bullets. Mission expanded. Data scope covers both research AND engineering flavors.
- **`company-setup` SKILL.md** restructured from 10 → 9 steps. Old step 6 (engineering decision) + old step 7 (rnd decision) merged into a single richer step 6: 6-dept loop covering all v0.5.1 default depts (rnd umbrella + finance + people + legal + commercial + pr) with `keep` or `customize` per dept. Old step 8 (policies) → 7; old step 9 (smoke) → 8; old step 10 (history) → 9. PROCESS.md `success_criteria.dept_decisions_applied` wording updated.
- **`copier.yml _skip_if_exists`** adds `company/hiring/**` (founder-owned per the new folder convention).
- **12 downstream files updated** to remove orphaned references to `departments/engineering/` and `.claude/agents/engineering/`: `design-process/SKILL.md` (reference example path), `design-agent/SKILL.md` (dept-tier reference agent path), 3 PROCESS.md files with "engineering's domain" body framing (`sync-from-core`, `task-register`, `release-from-changelog`), 4 company-tier agents' `Calls:` example lists (`ceo.md`, `coo.md`, `chief-of-staff.md`, `ops-manager.md`) — replaced `(e.g. eng-lead)` with the enumerated 6 dept leads; root `CLAUDE.md.jinja` cascade example; `RISKS.md.jinja` Risk 4 verification recipe (subagent count baseline 6 → 13; `cd departments/engineering` → `cd departments/rnd`); `shared/templates/BACKLOG-ITEM.md.tmpl` example INTENDED_TARGET.
- **`README.md.jinja`** swept for the 5 specific hardcoded engineering references (per plan critic MAJOR #8): "First steps" dept-mission list, "Quickstart" worked example, cascade-model session example (3 lines), backlog-item link, Subscopes ship-with note. New "AI-first kernel" section added.
- **Test count stable at 37** — 2 existing tests updated (`test_includes_dept_nested` deploy.dept assertion engineering → rnd; `test_includes_company_synthetic` now asserts the 6 v0.5.1 starter depts and explicitly NOT engineering).

### Removed

- **`departments/engineering/`** (entire folder; content moved to `departments/rnd/` per the merge).
- **`.claude/agents/engineering/`** (entire folder; eng-lead + eng-reviewer moved to `.claude/agents/rnd/`).

### Migration

For theoretical v0.5.0 consumers updating to v0.5.1, `copier update` does NOT auto-apply the restructure (the `_skip_if_exists` pattern protects `departments/**` and `.claude/agents/**` from overwrite, but the framework-side REMOVAL of `engineering/` leaves stale content in the consumer). Manual cleanup steps:

```bash
# 1. Move agents under rnd
git mv .claude/agents/engineering/eng-lead.md .claude/agents/rnd/eng-lead.md
git mv .claude/agents/engineering/eng-reviewer.md .claude/agents/rnd/eng-reviewer.md
rm -rf .claude/agents/engineering/

# 2. Move dept-nested skill + example backlog item
git mv departments/engineering/.claude/skills/deploy departments/rnd/.claude/skills/deploy
git mv departments/engineering/backlog/example-add-rollback-step.md departments/rnd/backlog/

# 3. Either merge engineering's READMEs into rnd's, or accept rnd's + delete
rm departments/engineering/backlog/README.md departments/engineering/data/README.md

# 4. Remove the now-empty engineering folder
rm -rf departments/engineering/

# 5. Update eng-lead.md frontmatter: department: engineering → rnd
#    Update eng-lead.md body Escalation rules: coo → rnd-lead
#    Update eng-reviewer.md frontmatter: department: engineering → rnd

# 6. Verify
bash ui/smoke.sh                                # 16/16 should pass
python3 -m unittest discover ui.tests           # 37/37 should pass
```

See RISKS Risk 17 for the longer-form discussion of the trade-off.

### Notes

- Closes [#10](https://github.com/Koroqe/OPOS/issues/10) — "v0.5.1 — 7-dept AI-first org chart + allocate-resource skill".
- **The most opinionated release yet.** v0.5.1 ships a SPECIFIC organizational philosophy as starter content, not just primitives. Founders adopting OPOS now START with the 6-dept structure (rnd umbrella + finance + people + legal + commercial + pr) and the AI-first kernel codified as `allocate-resource`. The framework was previously domain-agnostic (engineering + rnd were generic examples); v0.5.1 makes the AI-first-company philosophy load-bearing.
- The `allocate-resource` step 5 AI-route design is the FIRST explicit framing of the "skills can RECOMMEND next-turn slash commands but cannot AUTO-INVOKE them via Task" convention. Surfaced as a CHANGELOG-worthy framework constraint.
- Plan critic pass surfaced 22 findings (5 CRITICAL + 11 MAJOR + 6 MINOR); all addressed in-plan. Two consecutive releases (v0.5.0 + v0.5.1) saved from broken state by the critic step. The plan-critic loop is now load-bearing framework infrastructure.
- First explicit application of the kb-curator-dogfood `proposed_delta` finding from v0.4.0: shipping `.gitkeep` + README for new folder conventions (here: `company/hiring/`).
- Total starter content: 6 depts (was 2), 13 agents (was 8), 15 skills (was 14).

## [0.5.0] - 2026-05-29

### Added

- `company-setup` skill (owner: `coo`) — first-run conversational founder onboarding. 10-step procedure that prompts for Mission, Values, top 3-5 strategic priorities, engineering + R&D dept missions (keep/customize), and 0-3 initial policies. Writes the answers to `CLAUDE.md` (Mission + Values), `company/strategy/priorities.md`, optionally-customized `departments/<dept>/CLAUDE.md`, and `company/policies/<slug>.md` files. Tools: `[Read, Edit, Write, Bash, Grep, Glob]` (least-privilege per the v0.4.0 design-agent ladder; explicit exclusions). Anchored abort check on the unique `<one short sentence>` placeholder token. Refuses naming conflicts with a hand-maintained 11-entry framework-reserved list (`secrets, restricted, risks, framework, audit, history, mission, values, charter, strategy, policies`) — exact whole-string match. Step 9 runs the greppable subset of the RISKS verification recipe inline; conversational steps (`List available subagents`) deferred to founder verification post-setup. History entry naming: `setup-<COMPANY_NAME_lowercased>`.
- `shared/templates/POLICY.md.tmpl` — 7 substitution tokens (`TITLE`, `SLUG`, `OWNER`, `EFFECTIVE_DATE`, `SCOPE`, `RULE`, `REVIEW_CADENCE`). No `version:` field (no policy-versioning convention exists yet — would create an unsourced obligation). Comment-header-stripping convention: unlike other templates, the HTML comment block is REMOVED at render time by `company-setup` step 8 so the founder reads their own policy without seeing token instructions.
- README "First steps after scaffold" section — 3-step founder workflow inserted between the scaffold code block and "Updating from upstream". Makes the post-scaffold flow obvious (`copier copy → /company-setup → /serve-console`).

### Changed

- `copier.yml`: root `CLAUDE.md` moved to `_skip_if_exists` (was: CORE / auto-updated). **Rationale:** v0.5.0 introduces the convention that founders own root `CLAUDE.md` after scaffold (Mission and Values are founder-content written by `/company-setup`). Without this change, every `copier update` would attempt to overwrite founder-written content, generating `.rej` files (the exact friction Risk 9 warns against). **Trade-off:** future framework changes to root `CLAUDE.md` (rare — last was v0.3.1's `time:` schema field) no longer auto-propagate to consumers; consumers must manually pull such changes. Documented inline in the YAML comment.
- `coo` agent: `owns_processes: [] → [company-setup]`; `tools:` adds `Bash` (needed for step 9's `grep`/`find`/`git status`); `description:` updated to mention company-setup ownership (discoverability via consult-agent / design-agent). Body Role section gains a v0.5.0 narrative sentence; Owned processes section replaces the `(none directly)` placeholder with a bullet for company-setup.
- README scaffold example: `--vcs-ref v0.1.0 → v0.5.0`; added a brief note that root `CLAUDE.md` is now consumer-owned post-scaffold.

### Notes

- Closes [#9](https://github.com/Koroqe/OPOS/issues/9) — "v0.5.0 — company-setup skill (founder onboarding)".
- No breaking changes for v0.4.x consumers. The `copier.yml _skip_if_exists` addition for root `CLAUDE.md` is BACKWARD-COMPATIBLE for existing consumers (they already have a CLAUDE.md, so the skip rule just preserves it — same behavior as if they had hand-edited it before).
- **First consumer-facing skill** (vs prior framework-internal additions like `design-agent`). The user's own `zipread` company is the inaugural founder use. The `proposed_delta` from that run will be the v0.5.1 signal source — mirror the v0.4.0 → kb-curator-dogfood → v0.4.1-candidates pattern.
- Plan critic pass surfaced 28 findings (3 CRITICAL, 19 MAJOR, 6 MINOR) — all CRITICAL/MAJOR addressed in-plan. The CRITICAL fixes: rendered `.md` paths (not `.jinja`), `<one short sentence>` literal token anchor for abort check, and the `copier.yml` `_skip_if_exists` addition (the most important — would otherwise have caused every `copier update` to conflict).
- kb-curator first-dogfood `proposed_delta` follow-ups (logged in `.claude/skills/design-agent/history/2026-05-29-kb-curator.md`) — "document conflict-resolution heuristic in design-agent" and "ship `.gitkeep` + README for new folder conventions" — deferred to v0.5.1 (not blocking founder onboarding).

## [0.4.0] - 2026-05-29

### Added

- `design-agent` skill (owner: `ops-manager`) — mirrors `design-process` for creating new agent files. 12-step interactive procedure with `consult-agent`-based dept-lead/escalation-target/delegation-target consultations, least-privilege tools allow-list ladder, AGENT.md.tmpl token validation, delegation-cycle check, slug-regex validation (`^[a-z][a-z0-9-]{1,62}$` — same as `ui/validate.py:safe_slug`), TOCTOU re-check at file-write time, and history-entry-with-skipped-consultations record. PROCESS.md retrofits `state_schema:` from start (LangGraph pattern from v0.2.0): `discovering → consulting → drafting → presenting → iterating → committing`.
- Console agent ergonomics: `/agents` page footer hint pointing at `/design-agent` invocation; `/agents/<dept>/<name>` detail page prepends a `/consult-agent` callout with the agent's name substituted (Jinja2 autoescape protects against HTML injection in malformed names).
- `.cli-hint` CSS class in `ui/static/console.css` (matches `.warn` / `.panel` aesthetic).
- 3 new template-render tests in `ui/tests/test_templates.py` (consult-hint substitution, autoescape defense, agents-list hint). Test count: 34 → 37.

### Changed

- `design-process` SKILL.md Failure modes "New agent role required" — now invokes `design-agent` inline (both owned by ops-manager) instead of escalating to `coo` as the first action. `coo` escalation preserved as fallback when the user explicitly rejects the agent design. The new-DEPARTMENT-charter case still escalates to `coo` (no `design-department` skill yet — likely v0.5.0+).
- `ops-manager` agent: `owns_processes:` grows from `[design-process]` to `[design-process, design-agent]`. Role + Delegation + Escalation sections updated to reflect the v0.4.0 hand-off pattern.
- RISKS.md Risk 8 status: `LOW impact; documented escalation` → `CLOSED in v0.4.0` (with pointer to `.claude/skills/design-agent/` + the remaining new-department-charter gap noted).

### Notes

- Closes [#8](https://github.com/Koroqe/OPOS/issues/8) — "v0.4.0 — design-agent skill + agent ergonomics".
- No breaking changes for v0.3.x consumers. `copier update` flows cleanly: the new `design-agent/` directory is a CORE addition; `ui/templates/agents.html` + `ui/templates/agent.html` are CORE updates (consumers who hand-edited them will see `.rej` per Risk 9, same as any CORE update).
- `release-from-changelog` SKILL.md was NOT modified in this release — its v0.3.1 8-step procedure (with the pre-release scaffold check at step 5) is exercised cleanly on this release.
- All 8 GitHub issues to date (#1–#8) will be CLOSED after this release ships.

## [0.3.1] - 2026-05-29

### Fixed

- `parse_skills()` in `ui/data.py` now discovers dept-nested skills under `departments/<dept>/.claude/skills/<name>/` in addition to root-level `.claude/skills/<name>/`. Surfaced during the v0.3.0 console UX walkthrough: `/skills/deploy` returned 404 even though the example `deploy` skill ships nested under `engineering/`. The `Skill` dataclass gains a `dept` field (empty for root, dept name for nested); on name collisions, root-level wins (matching the cascade convention).

### Changed

- `release-from-changelog` SKILL.md gains a new step 5 (`prerelease_scaffold_check_passed`) — runs `copier copy . /tmp/X --vcs-ref=HEAD` and asserts exit 0 BEFORE tagging. Catches Copier-side template-rendering breakage before the release is cut. Surfaced from v0.3.0's `.html.jinja` → `.html` rename incident which required a destructive delete-and-re-cut. The skill's `PROCESS.md` bumps to v0.2.0.
- History entry schema (root `CLAUDE.md` Self-improvement log section) gains an optional `time: HH:MM` field. The console activity feed uses it as the secondary sort key (within a date) so multiple runs on the same day order chronologically. Backwards-compat: older entries without `time` continue to sort by `run_id` alphabetic.
- Console dashboard: "Departments" tile renamed to "Scopes" with a "N depts + 1 company" breakdown sub-line; zero-count task tiles render as dimmed plain text (no link) so users don't click into empty filtered lists.
- Dept detail page (`/departments/<name>`) now includes physically-nested skills (`skill.dept == name`) in addition to skills owned by dept members. Skill detail page surfaces a "Scope" row showing the dept badge or "root".
- `task-register` SKILL.md step 9 (v0.3.0 fix exercised again): now `URL=$(gh issue create ...)` + `basename` — the bogus `--json` flag is gone.

### Notes

- Closes [#7](https://github.com/Koroqe/OPOS/issues/7) — "v0.3.1 patch — console UX fixes + v0.3.0 carryover".
- No breaking changes. Pure patch — `copier update` flows cleanly for any v0.3.0 consumer; the new `time:` field is optional and existing history entries continue to render correctly.
- Test coverage grows 30 → 34 unittest cases (test_includes_dept_nested, test_root_wins_on_name_collision, test_time_field_used_as_secondary_sort, test_missing_time_falls_back_to_run_id).

## [0.3.0] - 2026-05-28

### Added

- `ui/` directory — a local-host **read-only console** that renders the framework's markdown + JSON as a CRM-style web UI. Boot with `python3 ui/console.py` (or via the new `serve-console` skill). Five pages plus four detail variants: dashboard, tasks (with state/dept/owner filters), agents (grouped by dept), skills (grouped by owner agent), departments, activity feed (chronological history-entry stream). Reads files on every request — always fresh. Defaults to `127.0.0.1:8765`; `--host 0.0.0.0` exposes on the LAN (warned in `serve-console` SKILL.md).
- `serve-console` skill (owner: `chief-of-staff`) — one-command launch of the console with dependency checks (Python 3.10+, `jinja2`, `markdown`) and a clear install hint when `markdown` is missing. Long-running foreground process; abnormal-exit history entries only.
- `ui/handlers/` package — per-resource handler modules (`dashboard`, `activity`, `agents`, `skills`, `tasks`) that register themselves via `install(pattern, handler)` at import time, populating a master `ROUTES` list consumed by the dispatcher in `ui/console.py`.
- `ui/data.py` — pure-Python markdown frontmatter parsers (`parse_agents`, `parse_skills`, `parse_tasks`, `parse_history`, `parse_departments`, `paused_task_numbers`). `parse_departments` synthesizes a `company` department from `company/CLAUDE.md[.jinja]`, literal-substituting `{{ COMPANY_NAME }}` (no full Jinja engine in the data layer).
- `ui/validate.py` — `safe_slug` / `safe_int` / `safe_date` / `safe_choice` + `BadRequest` exception. Path-traversal defense at the validator (slug regex rules out `..`, `/`, NUL, capitals; length capped at 64). Dispatcher maps `BadRequest` to 400.
- `ui/render.py` — Jinja2 environment + markdown filter for rendering body panels.
- `ui/smoke.sh` — scripted integration smoke test (boots server on a free port, curls 12 routes + 3 validation-rejection URLs, asserts statuses + no leftover stub markers).
- `ui/tests/test_data.py`, `ui/tests/test_validate.py`, `ui/tests/test_title_heuristic.sh` — unittest + bash test coverage. 30 unittest cases all pass; the title-heuristic test PRE-validates the v0.3.0 `release-from-changelog` fix before the live release uses it.
- `markdown` library — new optional Python dep used for body rendering. Pure-Python, ~150KB installed. Required-but-missing produces an install hint from `serve-console` step 4; no auto-install.
- RISKS.md Risk 16 — localhost-binding rationale + restricted-folder caveat for the console.

### Changed

- `release-from-changelog` SKILL.md step 5 — title-derivation heuristic now skips the 8 reserved Keep-a-Changelog section names (`Added`, `Changed`, `Removed`, `Deprecated`, `Fixed`, `Security`, `Notes`, `Migration`) when picking the first `### ` subheading. Falls back to bare `$VERSION` when only reserved names exist. Fixes the v0.2.0 `v0.2.0 — Added` bug surfaced as a `proposed_delta`.
- `task-register` SKILL.md step 9 — replace the bogus `gh issue create --json url,number --jq '.url'` snippet (the flag is not supported by `gh issue create`) with the working pattern `URL=$(gh issue create ...); ISSUE_NUM=$(basename "$URL")`. Bug surfaced when running `task-register` for issue #6.
- `chief-of-staff` agent — `owns_processes:` grows from 9 to 10 (adds `serve-console`); body's "Owned processes" section gains one bullet.
- `copier.yml _exclude` adds `ui/tests/` and `ui/smoke.sh` — framework-dogfooded test fixtures + smoke script that assert on the framework's specific agent/skill counts; not applicable to consumer scaffolds. The runnable console (`ui/console.py`, `ui/data.py`, `ui/handlers/`, `ui/templates/`, `ui/static/`, `ui/render.py`, `ui/validate.py`, `ui/README.md`) ships to consumers as CORE.
- `.gitignore` adds `__pycache__/` and `*.pyc`.
- `README.md` adds a "Console (read-only browser)" section after the task-tracking loop; adds `ui/` to the Subscopes list.

### Notes

- Closes [#6](https://github.com/Koroqe/OPOS/issues/6) — "Ship v0.3.0 — local-host read-only console UI".
- No breaking changes for v0.2.x consumers. `copier update` flows cleanly: the new `ui/` directory is a CORE addition; `serve-console` skill is a new file; `chief-of-staff.md` is a CORE file (consumers who hand-edited it will see a `.rej` per Risk 9 — same as any CORE update).
- **One new optional Python dep:** `markdown` (~150KB installed, pure-Python). Install with `pip install markdown` or `pipx inject copier markdown`. Required by the console; not by any other skill.
- `release-from-changelog` self-tested by being used to cut this very release — the title heuristic is PRE-validated by `ui/tests/test_title_heuristic.sh` and known-good against three synthetic fixtures (Added-only, Notes-only, Notes-then-arbitrary) before the live invocation.

## [0.2.0] - 2026-05-28

### Added

- `consult-agent` skill (owner: `chief-of-staff`) — consult another agent by spawning its definition as a subagent via the Task tool; canonicalizes the eng-lead/rnd-lead simulation pattern previously hand-crafted in `design-process` step 4 and the R&D framework survey.
- `release-from-changelog` skill (owner: `chief-of-staff`) — cut a GitHub release from a CHANGELOG.md version entry; extracts notes via the canonical awk pattern from MAINTAINER.md and handles the inverted-exit-code `gh release view` check correctly.
- `task-pause` + `task-resume` skills (owner: `chief-of-staff`) — multi-task support. `task-pause` moves the active task from `.claude/.current-task` to a new `.claude/.paused-tasks` list (gitignored); `task-resume <issue>` brings it back. Closes the manual-override pattern that fired 4× across prior releases.
- `shared/templates/TASK.md.tmpl` — first-class task abstraction (research recommendation #1 from the R&D framework survey, CrewAI pattern). Frontmatter: issue_number, title, owner, depts, state, created, completed, success_criteria, deadline, related_skills. Body: Goal, Acceptance criteria, Progress log, Final outcome.
- `tasks/` folder convention — `task-register` creates `tasks/<issue-number>.md` on each invocation; `task-complete` moves it to `tasks/closed/<issue-number>.md`. The framework dogfoods its own task tracking against `Koroqe/OPOS#5` and beyond; consumer scaffolds get an empty `tasks/.gitkeep` (per-task files are excluded from the Copier template via `tasks/[0-9]*.md` + `tasks/closed/**` patterns).
- Optional `state_schema:` frontmatter in `shared/templates/PROCESS.md.tmpl` + optional `## State transitions` body section (research recommendation #2, LangGraph pattern). Documentation-only in v0.2.0; no runtime enforcement.
- `company/knowledge-base/claude-code-mapping.md` — explains OPOS-as-convention-layer ↔ Claude-Code-as-runtime-layer stack (research recommendation #3). 7-row file mapping table; "what OPOS does NOT replace" + "what Claude Code does NOT provide" sections to nail the positioning.

### Changed

- `design-process` SKILL.md step 4 — invokes `consult-agent --agent <dept-lead> --question "..."` instead of hand-crafting a Task call. Reduces boilerplate; concentrates the simulation pattern in one skill.
- `design-process/PROCESS.md` — retrofitted with `state_schema:` (6 named states: `discovering → consulting → drafting → presenting → iterating → committing`) and a `## State transitions` body section explaining the loop/termination conventions.
- `task-register` SKILL.md — refuse-message in step 4 now recommends `task-pause` as the canonical alternative to `task-complete` (or manual `rm`). New step 11 creates `tasks/<issue-number>.md` from TASK.md.tmpl; total step count 12 → 13.
- `task-complete` SKILL.md — new step 13 archives `tasks/<n>.md` to `tasks/closed/` via `mkdir -p` + `mv` (with backwards-compat skip for pre-v0.2.0 task files); subsequent steps renumbered.
- `chief-of-staff` agent — `owns_processes:` grows from 5 to 9 (adds 4 new skills); body's "Owned processes" section adds 4 new bullets.
- `copier.yml` `_exclude` adds `.claude/.paused-tasks`, `tasks/[0-9]*.md`, `tasks/closed/**` (prevents framework dogfooding from leaking to consumer scaffolds).
- `.gitignore` adds `.claude/.paused-tasks`.
- `README.md` adds "Key reference docs" section linking the two `company/knowledge-base/` research artifacts; adds `tasks/` to the Subscopes list.

### Notes

- Closes [#5](https://github.com/Koroqe/OPOS/issues/5) — "Ship v0.2.0 — new skills + research-derived improvements."
- No breaking changes for v0.1.x consumers. `copier update` flows cleanly: the new skills are CORE additions (auto-synced); the new `tasks/.gitkeep` is added; `.claude/task-tracking.config.json`'s `_label_palette` from v0.1.1 persists unchanged.
- All 5 v0.1.0 deferred items (consult-agent, release-from-changelog, task-pause, since_sha-fallback-exercise, privacy-warning-path) are addressed — the latter two by being NOT-actionable-without-real-world-usage and graduating from "deferred" to "validated in v0.3.0 if real-world runs surface them."
- All 3 research recommendations from the AI-OS framework survey (CrewAI, LangGraph, Claude Code positioning) are landed.
- `release-from-changelog` self-tested by being used to cut this very release.

## [0.1.1] - 2026-05-28

### Changed

- `design-process` SKILL.md polish: step 7 explicitly enumerates trigger-mechanism options (manual / hook-driven / hybrid); step 11 documents the history-write timing (after user approval); new `## Multi-skill design sessions` subsection acknowledging that one invocation can produce multiple sibling skills (the task-tracking session as worked example); "New agent role required" failure mode mentions the parallel "new dept charter" case.
- `task-register` SKILL.md polish: `--json url,number --jq '.url'` for explicit URL capture (stable across `gh` versions); new `quiet_label_creation` input (optional bool, default false) consolidates per-label warnings into a single summary line; "When to use" section notes that inputs may be gathered conversationally over multiple AskUserQuestion turns. PROCESS.md adds `label_warnings_consolidated_if_quiet` to success_criteria.
- `task-update` SKILL.md: step 9 (body-status-line patch) now includes a concrete shell pipeline using Python regex via `os.environ` for parametrization. The Python helper exits non-zero on regex no-match, short-circuiting the pipeline. `sed`/`perl` listed as alternatives.
- `task-complete` SKILL.md: step 9 (final-comment render) wraps the missing-Refs warning block in a `<details>` when there are 5 or more commits; step 11 documents that the `status:done` color comes from `.claude/task-tracking.config.json`'s `_label_palette`.
- `.claude/task-tracking.config.json`: new optional `_label_palette` key documenting label colors (`task`, `status:done`, and a 6-entry `dept_cycle` array). Additive — STARTER file, won't break v0.1.0 consumers on update.

### Fixed

- `MAINTAINER.md` CHANGELOG-extraction awk snippet: previous pattern `awk '/^## \[X.Y.Z\]/,/^## \[/' | sed '$d'` produced empty output when X.Y.Z was the only entry in the file. New pattern uses an explicit `p` flag with three stop conditions, also excluding the bottom-of-file `[X.Y.Z]:` link-reference lines.

### Notes

- Closes [#4](https://github.com/Koroqe/OPOS/issues/4) — "Harden v0.1.0 — close known gaps (v0.1.1 patch release)".
- 13 `proposed_delta` items from v0.1.0 history addressed; 5 deferred to v0.2.0 (`consult-agent`, `release-from-changelog`, `task-pause`, plus two validation-runs that need real-world test data).
- Self-bootstrap idempotency was confirmed during v0.1.0's release — still holds for v0.1.1 (verified by Slice 6 of this work).
- No breaking changes. v0.1.0 consumers can `copier update` cleanly.

## [0.1.0] - 2026-05-25

### Added

- Core framework skeleton: root `CLAUDE.md`, `RISKS.md`, `README.md`, 7 templates in `shared/templates/`.
- 4 company-level agents: `ceo`, `coo`, `chief-of-staff`, `ops-manager`.
- 6 framework skills: `design-process`, `task-register`, `task-update`, `task-complete`, `check-for-updates`, `sync-from-core`.
- 2 starter departments: `engineering` (with `deploy` skill), `rnd`.
- **Copier-based distribution**: `copier.yml` with `_templates_suffix: ".jinja"` (the default — only `.jinja`-suffixed files are processed), `_exclude` (runtime state), `_skip_if_exists` (starter content), and a single `COMPANY_NAME` question. The 5 files needing variable substitution (`CLAUDE.md`, `README.md`, `RISKS.md`, `company/CLAUDE.md`, `departments/*/CLAUDE.md`) are stored as `*.jinja` source files; Copier strips the suffix on render.
- **Agent-driven auto-update**: `check-for-updates` skill invoked as step 1 of `task-register`/`task-update`/`task-complete`; cached 6h; silent unless an update exists.
- **Opt-in GitHub Actions auto-update workflow**: `.github/workflows/sync-opos.yml`, `workflow_dispatch` only by default; uncomment `schedule:` block to enable weekly background PRs.
- `CHANGELOG.md` (this file) and semantic-versioning policy.
- `MAINTAINER.md` framework-developer guide.

### Notes

- Initial public release.
- `0.x.y` releases may contain breaking changes per semver. Each breaking-change release will include a `### Migration` subsection in its CHANGELOG entry.
- Future breaking changes after v1.0 will bump the major version.

[0.14.3]: https://github.com/Koroqe/OPOS/releases/tag/v0.14.3
[0.14.2]: https://github.com/Koroqe/OPOS/releases/tag/v0.14.2
[0.14.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.14.1
[0.14.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.14.0
[0.13.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.13.1
[0.13.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.13.0
[0.12.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.12.0
[0.11.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.11.0
[0.10.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.10.0
[0.9.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.9.1
[0.9.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.9.0
[0.8.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.8.1
[0.8.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.8.0
[0.7.2]: https://github.com/Koroqe/OPOS/releases/tag/v0.7.2
[0.7.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.7.1
[0.7.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.7.0
[0.6.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.6.1
[0.6.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.6.0
[0.5.3]: https://github.com/Koroqe/OPOS/releases/tag/v0.5.3
[0.5.2]: https://github.com/Koroqe/OPOS/releases/tag/v0.5.2
[0.5.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.5.1
[0.5.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.5.0
[0.4.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.4.0
[0.3.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.3.1
[0.3.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.3.0
[0.2.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.2.0
[0.1.1]: https://github.com/Koroqe/OPOS/releases/tag/v0.1.1
[0.1.0]: https://github.com/Koroqe/OPOS/releases/tag/v0.1.0
