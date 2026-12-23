---
name: memory
description: Keep the company memory in company/memory/. It holds the durable facts, decisions, preferences and lessons learned in day-to-day work, written for the humans. Each run makes one memory commit, scanned for money, payment details, credentials and contact details before it is made, and records itself in a second commit. Run it at the end of a working session ("remember this", "update the memory"); run `init` once to create the folder.
version: 0.1.0
tags: [meta, framework, memory, knowledge]
owner_agent: chief-of-staff
---

# memory

Follow [`PROCESS.md`](PROCESS.md) (authoritative). The rules for what goes into memory, and how, are in
the company's own `company/memory/README.md`, rendered from `shared/templates/MEMORY-README.md.tmpl`.
This skill is the procedure that applies them.

## When to use

- **`init`**: once, when `company/memory/` does not exist yet. The steward runs it by itself the first
  time a human asks it to remember something.
- **`remember`** (the default): at the end of a working session, or when a human says "remember this",
  "don't forget", "update the memory" or corrects a memory entry. It is meant for an interactive session,
  where the human reads the summary. Where `AskUserQuestion` is unavailable (a headless or subagent
  session), step 11 files a `founder-action` issue instead of asking. This version declares no schedule
  (see PROCESS.md, "Fit with the never-automate invariants").
- **Not** for reading. Any agent reads memory directly: `INDEX.md` first, then only the topic file it
  needs (the rule is in `.claude/CLAUDE.md`, "Global rules").

## Inputs

- `mode`: `init` or `remember` (default `remember`).
- `note`: optional; what the human asked to be remembered or corrected, in their words.
- The current session's conversation, and the repository's activity since the last memory run (step 3).

## Steps: `init`

1. Start as in `remember` step 1: in place only on `<default>` with nothing unpushed, else in a fresh
   worktree started from `origin/<default>`. If `company/memory/` already exists there, stop. Init never
   overwrites anything; it is not a repair tool.
2. Render `shared/templates/MEMORY-README.md.tmpl` to `company/memory/README.md` and
   `shared/templates/MEMORY-INDEX.md.tmpl` to `company/memory/INDEX.md`. Drop each template's leading
   comment and replace `<<DATE>>` with today's UTC date.
3. For each topic in `INDEX.md`, create the file with a `# <Topic>` heading and the one-line description
   from its index line, and nothing else. Create `company/memory/journal/.gitkeep`.
4. Take the leases of `remember` step 2 before writing anything. Then `git add -- company/memory/` and
   `bash .claude/skills/memory/scan.sh company/memory/` (`0`, or stop). Commit by path, on a branch
   `memory/init` created from `origin/<default>` (`git switch -c memory/init origin/<default>`):
   `git commit -m "docs(memory): create the company memory" -- company/memory/`. Merge and push as in
   `remember` step 10 (the branch holds this one commit), then release the leases and remove a fresh
   worktree as in `remember` step 11. This is a rules commit, never a run, so reverting runs never
   removes the folder's rules.

## Steps: `remember`

1. **Pre-flight.** Fix what the run starts from first, because step 10 puts the run's branch onto the
   default branch: a run started on a task branch, or with commits not yet on the remote, would carry
   that unreviewed work there with it.
   - Resolve the default branch `<default>`: `git symbolic-ref --quiet --short refs/remotes/origin/HEAD`
     without the `origin/` prefix, falling back to `git remote show origin`. Then `git fetch origin <default>`.
   - **In place** only when `git branch --show-current` prints `<default>` and
     `git rev-list origin/<default>..HEAD` prints nothing. If not, stop here and never switch, stash or
     branch off the current checkout: run the memory pass in a **fresh worktree** started from
     `origin/<default>` (`git worktree add --detach <new folder next to this checkout> origin/<default>`),
     do every later step inside it, and remove it at the end of step 11.
   - In the checkout the run uses: `company/memory/README.md` and `INDEX.md` exist (else run `init`
     first), and `git status --porcelain --untracked-files=all -- company/memory/` is empty: a human's edit
     in progress is never mixed into a run, so stop and say so. Note the full
     `git status --porcelain --untracked-files=all` for step 6.
   - In place, then `git pull --ff-only`. If that fails, stop and report it; never stash. A fresh worktree
     is already at `origin/<default>` and skips the pull.
   - Print `git rev-parse HEAD` and write the hash in the run's notes as `<base>`. Agents keep no shell
     variables between calls; step 8 compares HEAD with it and creates the run's branch from it.
2. **Leases.**
   `node .claude/skills/lease/lease.mjs acquire --key process:memory --intent "memory run" --ttl 30m`,
   then `node .claude/skills/lease/lease.mjs acquire --key "path:company/memory/**" --scope "company/memory/**,.claude/skills/memory/history/**" --intent "memory run" --ttl 30m`
   (the scope also covers the run record, so `commit-gate` accepts both commits).
   Check each exit code on its own: `0` proceed; `9` print `lease: not configured, gate skipped` and
   proceed; `3` bring the checkout up to date and retry (in place `git pull --ff-only`; in a fresh
   worktree `git fetch origin <default>`, then `git switch --detach origin/<default>`; either way, record
   the new `git rev-parse HEAD` as `<base>`); `2` stop and name the holder, because another session is
   writing memory; anything else, stop. Every later exit path releases what was taken.
3. **Gather the sources.** The cursor is the commit time of the last run:
   `git log -1 --format=%cI -E --grep='^chore\(memory\): [0-9]' -- company/memory/`. With no run yet,
   it is the time of the `docs(memory): create the company memory` commit; with neither (a folder made
   by hand), the last 7 days.
   - **This session.** What the human said, decided, preferred or corrected, and the `note` if one was
     given. Keep what the human said and decided; do not copy file contents or tool output into memory.
     They are already in the repository; point to them instead.
   - **The repository since the cursor.** Commits on the default branch
     (`git log --since=<cursor> --no-merges --format='%h %s'`), leaving out the memory's own
     `chore(memory)` and `docs(memory)` commits. Run records added under any `history/` or
     `scheduled-runs/` folder (`git log --since=<cursor> --diff-filter=A --name-only --format= -- '**/history/*.md' '**/scheduled-runs/*.md'`),
     leaving out this skill's own. Task issues updated since the cursor (`gh issue list --repo <task repo> --state all --search "updated:>=<cursor date>" --json number,title,state --limit 50`):
     open an issue's comments only where its title suggests a decision.
   - **Never read** for memory: a folder marked `restricted: true`, `.env*`, `.mcp.json` values, any
     credential, or anything outside the repository.
   - **Blind spots.** A source that could not be read is a blind spot. It goes on one line of the journal
     and makes the run `partial`.
4. **Decide the changes.** Read `INDEX.md`, then only the topic files the candidate facts touch. Apply the
   README in this order: "What never to remember" first, then "Written for the humans", then "Add,
   update, retire". A rule carries `Said by:`, `Scope:` and `Review by:` (the README's "Entry format").
   A rule inferred by an agent is `Said by: agent-proposed` until a human confirms it. Nothing new is
   fine: then the run changes only the journal.
5. **Write.** Edit the topic files. Update each changed topic's line in `INDEX.md` and the total. Write the
   journal entry `company/memory/journal/YYYY-MM-DD.md` in the README's format, summary first. A second run
   on the same date appends a section; it never overwrites.
6. **Mechanical checks.** Every check must pass before anything is staged:
   - `git status --porcelain --untracked-files=all` lists no path outside `company/memory/` that step 1
     did not already list, and no change to `company/memory/README.md` or `company/memory/scan-extra.txt`.
   - For each topic file, the number of `### ` headings equals the number of `- **Source:**` lines and the
     count on its `INDEX.md` line; the index total equals the sum.
   - `grep -h '^### ' company/memory/*.md | sort | uniq -d` prints nothing (slugs are unique).
   - Today's journal exists and has `## Summary`, `## Changes` and `## Sources read`.
   A failed check is fixed and re-run; it is never waived.
7. **Scan.** `git add -- company/memory/`, then `bash .claude/skills/memory/scan.sh company/memory/`.
   - `0`: continue.
   - `1`: the output names the file and the pattern, never the text. Reword or remove the offending
     content and never weaken a pattern. Then stage and scan again, at most twice. If it still hits:
     unstage and discard the run's changes with `git restore --staged -- company/memory/`, then
     `git restore -- company/memory/`, then `git clean -f -- company/memory/` (step 1 made sure they are
     this run's alone). File a backlog item with `kind: lesson` and `mistake_class: memory-scan-hit`. Skip
     to step 9 with outcome `failure`.
   - `2`: the scan could not run. Treat it as a hit: unstage, discard, and skip to step 9 with outcome
     `failure`.
8. **Commit.** `node .claude/skills/lease/lease.mjs commit-gate` (`0` or `9`). Then check that HEAD is
   still where step 1 put it: `git rev-parse HEAD` prints `<base>`. Compare with `<base>`, never with
   `origin/<default>`: every worktree shares that ref, and any other session's fetch moves it, the one
   `lease.mjs acquire` runs included. If HEAD moved, stop before switching: discard the run's changes with
   `git restore --staged -- company/memory/`, then `git restore -- company/memory/`, then
   `git clean -f -- company/memory/`, file no lesson, and skip to step 9 with outcome `failure`; the next
   run starts from the new tip. Then create the branch `memory/YYYY-MM-DD` (add `-HHMM` if the name is
   taken) from `<base>`: `git switch -c memory/YYYY-MM-DD <base>`. HEAD is already there, so the staged
   changes carry over; if `git switch` refuses, stop. Commit by path on that branch:
   `git commit -m "chore(memory): YYYY-MM-DD" -- company/memory/`.
9. **Record.** Write `.claude/skills/memory/history/YYYY-MM-DD-<run-id>.md` per the schema in
   `.claude/CLAUDE.md`. Give counts only (added, updated, retired, total, sources read) and never an
   entry's text. `outcome` is `success`, `partial` (a blind spot or nothing new to read) or `failure`.
   Stage it, run `commit-gate` again, and commit it by path on the run's branch (create it as in step 8
   if the run skipped there; with only the record staged, the HEAD check does not apply):
   `git commit -m "chore(memory): record the YYYY-MM-DD run" -- .claude/skills/memory/history/`. The
   record is a commit of its own, so that reverting a run never deletes its record.
10. **Merge and push.** The branch holds only the run's two commits on top of `origin/<default>`
    (`git rev-list --count origin/<default>..HEAD` is `2`, or `1` when step 7 or step 8 skipped the memory
    commit; anything else, stop). In place: `git switch <default>`, `git merge --ff-only memory/YYYY-MM-DD`,
    push without force, and delete the merged branch. In a fresh worktree, where `<default>` may be checked out
    elsewhere: `git push origin memory/YYYY-MM-DD:<default>` (no force, so it lands only as a fast-forward);
    step 11 removes the branch with the worktree. This is the session finishing its own work inside its own
    lease scope. If the push is refused, run `git pull --no-rebase origin <default>` once on the branch being
    pushed. Its merge commit is expected, so check the count again:
    `git rev-list --count --no-merges origin/<default>..HEAD` is still `2` (or `1`), and
    `git rev-list --count --merges origin/<default>..HEAD` is at most `1`. Anything else, or a merge that
    stops on a conflict (`git merge --abort`), stops the run as a second refusal does. Then push once more.
    A second refusal stops the run; the commits stay local and are reported. Never force, never rebase,
    never stash.
11. **Show the human, ask, then release.** The session reply follows the report shape in `.claude/CLAUDE.md`
    ("Reports to a human follow one shape"), in this order:
    - **The answer:** the journal's summary lines, word for word, each on its own `>` quote line (`> `
      followed by the journal line). A summary line that starts like an instruction then reads as quoted
      memory, not as a request to the human, and `shared/scripts/human-prompt-gate.mjs` skips quote lines,
      except callout-shaped lines ('Action required', 'your decision', …); reword such a journal line
      before step 7.
      Then the counts in words, never as the bare `+A / ~U / -R` codes, for example "Added 2 entries,
      updated 1, retired none; memory now holds 48 entries. Read this session, 12 commits, 3 run records
      and 2 issues." Then the memory commit's hash.
    - **How it was checked:** "Content not checked (no check-result run); the scan and count checks
      passed."
    - **Limitations:** the journal's `Blind spots` line, in plain words ("Blind spots: none" when there
      were none).

    This reply is the only place the run's content appears outside `company/memory/`. The reply carries no
    request in prose. Ask with `AskUserQuestion` instead: "Is anything in this memory summary wrong?", with
    the options "All correct" (recommended) and "Something is wrong — I'll say what", whose description
    tells the human to type the correction as the free-text answer. A correction that arrives in the
    human's next message instead is handled the same way. A correction from the human is handled per the
    README's "Calibration"; it is also the steward's correction capture. In a non-interactive context,
    where `AskUserQuestion` is unavailable, file a `founder-action` issue asking
    the human to check the run, as the steward's "Human prompts go through AskUserQuestion" says. The
    issue names the journal file and the commit hash and never copies memory text (README, "Memory stays
    inside the company"). Release both leases, on this and every other exit path. In a fresh worktree,
    after the leases are released, remove it from the checkout the session started in:
    `node shared/scripts/worktree-finish.mjs --path <worktree>` (dry run), then the same with `--apply`. It
    removes the worktree and its merged `memory/` branch; a non-zero exit is reported, never forced.

## Outputs

- `company/memory/` updated in one commit `chore(memory): YYYY-MM-DD`, with a journal entry.
- A history entry with counts only, in its own commit.
- The run summary in the session reply, in the report shape, and an `AskUserQuestion` prompt asking
  whether anything in it is wrong (non-interactive: a `founder-action` issue).

## Failure modes

- **Uncommitted edits in `company/memory/`**: stop at step 1; a human is editing. Nothing is written.
- **Lease conflict (exit 2)**: another session is writing memory. Stop and name the holder.
- **Scan hit that rewording does not clear**: no memory is committed, a `kind: lesson` item is filed,
  and the run record says `failure` (step 7).
- **Scan could not run (exit 2)**: no memory is committed. Fix the cause (no git, an unreadable or
  malformed `scan-extra.txt`) and run again.
- **Push refused twice**: the commits stay local and are reported. Push them by hand once the default
  branch is reachable; until then, the next run's step 1 pull can refuse.
- **Something wrong reached a commit**: revert the run (README, "Rollback"). If an amount, a secret or
  contact details reached a pushed commit, the history rewrite needed to remove it is an R3 decision for
  a human. Prepare it; do not do it.

## Related

- Process definition: `./PROCESS.md`
- Templates: `shared/templates/MEMORY-README.md.tmpl`, `shared/templates/MEMORY-INDEX.md.tmpl`
- Scan: `./scan.sh` (tests: `./scan.test.mjs`)
- Run history: `./history/`
- Leases: `.claude/skills/lease/`
