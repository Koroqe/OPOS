/** node --test .claude/skills/lease/lib/freshness.test.mjs
 *
 * Offline, real git. The gate must fail CLOSED when git cannot answer: an empty answer from a
 * git that never ran used to read as "not behind, nothing dirty, nothing staged". Each test
 * builds a throwaway repo with the real git first, then breaks git for the code under test by
 * pointing PATH at a directory with no git (portable) or at a git that exits non-zero with a
 * message (POSIX only: Windows cannot spawn an extensionless shim without a shell).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { freshness, stagedFiles, GitUnavailable } from './freshness.mjs';

const ENV = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const g = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: ENV });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout.trim();
};
const tmp = (p) => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), p)));
const OPTS = { autoFetch: false };

/** A repo with one commit, one modified tracked file and one staged file. */
function repo({ commit = true } = {}) {
  const dir = tmp('opos-fresh-');
  g(dir, 'init', '-q');
  fs.writeFileSync(path.join(dir, 'a.txt'), 'a\n');
  fs.writeFileSync(path.join(dir, 'b.txt'), 'b\n');
  if (commit) {
    g(dir, 'add', 'a.txt', 'b.txt');
    g(dir, 'commit', '-q', '-m', 'init');
    fs.appendFileSync(path.join(dir, 'a.txt'), 'modified\n');
    fs.appendFileSync(path.join(dir, 'b.txt'), 'staged\n');
  }
  g(dir, 'add', 'b.txt');
  return dir;
}

/** Run fn with PATH replaced; always restored. */
function withPath(p, fn) {
  const saved = process.env.PATH;
  process.env.PATH = p;
  try { return fn(); } finally { process.env.PATH = saved; }
}

test('healthy git: a modified file is dirty, a staged file is staged', () => {
  const dir = repo();
  try {
    const f = freshness(dir, OPTS);
    assert.match(f.head, /^[0-9a-f]{10}$/);
    assert.equal(f.dirty_total, 2);
    assert.deepEqual(stagedFiles(dir), ['b.txt']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('git not on PATH: freshness and stagedFiles throw GitUnavailable instead of reporting a clean clone', () => {
  const dir = repo();
  const empty = tmp('opos-nogit-');
  try {
    withPath(empty, () => {
      assert.throws(() => freshness(dir, OPTS), (e) => e instanceof GitUnavailable && /rev-parse --git-dir/.test(e.message));
      assert.throws(() => stagedFiles(dir), GitUnavailable);
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(empty, { recursive: true, force: true });
  }
});

test('git that fails when spawned (POSIX): the error carries git\'s stderr', { skip: process.platform === 'win32' ? 'cannot shim an extensionless PATH command without a shell on Windows' : false }, () => {
  const dir = repo();
  const shim = tmp('opos-badgit-');
  fs.writeFileSync(path.join(shim, 'git'), '#!/bin/sh\necho "simulated: git cannot start in this process" >&2\nexit 1\n');
  fs.chmodSync(path.join(shim, 'git'), 0o755);
  try {
    withPath(shim, () => {
      assert.throws(() => freshness(dir, OPTS), (e) => e instanceof GitUnavailable && /simulated: git cannot start/.test(e.message));
      assert.throws(() => stagedFiles(dir), (e) => e instanceof GitUnavailable && /simulated: git cannot start/.test(e.message));
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(shim, { recursive: true, force: true });
  }
});

test('not a repository: throws rather than passing', () => {
  const dir = tmp('opos-norepo-');
  try {
    assert.throws(() => freshness(dir, OPTS), GitUnavailable);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('unborn HEAD (no commits yet) still answers: empty head, staged file listed', () => {
  const dir = repo({ commit: false });
  try {
    const f = freshness(dir, OPTS);
    assert.equal(f.head, '');
    assert.equal(f.behind, 0);
    assert.deepEqual(stagedFiles(dir), ['b.txt']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('detached HEAD still answers with a real sha', () => {
  const dir = repo();
  try {
    g(dir, 'stash', '-q');
    g(dir, 'checkout', '-q', '--detach');
    const f = freshness(dir, OPTS);
    assert.match(f.head, /^[0-9a-f]{10}$/);
    assert.equal(f.branch, 'HEAD');
    assert.equal(f.dirty_total, 0);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
