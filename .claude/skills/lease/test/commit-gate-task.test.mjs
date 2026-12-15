/**
 * commit-gate-task.test.mjs — `lease.mjs commit-gate` with a task lease, end to end and OFFLINE.
 *
 *   node --test .claude/skills/lease/test/commit-gate-task.test.mjs
 *
 * Unlike the other files in test/, this one never talks to GitHub: a stub `gh` placed first on
 * PATH serves the lease records from a fixture, and every case runs in a throwaway git repo.
 * What it checks:
 *   - a session holding only its task lease (issue:<repo>#<N>, no --scope, as task-register
 *     takes it) can commit paths nobody else holds;
 *   - a second session still cannot commit paths inside another holder's live lease (exit 2),
 *     whether that lease is in the registry or on a labelled task issue;
 *   - unreadable records refuse (exit 6) instead of reading as "free";
 *   - the scope-only behaviour is unchanged when no task lease is held (exit 4 / exit 7);
 *   - the heartbeat still refuses when it loses the task lease (exit 5).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyHash } from '../lib/keys.mjs';
import { renderRecord } from '../lib/claims.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LEASE = path.join(HERE, '..', 'lease.mjs');
const REPO = 'acme/tasks';
const LEDGER = 1;
const skip = process.platform === 'win32' ? 'the stub gh is a POSIX script' : false;

const iso = (offsetMs) => new Date(Date.now() + offsetMs).toISOString();
const holderOf = (clone) => ({ login: 'tester', host: 'test-host', clone_id: clone, session: clone, runtime: 'scheduler' });

function record(key, scope, clone, { expiresIn = 3600e3 } = {}) {
  return {
    v: 1, key, state: 'held', nonce: 'N' + keyHash(key).slice(0, 8), holder: holderOf(clone),
    clone: {}, scope, intent: 'test',
    t: { acquired: iso(-60e3), heartbeat: iso(-60e3), expires: iso(expiresIn), ttl_s: 2700 },
  };
}
const comment = (id, rec) => ({ id, login: 'tester', created_at: iso(-60e3), updated_at: iso(-60e3), body: renderRecord(rec) });

const STUB_GH = `#!/usr/bin/env node
const fs = require('fs');
const fx = JSON.parse(fs.readFileSync(process.env.FAKE_GH_FIXTURE, 'utf8'));
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(args) + '\\n');
const say = (s) => { process.stdout.write(s + '\\n'); process.exit(0); };
const fail = (s) => { process.stderr.write(s + '\\n'); process.exit(1); };
if (args[0] !== 'api') fail('stub gh: only api is served');
const method = args.includes('--method') ? args[args.indexOf('--method') + 1] : 'GET';
const p = (args.find((a) => /^[/]?(repos[/]|rate_limit)/.test(a)) || '').replace(/^[/]/, '');
if (p === 'rate_limit') fail('stub gh: no clock here');
if (fx.fail) fail('HTTP 502: Bad Gateway');
let m;
if ((m = /^repos[/][^/]+[/][^/]+[/]issues[/]comments[/]([0-9]+)$/.exec(p))) {
  const c = (fx.byId || {})[m[1]];
  if (!c) fail('HTTP 404: Not Found');
  say(JSON.stringify(method === 'PATCH' ? { id: c.id } : c));
}
const page = Number((/[?&]page=([0-9]+)/.exec(p) || [])[1] || 1);
if ((m = /^repos[/][^/]+[/][^/]+[/]issues[/]([0-9]+)[/]comments[?]/.exec(p))) {
  say(page > 1 ? '' : (fx.comments[m[1]] || []).map((c) => JSON.stringify(c)).join('\\n'));
}
if (/^repos[/][^/]+[/][^/]+[/]issues[?]labels=/.test(p)) {
  say(page > 1 ? '' : (fx.labelled || []).map((i) => JSON.stringify({ ...i, body: '', pr: false })).join('\\n'));
}
fail('stub gh: unhandled ' + p);
`;

function sh(cwd, ...args) { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); }

/**
 * One clone: a throwaway git repo with lease config, a warm registry cache, the given cached
 * (held) leases, and a stub gh serving `fixture`.
 */
function clone({ id, held = [], fixture, enforce = 'on' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opos-commit-gate-'));
  const bin = path.join(dir, '.stub-bin');
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'gh'), STUB_GH, { mode: 0o755 });
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(path.join(repo, '.claude', 'skills', 'lease', '.state', 'held'), { recursive: true });
  sh(repo, 'init', '-q');
  sh(repo, 'config', 'user.email', 'test@example.invalid');
  sh(repo, 'config', 'user.name', 'test');
  fs.writeFileSync(path.join(repo, 'README.md'), 'x\n');
  sh(repo, 'add', 'README.md');
  sh(repo, 'commit', '-q', '-m', 'init');
  const write = (rel, v) => fs.writeFileSync(path.join(repo, rel), JSON.stringify(v, null, 2));
  write('.claude/lease.config.json', { ledger: { repo: REPO, issue: LEDGER }, index_label: 'leased', enforce });
  write('.claude/task-tracking.config.json', { repo: REPO });
  write('.claude/skills/lease/.state/ledger.json', { repo: REPO, start: LEDGER, issue: LEDGER, prev: null, at: new Date().toISOString() });
  for (const h of held) {
    const m = /^issue:([^#]+)#([0-9]+)$/.exec(h.key);
    write(`.claude/skills/lease/.state/held/${keyHash(h.key)}.json`, {
      key: h.key, type: h.key.split(':')[0], repo: m ? m[1] : REPO, issue: m ? Number(m[2]) : LEDGER,
      kind: m && m[1] === REPO ? 'issue' : 'ledger', comment_id: h.commentId, expires: iso(3600e3),
      nonce: 'N', scope: h.scope, holder: holderOf(id), cached_at: iso(0),
    });
  }
  const fx = path.join(dir, 'fixture.json');
  const log = path.join(dir, 'gh.log');
  fs.writeFileSync(fx, JSON.stringify(fixture));
  fs.writeFileSync(log, '');
  return {
    repo,
    stage(...files) {
      for (const f of files) {
        fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
        fs.writeFileSync(path.join(repo, f), 'work\n');
      }
      sh(repo, 'add', ...files);
    },
    gate(...extra) {
      const r = spawnSync(process.execPath, [LEASE, 'commit-gate', ...extra], {
        cwd: repo, encoding: 'utf8',
        env: {
          ...process.env, PATH: bin + path.delimiter + process.env.PATH,
          OPOS_CLONE_ID: id, OPOS_SESSION_ID: id, OPOS_LOGIN: 'tester', OPOS_HOST: 'test-host', OPOS_RUNTIME: 'scheduler',
          OPOS_LEASE_ENFORCE: enforce, FAKE_GH_FIXTURE: fx, FAKE_GH_LOG: log,
        },
      });
      return { code: r.status, out: r.stdout ?? '', err: r.stderr ?? '' };
    },
    ghCalls: () => fs.readFileSync(log, 'utf8').split('\n').filter(Boolean),
    wouldBlock: () => { try { return fs.readFileSync(path.join(repo, '.claude/skills/lease/.state/would-block.jsonl'), 'utf8'); } catch { return ''; } },
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

// Session A works on task #7 and holds only its task lease. Session B holds path:docs/**.
// Task #9's session holds its task lease with an explicit scope api/** (recorded on issue #9).
const TASK_A = `issue:${REPO}#7`;
const recA = record(TASK_A, [], 'c-a');
const recB = record('path:docs/**', ['docs/**'], 'c-b');
const recExpired = record('path:src/**', ['src/**'], 'c-gone', { expiresIn: -60e3 });
const rec9 = record(`issue:${REPO}#9`, ['api/**'], 'c-nine');
const FIXTURE = {
  comments: { [LEDGER]: [comment(201, recB), comment(202, recExpired)], 7: [comment(101, recA)], 9: [comment(109, rec9)] },
  labelled: [{ number: 7, title: 'task 7' }, { number: 9, title: 'task 9' }],
  byId: { 101: comment(101, recA) },
};
const heldA = [{ key: TASK_A, scope: [], commentId: 101 }];

test('task lease only: paths nobody else holds pass (an expired lease on them does not count)', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: FIXTURE });
  try {
    a.stage('src/a.mjs', 'tasks/7.md');
    const r = a.gate('--no-renew');
    assert.equal(r.code, 0, r.err);
    assert.match(r.out, /2 under task lease issue:acme[/]tasks#7/);
  } finally { a.cleanup(); }
});

test('task lease only: a path inside another session\'s live path lease is refused with exit 2 naming the holder', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: FIXTURE });
  try {
    a.stage('src/a.mjs', 'docs/guide.md');
    const r = a.gate('--no-renew');
    assert.equal(r.code, 2, r.err);
    assert.match(r.err, /docs[/]guide[.]md {2}<- path:docs[/][*][*] held by tester @ test-host [(]clone c-b/);
    assert.doesNotMatch(r.err, /src[/]a[.]mjs/);
  } finally { a.cleanup(); }
});

test('task lease only: another task\'s scoped lease on a labelled issue is read and refuses its paths', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: FIXTURE });
  try {
    a.stage('api/z.mjs');
    const r = a.gate('--no-renew');
    assert.equal(r.code, 2, r.err);
    assert.match(r.err, /api[/]z[.]mjs {2}<- issue:acme[/]tasks#9/);
    assert.ok(a.ghCalls().some((c) => c.includes('repos/acme/tasks/issues/9/comments')), 'issue #9 claims were read');
  } finally { a.cleanup(); }
});

test('the session holding path:docs/** still commits docs/ on its own scope, and is refused outside it (exit 7, unchanged)', { skip }, () => {
  const b = clone({ id: 'c-b', held: [{ key: 'path:docs/**', scope: ['docs/**'], commentId: 201 }], fixture: FIXTURE });
  try {
    b.stage('docs/guide.md');
    const ok = b.gate('--no-renew');
    assert.equal(ok.code, 0, ok.err);
    assert.equal(b.ghCalls().filter((c) => c.includes('/comments?')).length, 0, 'a fully covered commit reads no lease records');
    b.stage('src/a.mjs');
    const out = b.gate('--no-renew');
    assert.equal(out.code, 7, out.err);
    assert.match(out.err, /SCOPE VIOLATION: 1 staged path[(]s[)] outside your lease scope \[docs[/][*][*]\]/);
  } finally { b.cleanup(); }
});

test('no lease at all: exit 4, unchanged', { skip }, () => {
  const c = clone({ id: 'c-x', fixture: FIXTURE });
  try {
    c.stage('src/a.mjs');
    const r = c.gate('--no-renew');
    assert.equal(r.code, 4, r.err);
    assert.match(r.err, /NO LEASE with a scope/);
  } finally { c.cleanup(); }
});

test('lease records unreadable: exit 6, never read as free', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: { ...FIXTURE, fail: true } });
  try {
    a.stage('src/a.mjs');
    const r = a.gate('--no-renew');
    assert.equal(r.code, 6, r.err);
    assert.match(r.err, /CANNOT VERIFY/);
  } finally { a.cleanup(); }
});

test('enforce=warn: the conflict exits 0 but is logged as a would-block', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: FIXTURE, enforce: 'warn' });
  try {
    a.stage('docs/guide.md');
    const r = a.gate('--no-renew');
    assert.equal(r.code, 0, r.err);
    assert.match(r.err, /would have exited 2/);
    assert.match(a.wouldBlock(), /"code":2/);
  } finally { a.cleanup(); }
});

test('with the heartbeat: task lease renewed -> 0; task lease gone (revoked) -> 5', { skip }, () => {
  const a = clone({ id: 'c-a', held: heldA, fixture: FIXTURE });
  try {
    a.stage('src/a.mjs');
    const r = a.gate();
    assert.equal(r.code, 0, r.err);
    assert.ok(a.ghCalls().some((c) => c.includes('PATCH')), 'the heartbeat renewed the task lease');
  } finally { a.cleanup(); }
  const gone = clone({ id: 'c-a', held: heldA, fixture: { ...FIXTURE, byId: {} } });
  try {
    gone.stage('src/a.mjs');
    const r = gone.gate();
    assert.equal(r.code, 5, r.err);
    assert.match(r.err, /LEASE LOST DURING GATE: issue:acme[/]tasks#7/);
  } finally { gone.cleanup(); }
});
