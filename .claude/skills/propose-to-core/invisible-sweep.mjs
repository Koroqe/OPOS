#!/usr/bin/env node
// Invisible-character sweep of the propose-to-core redaction pre-gate (SKILL.md step 4b).
// Usage: node invisible-sweep.mjs <bundle-files>
// Exit 0: hits found, one `file:position: U+XXXX` line each. Exit 1: clean, prints `SWEEP CLEAN <n>`.
// Exit 2: error (no files, an unreadable or empty file, invalid UTF-8). Clean needs exit 1 AND the line:
// Node's own exit code for a crash is also 1.
import fs from "node:fs";

const files = process.argv.slice(2);
const hits = [];
try {
  const bad = new RegExp(
    "[\\p{Cf}\\p{Co}\\p{Cn}\\p{Cs}\\p{M}\\p{Zl}\\p{Zp}\\p{DI}\\u2800]|[^\\P{Cc}\\t\\n\\r]|[^\\P{Zs} ]", "u");
  if (!files.length) throw new Error("no bundle files");
  for (const p of files) {
    let i = 0;
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(p));
    if (!text.trim()) throw new Error(p + " is empty");
    for (const c of text) {
      i++;
      if (bad.test(c)) hits.push(p + ":" + i + ": U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"));
    }
  }
} catch (e) {
  console.error("SWEEP ERROR " + e.message);
  process.exit(2);
}
console.log(hits.length ? hits.join("\n") : "SWEEP CLEAN " + files.length);
process.exitCode = hits.length ? 0 : 1;
