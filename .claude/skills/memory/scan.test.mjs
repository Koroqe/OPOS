// Tests for scan.sh. Run: node --test .claude/skills/memory/scan.test.mjs
// Every fixture is synthetic and lives in a throwaway git repository under the OS temp dir; nothing is
// committed. Secret-shaped samples are assembled at run time, so this file itself carries none of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCAN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'scan.sh');
const MEM = 'company/memory';

function git(cwd, ...args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

/** A fresh repository with `files` ({relative path: text}) written and staged. */
function repoWith(files = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-scan-test-'));
  git(dir, 'init', '-q');
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  if (Object.keys(files).length) git(dir, 'add', '--', '.');
  return dir;
}

function scan(cwd, args = [`${MEM}/`], env = {}) {
  const base = { ...process.env };
  delete base.OPOS_MEMORY_SCAN_EXTRA;
  const r = spawnSync('bash', [SCAN, ...args], { cwd, encoding: 'utf8', env: { ...base, ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

const entry = (fact) => `### some-fact\n- **Fact:** ${fact}\n- **Remembered:** 2001-01-01\n- **Source:** #1\n`;

const SAMPLES = {
  'currency-symbol': `the example price is ${'\u20ac'}1`,
  'currency-code': `the example price is 1 ${'US'}D`,
  'currency-word': `the example price is 2 ${'doll'}ars`,
  iban: `account ${'XX'}00${' 1234'.repeat(4)} 56`,
  'long-digit-run': `reference ${'12345'}67890`,
  'token-prefix': `the key is ${'gh'}p_${'x'.repeat(24)}`,
  email: `write to someone${'@'}example.org`,
  phone: `call ${'+'}1 555 123 4567`,
};

test('nothing staged is clean', () => {
  const r = scan(repoWith());
  assert.equal(r.code, 0);
  assert.match(r.out, /no added lines staged/);
});

test('an ordinary entry with dates, issue numbers and short hashes is clean', () => {
  const dir = repoWith({ [`${MEM}/operations.md`]: entry('The review-history run is weekly; 3 entries, see #1 and commit abc1234, version 1.2.3.') });
  const r = scan(dir);
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /clean \(\d+ added lines checked\)/);
});

for (const [name, sample] of Object.entries(SAMPLES)) {
  test(`${name}: a hit exits 1, names the file and the pattern, and never prints the text`, () => {
    const dir = repoWith({ [`${MEM}/lessons.md`]: entry(sample) });
    const r = scan(dir);
    assert.equal(r.code, 1, `${name}: ${r.out}${r.err}`);
    assert.match(r.out, new RegExp(`^${MEM}/lessons\\.md: ${name}$`, 'm'));
    assert.ok(!(r.out + r.err).includes(sample), 'the matched text must never be printed');
  });
}

test('an added line that itself starts with "++" is still scanned', () => {
  const dir = repoWith({ [`${MEM}/people.md`]: `++ ${SAMPLES.email}\n` });
  const r = scan(dir);
  assert.equal(r.code, 1);
  assert.match(r.out, /people\.md: email/);
});

test('removing a leaked line passes: only added lines are scanned', () => {
  const dir = repoWith({ [`${MEM}/people.md`]: `${SAMPLES.email}\nkeep this line\n` });
  git(dir, '-c', 'user.name=t', '-c', 'user.email=t@t.invalid', 'commit', '-q', '-m', 'fixture');
  fs.writeFileSync(path.join(dir, MEM, 'people.md'), 'keep this line\n');
  git(dir, 'add', '--', '.');
  const r = scan(dir);
  assert.equal(r.code, 0, r.out + r.err);
});

test('the pathspec limits the scan to the memory folder', () => {
  const dir = repoWith({ 'elsewhere/notes.md': `${SAMPLES.email}\n`, [`${MEM}/people.md`]: entry('A plain fact.') });
  assert.equal(scan(dir).code, 0);
  assert.equal(scan(dir, []).code, 1);
});

test('company patterns from company/memory/scan-extra.txt are applied, case-insensitively for ASCII', () => {
  const dir = repoWith({
    [`${MEM}/scan-extra.txt`]: '# company patterns\n\ncode-name\tproject[- ]?bluebird\n',
    [`${MEM}/projects.md`]: entry('Work on Project Bluebird started.'),
  });
  git(dir, 'reset', '-q', '--', `${MEM}/scan-extra.txt`);
  const r = scan(dir);
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /projects\.md: code-name/);
  assert.ok(!r.out.includes('Bluebird'));
});

test('OPOS_MEMORY_SCAN_EXTRA names another patterns file; CRLF line endings are accepted', () => {
  const dir = repoWith({ [`${MEM}/projects.md`]: entry('Work on Project Bluebird started.') });
  const extra = path.join(dir, 'patterns.txt');
  fs.writeFileSync(extra, 'code-name\tbluebird\r\n');
  const r = scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: extra });
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /projects\.md: code-name/);
});

test('OPOS_MEMORY_SCAN_EXTRA=/dev/null still applies the company patterns file: the variable adds, never replaces', () => {
  const dir = repoWith({
    [`${MEM}/scan-extra.txt`]: 'code-name\tproject[- ]?bluebird\n',
    [`${MEM}/projects.md`]: entry('Work on Project Bluebird started.'),
  });
  git(dir, 'reset', '-q', '--', `${MEM}/scan-extra.txt`);
  const r = scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: '/dev/null' });
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /projects\.md: code-name/);
  assert.ok(!r.out.includes('Bluebird'));
});

test('OPOS_MEMORY_SCAN_EXTRA adds its patterns to the company file: both files hit', () => {
  const dir = repoWith({
    [`${MEM}/scan-extra.txt`]: 'code-name\tbluebird\n',
    [`${MEM}/projects.md`]: entry('Work on Project Bluebird and Project Kestrel started.'),
  });
  git(dir, 'reset', '-q', '--', `${MEM}/scan-extra.txt`);
  const extra = path.join(dir, 'patterns.txt');
  fs.writeFileSync(extra, 'other-name\tkestrel\n');
  const r = scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: extra });
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /projects\.md: code-name/);
  assert.match(r.out, /projects\.md: other-name/);
});

test('the retired name MEMORY_SCAN_EXTRA does nothing: the company file still applies', () => {
  const dir = repoWith({
    [`${MEM}/scan-extra.txt`]: 'code-name\tbluebird\n',
    [`${MEM}/projects.md`]: entry('Work on Project Bluebird started.'),
  });
  git(dir, 'reset', '-q', '--', `${MEM}/scan-extra.txt`);
  const r = scan(dir, [`${MEM}/`], { MEMORY_SCAN_EXTRA: '/dev/null' });
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /projects\.md: code-name/);
});

test('a malformed or unreadable patterns file is "could not run" (exit 2), never clean', () => {
  const dir = repoWith({ [`${MEM}/projects.md`]: entry('A plain fact.') });
  const bad = path.join(dir, 'bad.txt');
  fs.writeFileSync(bad, 'no tab on this line\n');
  assert.equal(scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: bad }).code, 2);
  fs.writeFileSync(bad, 'Bad_Name\tx\n');
  assert.equal(scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: bad }).code, 2);
  fs.writeFileSync(bad, 'broken\t(unclosed\n');
  assert.equal(scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: bad }).code, 2);
  assert.equal(scan(dir, [`${MEM}/`], { OPOS_MEMORY_SCAN_EXTRA: path.join(dir, 'missing.txt') }).code, 2);
});

test('outside a git repository the scan cannot run: exit 2', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'memory-scan-nogit-'));
  const r = scan(dir, [], { GIT_CEILING_DIRECTORIES: path.dirname(dir) });
  assert.equal(r.code, 2, r.out + r.err);
});
