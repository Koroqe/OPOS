/** node --test .claude/skills/lease/lib/gate.test.mjs — offline, pure. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { postRenewVerdict, preGateVerdict, isTaskLease, claimCover, GATE_EXIT } from './gate.mjs';

const lease = (key, scope) => ({ key, scope });
const A = lease('path:docs/**', ['docs/**']);
const B = lease('path:notes/**', ['notes/**']);
const staged = ['docs/a.md', 'docs/b.md'];

test('renew OK and still held -> OK', () => {
  assert.deepEqual(postRenewVerdict({ staged, before: [A], after: [A], outcomes: { [A.key]: 0 } }), { ok: true, scope: ['docs/**'] });
});

test('stale yield of the covering lease -> STALE with the lost key', () => {
  const v = postRenewVerdict({ staged, before: [A], after: [], outcomes: { [A.key]: GATE_EXIT.STALE } });
  assert.equal(v.ok, false);
  assert.equal(v.code, GATE_EXIT.STALE);
  assert.deepEqual(v.lostKeys, ['path:docs/**']);
  assert.deepEqual(v.uncovered, staged);
});

test('revocation of the covering lease -> REVOKED', () => {
  const v = postRenewVerdict({ staged, before: [A], after: [], outcomes: { [A.key]: GATE_EXIT.REVOKED } });
  assert.equal(v.code, GATE_EXIT.REVOKED);
  assert.deepEqual(v.lostKeys, ['path:docs/**']);
});

test('yield of an unrelated lease while staged paths stay covered -> OK', () => {
  assert.deepEqual(postRenewVerdict({ staged, before: [A, B], after: [A], outcomes: { [B.key]: GATE_EXIT.STALE } }), { ok: true, scope: ['docs/**'] });
});

test('other renew error code but the lease is gone -> NO_LEASE', () => {
  const v = postRenewVerdict({ staged, before: [A], after: [], outcomes: { [A.key]: 6 } });
  assert.equal(v.code, GATE_EXIT.NO_LEASE);
});

test('renew threw (no outcomes) and the lease is gone -> NO_LEASE', () => {
  const v = postRenewVerdict({ staged, before: [A], after: [] });
  assert.equal(v.code, GATE_EXIT.NO_LEASE);
});

test('only the uncovered paths are reported when scope partly survives', () => {
  const v = postRenewVerdict({ staged: ['docs/a.md', 'notes/n.md'], before: [A, B], after: [A], outcomes: { [B.key]: GATE_EXIT.STALE } });
  assert.equal(v.ok, false);
  assert.deepEqual(v.uncovered, ['notes/n.md']);
  assert.deepEqual(v.lostKeys, ['path:notes/**']);
});

test('a lease absent from before is never counted, even if cached after the heartbeat', () => {
  const v = postRenewVerdict({ staged, before: [B], after: [A, B], outcomes: {} });
  assert.equal(v.ok, false);
  assert.deepEqual(v.uncovered, staged);
  assert.deepEqual(v.lostKeys, []);
});

test('code comes from the lost covering lease, not from an unrelated renew error', () => {
  const v = postRenewVerdict({ staged, before: [A, B], after: [B], outcomes: { [A.key]: GATE_EXIT.STALE, [B.key]: 6 } });
  assert.equal(v.code, GATE_EXIT.STALE);
  const w = postRenewVerdict({ staged, before: [A, B], after: [A], outcomes: { [A.key]: GATE_EXIT.STALE, [B.key]: GATE_EXIT.REVOKED } });
  assert.deepEqual(w, { ok: true, scope: ['docs/**'] });
});

test('several covering leases lost: revoked beats yielded beats the rest', () => {
  const A2 = lease('path:docs/a/**', ['docs/**']);
  const mix = (a, b) => postRenewVerdict({ staged, before: [A, A2], after: [], outcomes: { [A.key]: a, [A2.key]: b } }).code;
  assert.equal(mix(GATE_EXIT.STALE, GATE_EXIT.REVOKED), GATE_EXIT.REVOKED);
  assert.equal(mix(6, GATE_EXIT.STALE), GATE_EXIT.STALE);
  assert.equal(mix(6, 6), GATE_EXIT.NO_LEASE);
});

test('lostKeys omits lost leases that covered none of the uncovered paths', () => {
  const v = postRenewVerdict({ staged: ['docs/a.md'], before: [A, B], after: [], outcomes: { [A.key]: GATE_EXIT.STALE, [B.key]: GATE_EXIT.REVOKED } });
  assert.deepEqual(v.lostKeys, [A.key]);
  assert.equal(v.code, GATE_EXIT.STALE);
});

test('a kept key whose scope widened after the heartbeat does not cover the extra path', () => {
  const wide = lease(A.key, ['docs/**', 'notes/**']);
  const v = postRenewVerdict({ staged: ['docs/a.md', 'notes/n.md'], before: [A], after: [wide], outcomes: { [A.key]: 0 } });
  assert.equal(v.ok, false);
  assert.deepEqual(v.uncovered, ['notes/n.md']);
});

test('success returns the pre-heartbeat scope of kept leases only', () => {
  const wide = lease(A.key, ['docs/**', 'notes/**']);
  const v = postRenewVerdict({ staged: ['docs/a.md'], before: [A, B], after: [wide], outcomes: { [B.key]: GATE_EXIT.STALE } });
  assert.deepEqual(v, { ok: true, scope: ['docs/**'] });
});

// ---- preGateVerdict: the task-lease cover (an issue: lease on the task repo, taken with no --scope)

const REPO = 'acme/tasks';
const TASK = lease(`issue:${REPO}#7`, []);
const OTHER_TASK = lease(`issue:${REPO}#8`, []);
const live = (key, scope, login = 'other') => ({ key, scope, state: 'held', holder: { login, clone_id: 'c-other' }, t: { expires: '2099-01-01T00:00:00Z' } });
const noRead = () => { throw new Error('foreign claims must not be read when scoped leases cover every staged path'); };

test('isTaskLease: an issue lease on the task repo only', () => {
  assert.equal(isTaskLease(TASK, REPO), true);
  assert.equal(isTaskLease(lease('issue:elsewhere/repo#7', []), REPO), false);
  assert.equal(isTaskLease(A, REPO), false);
  assert.equal(isTaskLease(lease('process:auto-sync', []), REPO), false);
  assert.equal(isTaskLease(TASK, null), false);
});

test('claimCover: the scope, else the glob of a path: key, else nothing', () => {
  assert.deepEqual(claimCover(live('path:docs/**', ['docs/**'])), ['docs/**']);
  assert.deepEqual(claimCover({ key: 'path:docs/**' }), ['docs/**']);
  assert.deepEqual(claimCover({ key: `issue:${REPO}#8`, scope: [] }), []);
  assert.deepEqual(claimCover({ key: 'process:x', scope: ['ops/**'] }), ['ops/**']);
});

test('scoped leases cover everything -> OK, foreign claims never read (unchanged path)', () => {
  const v = preGateVerdict({ staged, held: [A, TASK], taskRepo: REPO, foreign: noRead });
  assert.deepEqual(v, { ok: true, held: [A, TASK], viaTask: [], taskKeys: [] });
});

test('no lease at all -> NO_LEASE (unchanged)', () => {
  const v = preGateVerdict({ staged, held: [], taskRepo: REPO, foreign: noRead });
  assert.equal(v.code, GATE_EXIT.NO_LEASE);
});

test('a scoped lease, no task lease, a path outside it -> SCOPE (unchanged)', () => {
  const v = preGateVerdict({ staged: ['docs/a.md', 'src/x.mjs'], held: [A], taskRepo: REPO, foreign: noRead });
  assert.equal(v.code, GATE_EXIT.SCOPE);
  assert.deepEqual(v.uncovered, ['src/x.mjs']);
});

test('an issue lease on another repo is not a task lease -> NO_LEASE', () => {
  const v = preGateVerdict({ staged, held: [lease('issue:elsewhere/repo#7', [])], taskRepo: REPO, foreign: noRead });
  assert.equal(v.code, GATE_EXIT.NO_LEASE);
});

test('task lease only, nobody else holds the paths -> OK via the task lease', () => {
  const v = preGateVerdict({ staged, held: [TASK], taskRepo: REPO, foreign: () => [live('path:notes/**', ['notes/**'])] });
  assert.equal(v.ok, true);
  assert.deepEqual(v.viaTask, staged);
  assert.deepEqual(v.taskKeys, [TASK.key]);
  assert.deepEqual(v.held, [lease(TASK.key, staged)]);
});

test('task lease, but another holder\'s live path lease covers a staged path -> CONFLICT naming it', () => {
  const holder = live('path:docs/**', ['docs/**']);
  const v = preGateVerdict({ staged: ['docs/a.md', 'src/x.mjs'], held: [TASK], taskRepo: REPO, foreign: () => [holder] });
  assert.equal(v.ok, false);
  assert.equal(v.code, GATE_EXIT.CONFLICT);
  assert.deepEqual(v.blocked, [{ path: 'docs/a.md', rec: holder }]);
});

test('another holder\'s task lease WITH a scope reserves that scope too', () => {
  const v = preGateVerdict({ staged: ['src/x.mjs'], held: [TASK], taskRepo: REPO, foreign: () => [live(OTHER_TASK.key, ['src/**'])] });
  assert.equal(v.code, GATE_EXIT.CONFLICT);
});

test('another holder\'s scope-less task lease reserves no paths', () => {
  const v = preGateVerdict({ staged: ['src/x.mjs'], held: [TASK], taskRepo: REPO, foreign: () => [live(OTHER_TASK.key, [])] });
  assert.equal(v.ok, true);
});

test('a whole-tree lease (path:**) held elsewhere blocks every task-covered path', () => {
  const v = preGateVerdict({ staged: ['src/x.mjs'], held: [TASK], taskRepo: REPO, foreign: () => [live('path:**', ['**'])] });
  assert.equal(v.code, GATE_EXIT.CONFLICT);
});

test('foreign claims unreadable -> NO_AUTH, never read as free', () => {
  const v = preGateVerdict({ staged, held: [TASK], taskRepo: REPO, foreign: () => null });
  assert.equal(v.code, GATE_EXIT.NO_AUTH);
});

test('own scope covers part, the task lease the rest; only the rest is checked against others', () => {
  const holder = live('path:docs/**', ['docs/**']);
  // docs/a.md is inside this clone's OWN scoped lease A, so another record on docs/** is not consulted for it
  const v = preGateVerdict({ staged: ['docs/a.md', 'src/x.mjs'], held: [A, TASK], taskRepo: REPO, foreign: () => [holder] });
  assert.equal(v.ok, true);
  assert.deepEqual(v.viaTask, ['src/x.mjs']);
  assert.deepEqual(v.held, [A, lease(TASK.key, ['src/x.mjs'])]);
});

test('heartbeat loses the task lease -> postRenewVerdict refuses the paths it authorized', () => {
  const pre = preGateVerdict({ staged, held: [TASK], taskRepo: REPO, foreign: () => [] });
  const v = postRenewVerdict({ staged, before: pre.held, after: [], outcomes: { [TASK.key]: GATE_EXIT.REVOKED } });
  assert.equal(v.ok, false);
  assert.equal(v.code, GATE_EXIT.REVOKED);
  assert.deepEqual(v.lostKeys, [TASK.key]);
});

test('heartbeat keeps the task lease -> postRenewVerdict OK', () => {
  const pre = preGateVerdict({ staged, held: [TASK], taskRepo: REPO, foreign: () => [] });
  const v = postRenewVerdict({ staged, before: pre.held, after: [TASK], outcomes: { [TASK.key]: 0 } });
  assert.equal(v.ok, true);
});
