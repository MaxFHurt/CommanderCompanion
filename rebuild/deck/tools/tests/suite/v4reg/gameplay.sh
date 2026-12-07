#!/bin/sh
# V4 regression scenario 21: gameplay unchanged (owner's directive, Part IX and Part XII section 33).
#   S21-a  no frozen gameplay file differs from the baseline (rebuild/V4/freeze-check.sh when present, else the same check here)
#   S21-b  the game's own Node suites still pass with the baseline's counts (read-only: runs rebuild/tests/node, edits nothing)
# The browser game suites (rebuild/tests/*.py) stay in rebuild/tools/suites.sh, run once per release.
# Usage (anywhere in the repository): sh rebuild/deck/tools/tests/suite/v4reg/gameplay.sh [base]   (default origin/v4-baseline)
cd "$(git rev-parse --show-toplevel)" || exit 2
BASE=${1:-origin/v4-baseline}; P=0; F=0
line(){ printf '%-8s%-8s %s\n' "$1" "$2" "$3"; case "$1" in PASS) P=$((P + 1)) ;; FAIL) F=$((F + 1)) ;; esac; }
git rev-parse -q --verify "$BASE^{commit}" >/dev/null || git fetch -q origin v4-baseline:refs/remotes/origin/v4-baseline 2>/dev/null
if [ -f rebuild/V4/freeze-check.sh ]; then R=$(sh rebuild/V4/freeze-check.sh "$BASE" 2>&1); RC=$?
else
  # the same frozen list and stamp exceptions as rebuild/V4/freeze-check.sh (Phase 02), for branches that don't have it yet
  FROZEN='rebuild/src rebuild/index.html rebuild/styles rebuild/assets rebuild/sw.js rebuild/precache.json rebuild/build.json rebuild/manifest.webmanifest rebuild/tests rebuild/tools rebuild/RULES_AUDIT.md cloud'
  R=""; RC=0
  for f in $(git diff --name-only "$BASE" -- $FROZEN; git ls-files --others --exclude-standard -- $FROZEN); do
    case "$f" in
      rebuild/build.json|rebuild/precache.json) continue ;;
      rebuild/src/version.js|rebuild/sw.js)
        o=$(git diff -U0 "$BASE" -- "$f" | grep '^[-+]' | grep -v '^[-+][-+]' | grep -v "^[-+]export const VERSION = '1.0.0-rebuild.[0-9]*';$" \
          | grep -v "^[-+]export const BUILD_DATE = '[0-9-]*';$" | grep -v "^[-+]const CACHE = 'commander-companion-v[0-9]*';$" || true)
        [ -z "$o" ] && continue; R="$R $f"; RC=1 ;;
      *) R="$R $f"; RC=1 ;;
    esac
  done
  [ $RC = 0 ] && R="ok (inline check)" || R="changed:$R"
fi
if [ $RC = 0 ]; then line PASS S21-a "no frozen gameplay file changed since $BASE — $(echo "$R" | tail -1)"; else line FAIL S21-a "frozen gameplay files changed — $(echo "$R" | tr '\n' ' ' | cut -c1-300)"; fi
# baseline counts (Build 124, 6 Dec 2026, cloud): fewer tests or any failure fails; a suite that grew with every test passing
# passes (gameplay unfrozen by the owner 7 Dec 03:04; approved changes add tests, e.g. testbot)
for s in smoke:6 game:282 mechanics:102 rewards:0 practice:20 catalog:731; do
  n=${s%%:*}; want=${s#*:}; L=$(node rebuild/tests/node/$n.mjs 2>&1 | tail -1)
  case "$L" in
    *passed*) got=$(echo "$L" | grep -o '^[0-9]*/[0-9]*'); g1=${got%/*}; g2=${got#*/}; if [ "$want" = 0 ] || [ "$got" = "$want/$want" ] || { [ "$g1" = "$g2" ] && [ "$g2" -gt "$want" ]; }; then line PASS "S21-$n" "game suite $n: $L"; else line FAIL "S21-$n" "game suite $n: $L (baseline $want/$want)"; fi ;;
    PASS*) line PASS "S21-$n" "game suite $n: $L" ;;
    *) line FAIL "S21-$n" "game suite $n: $L" ;;
  esac
done
echo "$P passed, $F failed"
[ $F = 0 ]
