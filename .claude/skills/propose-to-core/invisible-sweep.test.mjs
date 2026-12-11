import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "invisible-sweep.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sweep-"));
let n = 0;
const file = (content) => {
  const p = path.join(dir, `f${n++}.txt`);
  fs.writeFileSync(p, content);
  return p;
};
const run = (...args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { code: r.status, out: r.stdout.trim(), err: r.stderr.trim() };
};

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test("clean files: exit 1 and the SWEEP CLEAN line with the file count", () => {
  const r = run(file("plain\ttext\r\n"), file("an em dash — and an emoji \u{1F916}\n"));
  assert.equal(r.code, 1);
  assert.equal(r.out, "SWEEP CLEAN 2");
});

for (const [name, cp] of Object.entries({
  "zero-width space": 0x200b, "zero-width joiner": 0x200d, "soft hyphen": 0xad, "no-break space": 0xa0,
  "byte-order mark": 0xfeff, "combining acute": 0x301, "private use": 0xe000, "bell control": 0x07,
  "Hangul filler": 0x3164, "blank braille": 0x2800, "variation selector": 0xfe0f, "tag character": 0xe0061,
  "line separator": 0x2028, "right-to-left override": 0x202e, "C1 control": 0x85,
})) {
  test(`planted ${name}: exit 0 and the hit is listed`, () => {
    const r = run(file("clean\n"), file("ab" + String.fromCodePoint(cp) + "cd\n"));
    assert.equal(r.code, 0);
    assert.match(r.out, new RegExp(`:3: U\\+${cp.toString(16).toUpperCase().padStart(4, "0")}$`));
  });
}

for (const [name, args] of Object.entries({
  "no files": () => [],
  "a missing file": () => [path.join(dir, "absent.txt")],
  "an empty file": () => [file("")],
  "a whitespace-only file": () => [file(" \n")],
  "invalid UTF-8": () => [file(Buffer.from([0x61, 0xff, 0x62]))],
  "a directory": () => [dir],
  "an error after a clean file": () => [file("clean\n"), path.join(dir, "absent.txt")],
})) {
  test(`${name}: exit 2, never clean`, () => {
    const r = run(...args());
    assert.equal(r.code, 2);
    assert.equal(r.out, "");
    assert.match(r.err, /^SWEEP ERROR /);
  });
}
