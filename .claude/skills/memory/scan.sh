#!/usr/bin/env bash
# scan.sh - the memory skill's independent scan of the STAGED diff before a memory commit.
#
# Whoever wrote the entries (a session, a subagent) followed the never-remember list in
# company/memory/README.md. This script is the second, deliberately different check on what is about to
# be committed: plain `grep -E` over the lines that `git diff --cached -U0` adds, sharing no code with
# the writer.
#
# Usage: bash .claude/skills/memory/scan.sh [pathspec ...]      (the memory skill passes company/memory/)
# Exit:  0 clean (or nothing staged), 1 at least one hit, 2 the scan could not run (treat as a hit: hold).
# Output on a hit: one line per file and pattern, "<file>: <pattern-name>". The matched text is NEVER
# printed, so the alert itself cannot leak what it found.
#
# Built-in patterns: currency-symbol, currency-code, currency-word, iban, long-digit-run, token-prefix,
# email, phone. The currencies are a fixed, neutral set: the IMF SDR basket (USD, EUR, CNY, JPY, GBP) and
# the rest of the G10 (CHF, CAD, AUD, NZD, SEK, NOK). Any other currency goes in the company patterns.
# Company patterns: company/memory/scan-extra.txt at the repository root, and also the file named by
# OPOS_MEMORY_SCAN_EXTRA when that is set. Both apply: the variable only adds patterns, so pointing it at
# an empty file (or /dev/null) can never switch the company's own patterns off. One
# "<name><TAB><extended regex>" per line; blank lines and lines starting with # are skipped; a name is
# [a-z0-9-]. They are matched with `grep -E -i` under LC_ALL=C: ASCII letters fold case, other letters
# must be written in every case form needed.
# Byte-level matching (LC_ALL=C): multibyte symbols are written as alternations, never inside [...], so a
# bracket cannot match one byte of a multibyte letter. Runs on bash 3.2 and later.
set -u
export LC_ALL=C
TAB=$'\t'

tmp="$(mktemp -d "${TMPDIR:-/tmp}/memory-scan.XXXXXX")" || { echo "memory-scan: cannot create a temp dir" >&2; exit 2; }
chmod 700 "$tmp"
trap 'rm -rf "$tmp"' EXIT

if ! git diff --cached -U0 --no-color --no-ext-diff -- "$@" > "$tmp/diff" 2> "$tmp/err"; then
  echo "memory-scan: git diff --cached failed: $(head -c 300 "$tmp/err")" >&2
  exit 2
fi

# "<file><TAB><added line>" for every added line. Header lines (---/+++) are only read before a hunk, so an
# added line that itself starts with "++" is still scanned as content.
file="" in_hunk=0
while IFS= read -r line || [[ -n "$line" ]]; do
  case "$line" in
    'diff --git '*) in_hunk=0 ;;
    '@@'*) in_hunk=1 ;;
    '+++ '*) if [[ $in_hunk == 0 ]]; then file="${line#+++ }"; file="${file#b/}"; else printf '%s\t%s\n' "$file" "${line#+}"; fi ;;
    '+'*) [[ $in_hunk == 1 ]] && printf '%s\t%s\n' "$file" "${line#+}" ;;
  esac
done < "$tmp/diff" > "$tmp/added"

if [[ ! -s "$tmp/added" ]]; then
  echo "memory-scan: no added lines staged${*:+ under $*}; clean"
  exit 0
fi

hits=0 broken=0
# check <name> <grep flag or ""> <ERE>: the ERE is matched against the added text only (after the TAB).
check() {
  local name="$1" flag="$2" re="$3" rc
  if [[ -n "$flag" ]]; then
    command grep -E "$flag" -e "^[^${TAB}]*${TAB}.*($re)" -- "$tmp/added" > "$tmp/hit" 2> "$tmp/grep-err"; rc=$?
  else
    command grep -E -e "^[^${TAB}]*${TAB}.*($re)" -- "$tmp/added" > "$tmp/hit" 2> "$tmp/grep-err"; rc=$?
  fi
  case "$rc" in
    0)
      cut -f1 "$tmp/hit" | sort -u > "$tmp/files"
      while IFS= read -r f; do
        printf '%s: %s\n' "$f" "$name"
        hits=$((hits + 1))
      done < "$tmp/files"
      ;;
    1) ;;
    *)
      echo "memory-scan: pattern $name could not run (grep exit $rc)" >&2
      broken=1
      ;;
  esac
}

check currency-symbol ''  '(\$|€|£|¥) ?[0-9]|[0-9] ?(\$|€|£|¥)'
check currency-code   '-i' '[0-9] ?(usd|eur|cny|jpy|gbp|chf|cad|aud|nzd|sek|nok)([^a-z]|$)|(^|[^a-z])(usd|eur|cny|jpy|gbp|chf|cad|aud|nzd|sek|nok) ?[0-9]'
check currency-word   '-i' '[0-9] ?(dollars?|euros?|bucks)([^a-z]|$)'
check iban            ''  '(^|[^A-Za-z0-9])[A-Z]{2}[0-9]{2}( ?[A-Z0-9]{4}){3,7}'
check long-digit-run  ''  '[0-9]{10,}|[0-9]{4}[ -][0-9]{4}[ -][0-9]{4}[ -][0-9]{1,4}'
check token-prefix    ''  'gh[pousr]_[A-Za-z0-9]{10,}|github_pat_|sk-[A-Za-z0-9_-]{10,}|xox[abprs]-|AKIA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE KEY'
check email           ''  '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}'
check phone           ''  '\+[0-9]{1,3}[ (.-]*[0-9]{2,4}[ ).-]*[0-9]{3}[ .-]*[0-9]{2,4}'

# extra_patterns <file>: apply every "<name><TAB><ERE>" row of a company patterns file.
extra_patterns() {
  local extra="$1" n=0 row name re
  if [[ ! -r "$extra" ]]; then
    echo "memory-scan: cannot read the company patterns file $extra" >&2
    exit 2
  fi
  while IFS= read -r row || [[ -n "$row" ]]; do
    n=$((n + 1))
    row="${row%$'\r'}"
    case "$row" in ''|'#'*) continue ;; esac
    name="${row%%"$TAB"*}"
    re="${row#*"$TAB"}"
    if [[ "$name" == "$row" || -z "$re" ]] || ! [[ "$name" =~ ^[a-z0-9-]+$ ]]; then
      echo "memory-scan: $extra line $n is not \"<name><TAB><extended regex>\" with a name in [a-z0-9-]" >&2
      exit 2
    fi
    check "$name" '-i' "$re"
  done < "$extra"
}

# The company file always applies when it exists; OPOS_MEMORY_SCAN_EXTRA adds to it and never replaces it.
company=""
root="$(git rev-parse --show-toplevel 2> /dev/null)" || root=""
[[ -n "$root" && -f "$root/company/memory/scan-extra.txt" ]] && company="$root/company/memory/scan-extra.txt"
[[ -n "$company" ]] && extra_patterns "$company"
added="${OPOS_MEMORY_SCAN_EXTRA:-}"
if [[ -n "$added" ]] && ! [[ -n "$company" && "$added" -ef "$company" ]]; then
  extra_patterns "$added"
fi

if (( broken )); then
  echo "memory-scan: at least one pattern could not run; nothing may be committed" >&2
  exit 2
fi
if (( hits > 0 )); then
  echo "memory-scan: $hits hit(s); nothing may be committed until they are gone" >&2
  exit 1
fi
echo "memory-scan: clean ($(wc -l < "$tmp/added" | tr -d ' ') added lines checked)"
exit 0
