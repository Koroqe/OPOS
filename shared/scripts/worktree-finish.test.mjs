/** node --test shared/scripts/worktree-finish.test.mjs
 *
 * End-to-end: each test builds a throwaway origin + clone + linked worktrees with real git and
 * spawns the script. Works on git 2.15 (no `worktree remove`, no `branch --show-current`).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as WF from './worktree-finish.mjs';
const { isAllowedIgnored, parseWorktrees, gitAtLeast, CODES } = WF;
const R3 = (name, fn, opts = {}) => test(`round3 ${name}`, opts, () => { const f = fixture(); try { fn(f); } finally { f.cleanup(); } });

const SCRIPT = path.resolve(import.meta.dirname, 'worktree-finish.mjs');
const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

const g = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout.trim();
};
const commit = (cwd, file, text = 'x') => { fs.writeFileSync(path.join(cwd, file), text); g(cwd, 'add', file); g(cwd, 'commit', '-q', '-m', file); };

/** origin (bare, default branch main) + main checkout `repo`. */
function fixture() {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wtf-')));
  const origin = path.join(root, 'origin.git');
  const seed = path.join(root, 'seed');
  const repo = path.join(root, 'repo');
  fs.mkdirSync(origin); g(origin, 'init', '-q', '--bare');
  fs.mkdirSync(seed); g(seed, 'init', '-q'); g(seed, 'checkout', '-q', '-b', 'main');
  commit(seed, 'a.txt'); g(seed, 'remote', 'add', 'origin', origin); g(seed, 'push', '-q', 'origin', 'main');
  g(origin, 'symbolic-ref', 'HEAD', 'refs/heads/main');
  g(root, 'clone', '-q', origin, repo);
  const addWt = (name, { merged = false } = {}) => {
    const dir = path.join(root, name);
    g(repo, 'worktree', 'add', '-b', name, dir, 'origin/main');
    commit(dir, `${name}.txt`);
    if (merged) g(dir, 'push', '-q', 'origin', `${name}:main`);
    return dir;
  };
  const finish = (args, cwd = repo) => spawnSync('node', [SCRIPT, ...args], { cwd, encoding: 'utf8', env: ENV });
  return { root, origin, repo, addWt, finish, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}
const branchExists = (repo, b) => spawnSync('git', ['rev-parse', '--verify', '-q', `refs/heads/${b}`], { cwd: repo }).status === 0;

test('pure helpers', () => {
  assert.ok(isAllowedIgnored('.claude/.clone-id'));
  assert.ok(isAllowedIgnored('.claude/skills/lease/.state/'));
  assert.ok(isAllowedIgnored('sub/.DS_Store'));
  assert.ok(isAllowedIgnored('web/node_modules/'));
  assert.ok(!isAllowedIgnored('web/node_modules/notes.txt'), 'node_modules only as an ignored directory entry');
  assert.ok(!isAllowedIgnored('src/__pycache__/draft.py'));
  assert.ok(!isAllowedIgnored('src/__pycache__/'));
  assert.ok(!isAllowedIgnored('x/.DS_Store/'), '.DS_Store only as a file');
  for (const f of ['.claude/.sessions/abc.ctx', '.claude/.opos-update-check', '.claude/.opos-update-state.json',
    '.claude/.opos-update.lock', '.claude/.last-update-check', '.claude/.update-probe', 'x/__pycache__/a.pyc']) {
    assert.ok(isAllowedIgnored(f), f);
  }
  assert.ok(!isAllowedIgnored('.claude/scratchpad.md'));
  assert.ok(!isAllowedIgnored('.claude/settings.local.json'));
  assert.ok(!isAllowedIgnored('.env'));
  assert.ok(!isAllowedIgnored('out/report.pdf'));
  assert.ok(gitAtLeast('git version 2.17.0', 2, 17));
  assert.ok(!gitAtLeast('git version 2.15.0', 2, 17));
  assert.ok(gitAtLeast('git version 2.39.1', 2, 17));
  const w = parseWorktrees('worktree /a\nHEAD abc\nbranch refs/heads/main\n\nworktree /b\nHEAD def\nbranch refs/heads/x\nlocked reason\n');
  assert.equal(w.length, 2);
  assert.equal(w[1].branch, 'x');
  assert.equal(w[1].locked, true);
});

test('dry run reports OK and removes nothing; --apply removes worktree and branch', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-a', { merged: true });
    const dry = f.finish(['--path', wt]);
    assert.equal(dry.status, 0, dry.stdout + dry.stderr);
    assert.match(dry.stdout, /^OK /);
    assert.ok(fs.existsSync(wt));
    const ap = f.finish(['--path', wt, '--apply']);
    assert.equal(ap.status, 0, ap.stdout + ap.stderr);
    assert.match(ap.stdout, /REMOVED/);
    assert.ok(!fs.existsSync(wt));
    assert.ok(!branchExists(f.repo, 'feat-a'));
    assert.ok(!g(f.repo, 'worktree', 'list').includes('feat-a'));
  } finally { f.cleanup(); }
});

test('removal works when the main checkout sits on another branch (branch -d would refuse)', () => {
  const f = fixture();
  try {
    g(f.repo, 'checkout', '-q', '-b', 'other');
    commit(f.repo, 'other.txt');
    const wt = f.addWt('feat-b', { merged: true });
    const ap = f.finish(['--path', wt, '--apply']);
    assert.equal(ap.status, 0, ap.stdout + ap.stderr);
    assert.ok(!branchExists(f.repo, 'feat-b'));
    assert.ok(branchExists(f.repo, 'other'), 'unrelated branch untouched');
  } finally { f.cleanup(); }
});

test('refuses the main checkout (10)', () => {
  const f = fixture();
  try {
    const r = f.finish(['--path', f.repo, '--apply']);
    assert.equal(r.status, CODES.MAIN);
    assert.ok(fs.existsSync(f.repo));
  } finally { f.cleanup(); }
});

test('refuses unmerged HEAD (13) and keeps worktree and branch', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-c');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.NOT_MERGED, r.stdout);
    assert.ok(fs.existsSync(wt));
    assert.ok(branchExists(f.repo, 'feat-c'));
  } finally { f.cleanup(); }
});

test('refuses uncommitted (11) and untracked changes', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-d', { merged: true });
    fs.writeFileSync(path.join(wt, 'new.txt'), 'untracked');
    assert.equal(f.finish(['--path', wt, '--apply']).status, CODES.DIRTY);
    fs.unlinkSync(path.join(wt, 'new.txt'));
    fs.appendFileSync(path.join(wt, 'feat-d.txt'), 'more');
    assert.equal(f.finish(['--path', wt, '--apply']).status, CODES.DIRTY);
    assert.ok(fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('refuses unknown ignored files (12), lists them; allows OPOS local state', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-e', { merged: true });
    fs.writeFileSync(path.join(wt, '.gitignore'), '.env\n.claude/.clone-id\n.DS_Store\nnode_modules/\n');
    g(wt, 'add', '.gitignore'); g(wt, 'commit', '-q', '-m', 'ignore'); g(wt, 'push', '-q', 'origin', 'feat-e:main');
    fs.mkdirSync(path.join(wt, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(wt, '.claude', '.clone-id'), 'id');
    fs.writeFileSync(path.join(wt, '.DS_Store'), '');
    fs.mkdirSync(path.join(wt, 'node_modules'));
    fs.writeFileSync(path.join(wt, 'node_modules', 'x.js'), '');
    assert.equal(f.finish(['--path', wt]).status, 0, 'allowed ignored state does not block');
    fs.writeFileSync(path.join(wt, '.env'), 'SECRET=1');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.IGNORED);
    assert.match(r.stdout, /\.env/);
    assert.ok(fs.existsSync(path.join(wt, '.env')));
  } finally { f.cleanup(); }
});

test('refuses when leases are held (14)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-f', { merged: true });
    fs.writeFileSync(path.join(wt, '.gitignore'), '.claude/skills/lease/.state/\n');
    g(wt, 'add', '.gitignore'); g(wt, 'commit', '-q', '-m', 'ignore'); g(wt, 'push', '-q', 'origin', 'feat-f:main');
    const held = path.join(wt, '.claude', 'skills', 'lease', '.state', 'held');
    fs.mkdirSync(held, { recursive: true });
    fs.writeFileSync(path.join(held, 'abc.json'), '{}');
    assert.equal(f.finish(['--path', wt, '--apply']).status, CODES.LEASES);
    fs.unlinkSync(path.join(held, 'abc.json'));
    assert.equal(f.finish(['--path', wt]).status, 0);
  } finally { f.cleanup(); }
});

test('refuses a locked worktree (15)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-g', { merged: true });
    g(f.repo, 'worktree', 'lock', wt);
    assert.equal(f.finish(['--path', wt, '--apply']).status, CODES.LOCKED);
    assert.ok(fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('--apply from inside the worktree refuses (16); dry run is OK and prints the command', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-h', { merged: true });
    const dry = f.finish([], wt);
    assert.equal(dry.status, 0, dry.stdout + dry.stderr);
    assert.match(dry.stdout, /run from outside it/);
    const ap = f.finish(['--apply'], wt);
    assert.equal(ap.status, CODES.CWD, ap.stdout);
    assert.match(ap.stdout, /cd .* && node/);
    assert.ok(fs.existsSync(wt));
    const sub = path.join(wt, 'deep'); fs.mkdirSync(sub);
    assert.equal(f.finish(['--apply'], sub).status, CODES.CWD);
  } finally { f.cleanup(); }
});

test('--path pointing outside the repo (19) and outside git (3)', () => {
  const f = fixture();
  try {
    assert.equal(f.finish(['--path', os.tmpdir()]).status, CODES.NOT_WORKTREE);
    assert.equal(f.finish([], os.tmpdir()).status, CODES.NOT_REPO);
    assert.equal(f.finish(['--bogus']).status, CODES.USAGE);
    assert.equal(f.finish(['--all-merged', '--path', f.repo]).status, CODES.USAGE);
  } finally { f.cleanup(); }
});

test('--all-merged: dry run lists, --apply removes only the eligible, skips the rest, never touches remote branches', () => {
  const f = fixture();
  try {
    const a = f.addWt('m-one', { merged: true });
    const b = f.addWt('m-two', { merged: true });
    const c = f.addWt('unmerged');
    const d = f.addWt('dirty', { merged: true });
    fs.writeFileSync(path.join(d, 'junk.txt'), 'x');
    g(a, 'push', '-q', 'origin', 'm-one'); // a remote branch of the same name
    const dry = f.finish(['--all-merged']);
    assert.equal(dry.status, 0, dry.stdout);
    assert.equal((dry.stdout.match(/^OK /gm) || []).length, 2);
    assert.equal((dry.stdout.match(/^SKIP /gm) || []).length, 2);
    assert.ok(fs.existsSync(a) && fs.existsSync(b));
    const ap = f.finish(['--all-merged', '--apply']);
    assert.equal(ap.status, 0, ap.stdout);
    assert.ok(!fs.existsSync(a) && !fs.existsSync(b));
    assert.ok(fs.existsSync(c) && fs.existsSync(d));
    assert.ok(!branchExists(f.repo, 'm-one') && branchExists(f.repo, 'unmerged') && branchExists(f.repo, 'dirty'));
    assert.match(g(f.origin, 'branch', '--list', 'm-one'), /m-one/, 'remote branch kept');
  } finally { f.cleanup(); }
});

test('default branch is detected, not hardcoded', () => {
  const f = fixture();
  try {
    g(f.origin, 'branch', '-m', 'main', 'trunk');
    g(f.origin, 'symbolic-ref', 'HEAD', 'refs/heads/trunk');
    g(f.repo, 'fetch', '-q', 'origin');
    g(f.repo, 'remote', 'set-head', 'origin', '-a');
    const wt = path.join(f.root, 'feat-t');
    g(f.repo, 'worktree', 'add', '-b', 'feat-t', wt, 'origin/trunk');
    commit(wt, 't.txt'); g(wt, 'push', '-q', 'origin', 'feat-t:trunk');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!fs.existsSync(wt));
  } finally { f.cleanup(); }
});

// ---- regression tests for the PR #68 review (each reproduces a data loss of the first version) ----

/** a merged worktree whose committed .gitignore ignores `rules`. */
function ignoringWt(f, name, rules) {
  const wt = f.addWt(name, { merged: true });
  fs.writeFileSync(path.join(wt, '.gitignore'), rules.join('\n') + '\n');
  g(wt, 'add', '.gitignore'); g(wt, 'commit', '-q', '-m', 'ignore'); g(wt, 'push', '-q', 'origin', `${name}:main`);
  return wt;
}

test('BLOCKER 1: status.showUntrackedFiles=no cannot hide an untracked file (11)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-u', { merged: true });
    g(f.repo, 'config', 'status.showUntrackedFiles', 'no');
    fs.writeFileSync(path.join(wt, 'precious.txt'), 'only copy');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.DIRTY, r.stdout);
    assert.ok(fs.existsSync(path.join(wt, 'precious.txt')));
  } finally { f.cleanup(); }
});

test('BLOCKER 2A: an ignored nested repo with a local-only commit is not deleted (12)', () => {
  const f = fixture();
  try {
    const wt = ignoringWt(f, 'feat-v', ['vendor/']);
    const lib = path.join(wt, 'vendor', 'lib');
    fs.mkdirSync(lib, { recursive: true }); g(lib, 'init', '-q'); commit(lib, 'secret.txt', 'local only');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.IGNORED, r.stdout);
    assert.ok(fs.existsSync(path.join(lib, 'secret.txt')));
    assert.ok(fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('BLOCKER 2B: another worktree inside an ignored dir of the target blocks removal (22)', () => {
  const f = fixture();
  try {
    const wt = ignoringWt(f, 'feat-w', ['.claude/worktrees/']);
    const inner = path.join(wt, '.claude', 'worktrees', 'inner');
    fs.mkdirSync(path.dirname(inner), { recursive: true });
    g(f.repo, 'worktree', 'add', '-b', 'inner', inner, 'origin/main');
    fs.writeFileSync(path.join(inner, 'wip.txt'), 'uncommitted work');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.NESTED_WORKTREE, r.stdout);
    assert.ok(fs.existsSync(path.join(inner, 'wip.txt')));
    assert.ok(fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('BLOCKER 2: an unlisted ignored directory is refused and listed, not assumed empty (12)', () => {
  const f = fixture();
  try {
    const wt = ignoringWt(f, 'feat-x', ['out/']);
    fs.mkdirSync(path.join(wt, 'out')); fs.writeFileSync(path.join(wt, 'out', 'report.pdf'), 'x');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.IGNORED, r.stdout);
    assert.match(r.stdout, /out\/report\.pdf/);
  } finally { f.cleanup(); }
});

test('WARNING 3: update-ref fallback only for "not fully merged"; a branch checked out elsewhere is kept (17)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-y', { merged: true });
    const twin = path.join(f.root, 'twin');
    g(f.repo, 'worktree', 'add', '-f', twin, 'feat-y'); // same branch checked out in a second worktree
    g(f.repo, 'checkout', '-q', '-b', 'other');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.REMOVE_FAILED, r.stdout);
    assert.match(r.stdout, /branch feat-y kept/);
    assert.ok(branchExists(f.repo, 'feat-y'), 'branch still checked out in the twin must survive');
  } finally { f.cleanup(); }
});

test('WARNING 3: a lock is found on disk even when the worktree directory is missing (15)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-z', { merged: true });
    g(f.repo, 'worktree', 'lock', wt);
    fs.rmSync(wt, { recursive: true, force: true });
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.LOCKED, r.stdout);
    assert.ok(branchExists(f.repo, 'feat-z'));
    assert.match(g(f.repo, 'worktree', 'list'), /feat-z/, 'registration kept');
  } finally { f.cleanup(); }
});

test('WARNING 3 + round3 N2: a worktree whose directory is gone is only unregistered with --unregister-missing; reported as such, never as removed', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-m', { merged: true });
    fs.rmSync(wt, { recursive: true, force: true });
    const r = f.finish(['--path', wt, '--apply', '--unregister-missing']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /UNREGISTERED .*unregistered \(directory missing\)/);
    assert.doesNotMatch(r.stdout, /REMOVED|worktree removed/);
    assert.ok(!g(f.repo, 'worktree', 'list').includes('feat-m'));
  } finally { f.cleanup(); }
});

test('WARNING 4: a directory that is a worktree of ANOTHER repo is never deleted (20)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-o', { merged: true });
    const repo2 = path.join(f.root, 'repo2');
    g(f.root, 'clone', '-q', f.origin, repo2);
    const other = path.join(f.root, 'other-wt');
    g(repo2, 'worktree', 'add', '-b', 'theirs', other, 'origin/main');
    fs.rmSync(wt, { recursive: true, force: true });
    fs.renameSync(other, wt); // same path, different repo
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.FOREIGN, r.stdout);
    assert.ok(fs.existsSync(path.join(wt, 'a.txt')));
  } finally { f.cleanup(); }
});

test('WARNING 5: ignoredFiles fails closed when git cannot enumerate', () => {
  const r = WF.ignoredFiles(os.tmpdir());
  assert.ok(r.error, 'a non-zero git exit must be an error, never an empty list');
});

test('WARNING 6: real OPOS session state does not block; scratchpad and settings.local.json do (12)', () => {
  const f = fixture();
  try {
    const wt = ignoringWt(f, 'feat-s', ['.claude/.sessions/', '.claude/.opos-update-check', '.claude/.opos-update-state.json',
      '.claude/.opos-update.lock', '.claude/.last-update-check', '.claude/.update-probe', '.claude/scratchpad.md', '.claude/settings.local.json']);
    const c = path.join(wt, '.claude');
    fs.mkdirSync(path.join(c, '.sessions'), { recursive: true });
    for (const n of ['.sessions/s1.ctx', '.opos-update-check', '.opos-update-state.json', '.opos-update.lock', '.last-update-check', '.update-probe']) {
      fs.writeFileSync(path.join(c, n), 'x');
    }
    assert.equal(f.finish(['--path', wt]).status, 0, 'framework state is safe to lose');
    fs.writeFileSync(path.join(c, 'scratchpad.md'), 'notes');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.IGNORED);
    assert.match(r.stdout, /scratchpad\.md/);
    fs.unlinkSync(path.join(c, 'scratchpad.md'));
    fs.writeFileSync(path.join(c, 'settings.local.json'), '{}');
    assert.equal(f.finish(['--path', wt, '--apply']).status, CODES.IGNORED);
  } finally { f.cleanup(); }
});

test('INFO 9: a local branch named origin/main cannot fake the merge proof (13)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-q'); // not merged
    g(f.repo, 'branch', 'origin/main', 'feat-q');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.NOT_MERGED, r.stdout);
    assert.ok(fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('INFO 10: a relative gitdir in the worktree is resolved against the worktree, not the cwd (lock found, 15)', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-r', { merged: true });
    g(f.repo, 'worktree', 'lock', wt);
    const admin = fs.readFileSync(path.join(wt, '.git'), 'utf8').replace(/^gitdir:\s*/, '').trim();
    fs.writeFileSync(path.join(wt, '.git'), `gitdir: ${path.relative(wt, admin)}\n`);
    const sub = path.join(f.repo, 'sub'); fs.mkdirSync(sub);
    const r = f.finish(['--path', wt, '--apply'], sub);
    assert.equal(r.status, CODES.LOCKED, r.stdout);
    assert.ok(fs.existsSync(wt));
    // and removal accepts a relative gitdir once unlocked
    g(f.repo, 'worktree', 'unlock', wt);
    const ok = f.finish(['--path', wt, '--apply'], sub);
    assert.equal(ok.status, 0, ok.stdout);
    assert.ok(!fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('INFO 11 / WARNING 4: a non-empty .current-task refuses (21) in --all-merged AND --path mode; empty or absent is removable', () => {
  const f = fixture();
  try {
    const live = ignoringWt(f, 'live', ['.claude/.current-task']);
    fs.mkdirSync(path.join(live, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(live, '.claude', '.current-task'), '123\n');
    const r = f.finish(['--all-merged', '--apply']);
    assert.equal(r.status, 0, r.stdout);
    assert.match(r.stdout, /SKIP .*live.*current-task/);
    assert.ok(fs.existsSync(live));
    // emptied (what task-complete step 14 leaves behind) -> removable
    fs.writeFileSync(path.join(live, '.claude', '.current-task'), '');
    assert.equal(f.finish(['--all-merged', '--apply']).status, 0);
    assert.ok(!fs.existsSync(live));
    // WARNING 4: the own-worktree --path mode refuses too: another live task remains in that worktree
    const own = ignoringWt(f, 'own', ['.claude/.current-task', '# own']);
    fs.mkdirSync(path.join(own, '.claude'), { recursive: true });
    fs.writeFileSync(path.join(own, '.claude', '.current-task'), '456\n');
    const ro = f.finish(['--path', own, '--apply']);
    assert.equal(ro.status, CODES.ACTIVE_TASK, ro.stdout);
    assert.ok(fs.existsSync(own));
    fs.writeFileSync(path.join(own, '.claude', '.current-task'), '');
    assert.equal(f.finish(['--path', own]).status, 0);
  } finally { f.cleanup(); }
});

test('INFO 8: one target that throws is reported as SKIP and --all-merged carries on', () => {
  const f = fixture();
  try {
    const bad = ignoringWt(f, 'a-bad', ['.claude/.current-task']);
    fs.mkdirSync(path.join(bad, '.claude', '.current-task'), { recursive: true }); // reading it as a file throws EISDIR
    const good = f.addWt('z-good', { merged: true });
    const r = f.finish(['--all-merged', '--apply']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /SKIP .*a-bad.*unexpected error/);
    assert.ok(fs.existsSync(bad));
    assert.ok(!fs.existsSync(good), 'the run continued past the bad target');
  } finally { f.cleanup(); }
});

test('INFO 12: fetch failure is exit 18 and removes nothing; --no-fetch skips the fetch', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-n', { merged: true });
    g(f.repo, 'remote', 'set-url', 'origin', path.join(f.root, 'does-not-exist.git'));
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.NO_BASE, r.stdout);
    assert.ok(fs.existsSync(wt));
    assert.equal(f.finish(['--path', wt, '--no-fetch']).status, 0);
  } finally { f.cleanup(); }
});

test('INFO 12: a detached-HEAD worktree is removed without touching any branch', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-d2', { merged: true });
    g(wt, 'checkout', '-q', '--detach');
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!fs.existsSync(wt));
    assert.ok(branchExists(f.repo, 'feat-d2'), 'no branch is associated with a detached worktree, so none is deleted');
  } finally { f.cleanup(); }
});

// ---- PR #68 round 2 -------------------------------------------------------------------------------

test('round2 BLOCKER 1: an edit hidden by skip-worktree or assume-unchanged is refused (11); a sparse absence is not', () => {
  const f = fixture();
  try {
    const wt = f.addWt('feat-h', { merged: true });
    commit(wt, 'sw.txt', 'orig'); commit(wt, 'au.txt', 'orig'); commit(wt, 'sparse.txt', 'orig'); commit(wt, 'gone.txt', 'orig');
    g(wt, 'push', '-q', 'origin', 'feat-h:main');
    g(wt, 'update-index', '--skip-worktree', 'sw.txt', 'sparse.txt');
    g(wt, 'update-index', '--assume-unchanged', 'au.txt', 'gone.txt');
    assert.equal(g(wt, 'status', '--porcelain'), '', 'status really is blind to the flagged files');
    // a sparse-checkout style absence (skip-worktree, not on disk) is not an edit
    fs.unlinkSync(path.join(wt, 'sparse.txt'));
    assert.equal(f.finish(['--path', wt]).status, 0, 'skip-worktree + absent + untouched is removable');
    fs.writeFileSync(path.join(wt, 'sw.txt'), 'EDITED');
    let r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.DIRTY, r.stdout); assert.match(r.stdout, /sw\.txt/);
    assert.equal(fs.readFileSync(path.join(wt, 'sw.txt'), 'utf8'), 'EDITED');
    fs.writeFileSync(path.join(wt, 'sw.txt'), 'orig');
    fs.writeFileSync(path.join(wt, 'au.txt'), 'EDITED');
    r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.DIRTY, r.stdout); assert.match(r.stdout, /au\.txt/);
    fs.writeFileSync(path.join(wt, 'au.txt'), 'orig');
    fs.unlinkSync(path.join(wt, 'gone.txt')); // a hidden DELETION of an assume-unchanged file
    r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.DIRTY, r.stdout); assert.match(r.stdout, /gone\.txt/);
    assert.ok(fs.existsSync(wt));
    fs.writeFileSync(path.join(wt, 'gone.txt'), 'orig');
    assert.equal(f.finish(['--path', wt, '--apply']).status, 0, 'restored content is removable again');
    assert.ok(!fs.existsSync(wt));
  } finally { f.cleanup(); }
});

test('round2 WARNING 2: removal never prunes another worktree whose directory is temporarily missing', () => {
  const f = fixture();
  try {
    const target = f.addWt('feat-t', { merged: true });
    const other = f.addWt('feat-o');            // unmerged work
    g(other, 'checkout', '-q', '--detach');
    commit(other, 'unique.txt', 'only here');   // reachable only from that worktree's detached HEAD
    const uniq = g(other, 'rev-parse', 'HEAD');
    const moved = other + '-moved';
    fs.renameSync(other, moved);                // e.g. an unmounted volume or a rename in progress
    const r = f.finish(['--path', target, '--apply']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(!fs.existsSync(target));
    assert.ok(g(f.repo, 'worktree', 'list', '--porcelain').includes(other), 'the other worktree is still registered');
    fs.renameSync(moved, other);
    assert.equal(g(other, 'rev-parse', 'HEAD'), uniq, 'the other worktree works again once its directory is back');
    assert.equal(g(other, 'show', '-s', '--format=%s', 'HEAD'), 'unique.txt');
  } finally { f.cleanup(); }
});

const w3 = (name, fn) => test(`round2 WARNING 3: ${name}`, () => { const f = fixture(); try { fn(f); } finally { f.cleanup(); } });

w3('ignored/node_modules/notes.txt is refused (node_modules is allowed only as a git-ignored directory entry)', (f) => {
  const wt = ignoringWt(f, 'feat-n1', ['ignored/']);
  fs.mkdirSync(path.join(wt, 'ignored', 'node_modules'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'ignored', 'node_modules', 'notes.txt'), 'my notes');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.IGNORED, r.stdout); assert.match(r.stdout, /ignored\/node_modules\/notes\.txt/);
  assert.ok(fs.existsSync(path.join(wt, 'ignored', 'node_modules', 'notes.txt')));
});

w3('src/__pycache__/draft.py is refused; a *.pyc alone is fine', (f) => {
  const wt = ignoringWt(f, 'feat-n2', ['src/', '__pycache__/']);
  fs.mkdirSync(path.join(wt, 'src', '__pycache__'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'src', '__pycache__', 'a.cpython-311.pyc'), 'x');
  assert.equal(f.finish(['--path', wt]).status, 0, 'a pyc file alone is fine');
  fs.writeFileSync(path.join(wt, 'src', '__pycache__', 'draft.py'), 'print(1)');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.IGNORED, r.stdout); assert.match(r.stdout, /draft\.py/);
  assert.ok(fs.existsSync(path.join(wt, 'src', '__pycache__', 'draft.py')));
});

w3('node_modules/dep/.git holding a local commit is refused', (f) => {
  const wt = ignoringWt(f, 'feat-n3', ['node_modules/']);
  const dep = path.join(wt, 'node_modules', 'dep');
  fs.mkdirSync(dep, { recursive: true }); g(dep, 'init', '-q'); commit(dep, 'wip.txt', 'local only');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.IGNORED, r.stdout); assert.match(r.stdout, /nested git/);
  assert.ok(fs.existsSync(path.join(dep, 'wip.txt')));
});

w3('.claude/.sessions/r/.git is refused', (f) => {
  const wt = ignoringWt(f, 'feat-n4', ['.claude/.sessions']);
  const rr = path.join(wt, '.claude', '.sessions', 'r');
  fs.mkdirSync(rr, { recursive: true }); g(rr, 'init', '-q'); commit(rr, 'wip.txt', 'local only');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.IGNORED, r.stdout); assert.match(r.stdout, /nested git/);
  assert.ok(fs.existsSync(path.join(rr, 'wip.txt')));
});

w3('a plain ignored node_modules directory and .DS_Store still pass', (f) => {
  const wt = ignoringWt(f, 'feat-n5', ['node_modules/', '.DS_Store']);
  fs.mkdirSync(path.join(wt, 'node_modules', 'dep'), { recursive: true });
  fs.writeFileSync(path.join(wt, 'node_modules', 'dep', 'index.js'), 'x');
  fs.writeFileSync(path.join(wt, '.DS_Store'), '');
  assert.equal(f.finish(['--path', wt, '--apply']).status, 0);
  assert.ok(!fs.existsSync(wt));
});

test('round2 INFO 8: an unreadable ignored directory is refused (12), not assumed empty', { skip: process.getuid && process.getuid() === 0 }, () => {
  const f = fixture();
  let locked = null;
  try {
    const wt = ignoringWt(f, 'feat-p', ['out/']);
    locked = path.join(wt, 'out', 'private');
    fs.mkdirSync(locked, { recursive: true }); fs.writeFileSync(path.join(locked, 'x.txt'), 'x');
    fs.chmodSync(locked, 0o000);
    const r = f.finish(['--path', wt, '--apply']);
    assert.equal(r.status, CODES.IGNORED, r.stdout + r.stderr);
    assert.match(r.stdout, /cannot (read|enumerate|prove)|could not enumerate/);
    assert.ok(fs.existsSync(wt));
  } finally { if (locked && fs.existsSync(locked)) fs.chmodSync(locked, 0o755); f.cleanup(); }
});

// ---------------------------------------------------------------------------------------------------------------
// round 3
// ---------------------------------------------------------------------------------------------------------------
const adminDirs = (f) => fs.readdirSync(path.join(f.repo, '.git', 'worktrees')).sort();
const listText = (f) => g(f.repo, 'worktree', 'list', '--porcelain');

/** N1 scenario: a merged `feat-x` worktree whose directory is deleted without prune, then the SAME path claimed by a
 * new detached worktree holding an unpushed commit. Git < 2.20 does this by itself on `worktree add` (the stale
 * registration is reused); the second admin dir is forged here so the test also runs on newer git. */
function duplicateRecords(f) {
  const wt = f.addWt('feat-x', { merged: true });
  fs.rmSync(wt, { recursive: true, force: true });
  const tmp = wt + '-tmp';
  g(f.repo, 'worktree', 'add', '--detach', tmp, 'origin/main');
  const adm = fs.readFileSync(path.join(tmp, '.git'), 'utf8').replace(/^gitdir:\s*/, '').trim();
  fs.renameSync(tmp, wt);
  fs.writeFileSync(path.join(adm, 'gitdir'), path.join(wt, '.git') + '\n');
  commit(wt, 'precious.txt', 'UNPUSHED');
  const precious = g(wt, 'rev-parse', 'HEAD');
  return { wt, precious };
}
const R3dup = (name, fn) => R3(name, (f) => fn(f, duplicateRecords(f)));

R3dup('N1: --all-merged --apply skips both duplicate records and keeps the unpushed commit', (f, { wt, precious }) => {
  assert.equal(parseWorktrees(listText(f)).filter((w) => w.path === wt).length, 2, 'two records for one path');
  const r = f.finish(['--all-merged', '--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SKIP .*2 worktree records point at this directory/);
  assert.doesNotMatch(r.stdout, /REMOVED/);
  assert.ok(fs.existsSync(path.join(wt, 'precious.txt')));
  assert.equal(g(wt, 'rev-parse', 'HEAD'), precious);
  assert.equal(adminDirs(f).length, 2, 'neither admin dir was deleted');
  assert.ok(branchExists(f.repo, 'feat-x'));
});

R3dup('N1: --path refuses with the dedicated code (23); check() refuses whichever record is listed first', (f, { wt, precious }) => {
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.AMBIGUOUS, r.stdout + r.stderr);
  assert.ok(fs.existsSync(path.join(wt, 'precious.txt')), 'directory kept');
  assert.equal(adminDirs(f).length, 2);
  assert.equal(f.finish(['--path', wt]).status, CODES.AMBIGUOUS, 'dry run refuses too');
  // record order must not matter: feed check() both orders of the same two records
  const all = parseWorktrees(listText(f));
  const dups = all.filter((w) => w.path === wt);
  assert.equal(dups.length, 2);
  const common = fs.realpathSync(path.join(f.repo, '.git'));
  for (const order of [all, [all[0], ...all.slice(1).reverse()]]) {
    for (const rec of dups) {
      const v = WF.check(rec, { main: f.repo, base: 'main', applying: true, cwd: f.repo, common, all: order, allMode: false });
      assert.equal(v.code, CODES.AMBIGUOUS, v.message);
    }
  }
  assert.equal(g(wt, 'rev-parse', 'HEAD'), precious);
});

R3dup('N1(b): remove() itself refuses to delete anything when the admin dir is not unique (defence in depth)', (f, { wt, precious }) => {
  const all = parseWorktrees(listText(f));
  const stale = all.find((w) => w.path === wt && w.branch === 'feat-x');
  const common = fs.realpathSync(path.join(f.repo, '.git'));
  const r = WF.remove(stale, { main: f.repo, gitVersion: 'git version 2.15.0', base: 'main', common });
  assert.equal(r.code, CODES.AMBIGUOUS, r.message);
  assert.ok(fs.existsSync(path.join(wt, 'precious.txt')));
  assert.equal(adminDirs(f).length, 2);
  assert.equal(g(wt, 'rev-parse', 'HEAD'), precious);
});

R3('N1(b): remove() refuses when the admin dir HEAD is not the checked HEAD', (f) => {
  const wt = f.addWt('feat-y', { merged: true });
  const rec = parseWorktrees(listText(f)).find((w) => w.path === wt);
  const common = fs.realpathSync(path.join(f.repo, '.git'));
  const r = WF.remove({ ...rec, head: g(f.repo, 'rev-parse', 'origin/main~0').replace(/.$/, (c) => (c === '0' ? '1' : '0')) }, { main: f.repo, gitVersion: 'git version 2.15.0', base: 'main', common });
  assert.equal(r.code, CODES.AMBIGUOUS, r.message);
  assert.match(r.message, /not the checked HEAD/);
  assert.ok(fs.existsSync(wt));
  assert.equal(adminDirs(f).length, 1);
});

R3('N2: --all-merged skips a record whose directory is missing; nothing is unregistered and the branch stays', (f) => {
  const wt = f.addWt('feat-gone', { merged: true });
  fs.renameSync(wt, wt + '-moved');
  const r = f.finish(['--all-merged', '--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SKIP .*feat-gone.*directory is missing/);
  assert.doesNotMatch(r.stdout, /REMOVED|UNREGISTERED/);
  assert.ok(listText(f).includes(wt));
  assert.ok(branchExists(f.repo, 'feat-gone'));
  fs.renameSync(wt + '-moved', wt);
  assert.equal(g(wt, 'rev-parse', '--is-inside-work-tree'), 'true', 'moving the directory back still works');
});

R3('N2: --path on a missing directory refuses (24) unless --unregister-missing; the flag unregisters only that record, branch kept', (f) => {
  const wt = f.addWt('feat-gone2', { merged: true });
  const other = f.addWt('feat-other', { merged: true });
  fs.renameSync(wt, wt + '-moved');
  let r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.MISSING_DIR, r.stdout);
  assert.match(r.stdout, /--unregister-missing/);
  assert.ok(listText(f).includes(wt));
  r = f.finish(['--path', wt]);
  assert.equal(r.status, CODES.MISSING_DIR, 'dry run refuses too');
  r = f.finish(['--path', wt, '--apply', '--unregister-missing']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /unregistered \(directory missing\)/);
  assert.doesNotMatch(r.stdout, /REMOVED|worktree removed/);
  assert.ok(!listText(f).includes(wt));
  assert.ok(listText(f).includes(other), 'the other worktree is untouched');
  assert.ok(branchExists(f.repo, 'feat-gone2'));
  assert.equal(f.finish(['--all-merged', '--unregister-missing']).status, CODES.USAGE);
});

R3('I1: --unregister-missing on a directory that exists is a usage error (2) and removes nothing', (f) => {
  const wt = f.addWt('feat-exists', { merged: true });
  for (const extra of [[], ['--apply']]) {
    const r = f.finish(['--path', wt, '--unregister-missing', ...extra]);
    assert.equal(r.status, CODES.USAGE, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /directory exists; --unregister-missing only applies to a missing directory/);
    assert.ok(fs.existsSync(wt));
    assert.ok(listText(f).includes(wt));
  }
});

R3('N3: a lossy clean filter + assume-unchanged cannot hide an edit (11)', (f) => {
  const wt = f.addWt('feat-filter', { merged: true });
  fs.writeFileSync(path.join(f.repo, '.git', 'info', 'attributes'), 'lossy.txt filter=strip\n');
  g(f.repo, 'config', 'filter.strip.clean', 'grep -v SECRET; true');
  g(f.repo, 'config', 'filter.strip.smudge', 'cat');
  commit(wt, 'lossy.txt', 'one\ntwo\n'); g(wt, 'push', '-q', 'origin', 'feat-filter:main');
  g(wt, 'update-index', '--assume-unchanged', 'lossy.txt');
  fs.appendFileSync(path.join(wt, 'lossy.txt'), 'SECRET only on disk\n');
  assert.equal(g(wt, 'status', '--porcelain'), '', 'status is blind');
  assert.equal(g(wt, 'hash-object', 'lossy.txt'), g(wt, 'rev-parse', ':lossy.txt'), 'and so is the hash comparison (the filter drops the line)');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.DIRTY, r.stdout);
  assert.match(r.stdout, /lossy\.txt/);
  assert.match(fs.readFileSync(path.join(wt, 'lossy.txt'), 'utf8'), /SECRET/);
  // same size, different mode: also seen
  fs.writeFileSync(path.join(wt, 'lossy.txt'), 'one\ntwo\n');
  assert.equal(f.finish(['--path', wt]).status, 0, 'restored content is removable');
  fs.chmodSync(path.join(wt, 'lossy.txt'), 0o755);
  assert.equal(f.finish(['--path', wt]).status, CODES.DIRTY, 'exec-bit change on a hidden file is refused');
});

R3('N4: a git status failure has its own code and message, and still refuses', (f) => {
  const wt = f.addWt('feat-badidx', { merged: true });
  const adm = fs.readFileSync(path.join(wt, '.git'), 'utf8').replace(/^gitdir:\s*/, '').trim();
  fs.writeFileSync(path.join(adm, 'index'), 'garbage, not an index');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.STATUS_FAILED, r.stdout);
  assert.match(r.stdout, /git status failed: /);
  assert.notEqual(r.status, CODES.NOT_REPO);
  assert.ok(fs.existsSync(wt));
});

R3('N5: --all-merged skips a brand-new worktree (reflog shows only its creation); --path and a worktree with work are unaffected', (f) => {
  const fresh = path.join(f.root, 'fresh');
  g(f.repo, 'worktree', 'add', '-b', 'fresh', fresh, 'origin/main'); // HEAD is an ancestor of origin/main: "merged"
  const det = path.join(f.root, 'fresh-det');
  g(f.repo, 'worktree', 'add', '--detach', det, 'origin/main');
  const r = f.finish(['--all-merged', '--apply']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /SKIP .*fresh \[fresh\].*brand new/);
  assert.match(r.stdout, /SKIP .*fresh-det.*brand new/);
  assert.ok(fs.existsSync(fresh) && fs.existsSync(det));
  assert.ok(branchExists(f.repo, 'fresh'));
  // a commit inside the detached one is activity: it is no longer "fresh" (merged by pushing it)
  commit(det, 'work.txt'); g(det, 'push', '-q', 'origin', 'HEAD:main');
  assert.match(f.finish(['--all-merged']).stdout, /OK .*fresh-det/);
  // explicit --path (the session's own worktree at task-complete) is unaffected
  const own = f.finish(['--path', fresh, '--apply']);
  assert.equal(own.status, 0, own.stdout);
  assert.ok(!fs.existsSync(fresh));
});

R3('N3: a skip-worktree symlink replaced by a regular file with the same bytes is refused (11)', (f) => {
  const wt = f.addWt('feat-link', { merged: true });
  fs.symlinkSync('feat-link.txt', path.join(wt, 'ln')); g(wt, 'add', 'ln'); g(wt, 'commit', '-q', '-m', 'ln'); g(wt, 'push', '-q', 'origin', 'feat-link:main');
  g(wt, 'update-index', '--skip-worktree', 'ln');
  assert.equal(f.finish(['--path', wt]).status, 0, 'untouched symlink is removable');
  fs.unlinkSync(path.join(wt, 'ln')); fs.writeFileSync(path.join(wt, 'ln'), 'feat-link.txt');
  const r = f.finish(['--path', wt, '--apply']);
  assert.equal(r.status, CODES.DIRTY, r.stdout);
  assert.ok(fs.existsSync(path.join(wt, 'ln')));
});

R3('git helper: output over the 1 MiB Node default is returned whole, not reported as "exit 1"', (f) => {
  const big = path.join(f.repo, 'big.bin');
  fs.writeFileSync(big, 'x'.repeat(2 * 1024 * 1024));
  const sha = g(f.repo, 'hash-object', '-w', 'big.bin');
  const r = WF.git(['cat-file', 'blob', sha], f.repo);
  assert.equal(r.status, 0, r.err);
  assert.equal(r.raw.length, 2 * 1024 * 1024);
});

R3('git helper: a buffer overflow reports ENOBUFS in err, never a bare exit code', (f) => {
  const r = WF.git(['ls-files', '-s', '--debug', '-z'], f.repo, { maxBuffer: 16 });
  assert.notEqual(r.status, 0, 'an overflow is a failure, so callers stay fail-closed');
  assert.match(r.err, /ENOBUFS/);
});
