#!/bin/sh
# Release hygiene scan over tracked and untracked (non-ignored) text files. Exit 1 on any hit.
cd "$(dirname "$0")/.." || exit 2
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "release scan requires git and a working tree" >&2
  exit 2
fi
fail=0
scan() { # name, pattern, [exclude-regex], [git-grep regex mode], [case-sensitive]
  mode=${4:--E}
  case_flag=-i
  if [ "$5" = case-sensitive ]; then case_flag=; fi
  out=$(git grep -InI "$mode" $case_flag --untracked --exclude-standard "$2" -- . ':!scripts/scan-release.sh' ':!docs/release-candidate-notes.md' | { if [ -n "$3" ]; then grep -vE "$3"; else cat; fi; })
  if [ -n "$out" ]; then echo "HIT [$1]"; echo "$out"; fail=1; else echo "clean [$1]"; fi
}
scan secrets '(api[_-]?key|secret|passw(or)?d|bearer |xox[abprs]-|ghp_|sk-[A-Za-z0-9]{10}|AKIA[0-9A-Z]{12}|BEGIN [A-Z ]*PRIVATE KEY)' 'index.template.html:.*claude\?\.hot'
scan non-example-emails '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[a-z]{2,}' '@example\.com'
scan slack-ids '\b[UBCGW](?=[0-9A-Z]{8,}\b)(?=[0-9A-Z]*[0-9])[0-9A-Z]+\b' 'U0000000[A-Z0-9]{2}|C0TESTCHAN[0-9]|B0000000B[0-9]|USLACKBOT' '-P' case-sensitive
# Organisation-specific terms are kept out of the repo: put one extended-regex alternation in
# .scan-denylist (git-ignored) or in $SCAN_DENYLIST, e.g.  name1|name2|oldzone
deny=${SCAN_DENYLIST:-$(cat .scan-denylist 2>/dev/null)}
if [ -n "$deny" ]; then scan denylist "($deny)"; else echo "skipped [denylist] (no .scan-denylist)"; fi
scan timezone-offsets-in-fixtures '\s[+-][01][0-9](:?00)? ===' '[+-]00 ==='
scan urls 'https?://' 'example\.com|example\.atlassian\.net|127\.0\.0\.1|localhost|www\.w3\.org|cdnjs|img\.shields\.io|nodejs\.org|git-scm\.com|support\.claude\.com|code\.claude\.com|opensource\.org|github\.com|dev\.to|linkedin\.com'
scan real-uuids '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' '00000000-0000-0000-0000-00000000000'
exit $fail
