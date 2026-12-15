/** node --test .claude/skills/lease/session-init.test.mjs
 *
 * End-to-end spawns of the SessionStart hook in a temp git repo. Offline: with no held leases
 * the hook never reaches lease.mjs, so no gh call is made.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT = path.resolve(import.meta.dirname, 'session-init.mjs');

function makeRepo(leaseConfig) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'opos-lease-init-'));
  spawnSync('git', ['init', '-q'], { cwd: dir });
  fs.mkdirSync(path.join(dir, '.claude'), { recursive: true });
  if (leaseConfig) fs.writeFileSync(path.join(dir, '.claude', 'lease.config.json'), JSON.stringify(leaseConfig));
  return dir;
}

function run(dir) {
  const r = spawnSync(process.execPath, [SCRIPT], {
    cwd: dir, input: JSON.stringify({ session_id: 'test-session' }), encoding: 'utf8',
  });
  fs.rmSync(dir, { recursive: true, force: true });
  return r;
}

test('ledger.issue null: the line says leases are NOT configured and names the opt-in command', () => {
  const r = run(makeRepo({ ledger: { repo: null, issue: null } }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^\[opos-lease\] clone \S+ · leases NOT configured/);
  assert.match(r.stdout, /lease\.mjs init-ledger --create/);
  assert.doesNotMatch(r.stdout, /no leases of mine/);
  assert.doesNotMatch(r.stdout, /no occupancy snapshot/);
});

test('no lease.config.json at all: also reported as NOT configured, still exit 0', () => {
  const r = run(makeRepo(null));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /leases NOT configured/);
});

test('registry issue set: the occupancy line is unchanged', () => {
  const r = run(makeRepo({ ledger: { repo: 'owner/repo', issue: 1 } }));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^\[opos-lease\] clone \S+ · no leases of mine · no occupancy snapshot yet/);
  assert.doesNotMatch(r.stdout, /NOT configured/);
});
