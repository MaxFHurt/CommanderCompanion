#!/bin/sh
# Branch gate (owner, 6 Dec 2026: "Yes to both"): one command runs the whole V4 regression suite on a branch before it
# merges into a release, and prints one verdict. Uses THIS copy of the suite (the newest checks) against the branch's code.
#   1  name clash     node tools/nameclash.js on the branch's rebuild/deck          (~1 s)
#   2  engine         v4reg/run.js all against the branch's engine                  (~3-4 min, cold deck cache)
#   3  gameplay       v4reg/gameplay.sh in the branch's tree (frozen files + game suites)   (~45 s)
#   4  browser        v4reg/ui.mjs serving the branch's rebuild/                    (~100 s)
# Verdict: GATE PASS when every part ran and nothing FAILed. A GAP or PENDING is not a failure (its phase hasn't landed);
# lines whose status differs from the last gate run labelled "main" are listed, so a new GAP or a lost PASS shows up.
# Usage (anywhere in the repository):
#   sh rebuild/deck/tools/tests/suite/v4reg/gate.sh <ref> [label]      e.g. origin/claude/v4-phase02 phase02
#   sh rebuild/deck/tools/tests/suite/v4reg/gate.sh origin/main main   (the reference run the others compare with)
# Env: WORK (default /home/user/dc-test; the test layout from setup.sh is made there if missing), PORT (8791), SKIP
#   (space-separated parts to leave out: clash engine gameplay ui; a skipped part makes the verdict PARTIAL, never PASS).
# Output: $WORK/gate/<label>/ (one log per part, summary.json). The thread that runs it records the verdict on the
#   Project status page (streams/regression) and in its release notes; this script itself writes nothing outside $WORK.
# Exit: 0 PASS, 1 FAIL, 2 could not run, 3 PARTIAL.
REF=${1:?usage: gate.sh <ref> [label]}; LABEL=${2:-$(echo "$REF" | sed 's|^origin/||; s|[^A-Za-z0-9._-]|-|g')}
HERE=$(cd "$(dirname "$0")" && pwd); SUITE=$(dirname "$HERE"); TOP=$(git -C "$HERE" rev-parse --show-toplevel) || exit 2
WORK=${WORK:-/home/user/dc-test}; G="$WORK/gate/$LABEL"; PORT=${PORT:-8791}; SKIP=" ${SKIP:-} "
T0=$(date +%s)
git -C "$TOP" fetch -q origin 2>/dev/null
SHA=$(git -C "$TOP" rev-parse -q --verify "$REF^{commit}") || { echo "gate: unknown ref $REF"; exit 2; }
[ -d "$WORK/proto/snapshot" ] || sh "$SUITE/setup.sh" "$WORK" >/dev/null || { echo "gate: test layout setup failed"; exit 2; }
# fresh copy of the suite (this version), so the newest checks run against every branch
rm -rf "$WORK/proto/tests/v4reg"; mkdir -p "$WORK/proto/tests"; cp -r "$SUITE"/*.js "$WORK/proto/tests/" 2>/dev/null; cp -r "$HERE" "$WORK/proto/tests/v4reg"
# the branch's tree (a detached worktree: full rebuild/ for the browser part and the freeze check)
rm -rf "$G"; mkdir -p "$G"; TREE="$G/tree"
git -C "$TOP" worktree prune; git -C "$TOP" worktree add -q --detach "$TREE" "$SHA" || { echo "gate: worktree failed"; exit 2; }
trap 'git -C "$TOP" worktree remove --force "$TREE" 2>/dev/null' EXIT INT TERM
D="$TREE/rebuild/deck"; E="$WORK/proto/gate-$LABEL"; rm -rf "$E"; mkdir -p "$E"
cp "$D"/*.js "$D"/*.css "$D"/index.html "$D"/version.json "$D"/manifest.json "$D"/files.json "$E/" 2>/dev/null; cp -r "$D/engine" "$D/ui" "$E/"; [ -d "$D/data" ] && cp -r "$D/data" "$E/"   # printing data for S14/S15
echo "gate $LABEL: $REF at $(echo "$SHA" | cut -c1-8)"
PARTS=""; FAILS=0; SKIPPED=0
part(){ # name status detail
  printf '  %-9s %-8s %s\n' "$1" "$2" "$3"; PARTS="$PARTS{\"part\":\"$1\",\"status\":\"$2\",\"detail\":\"$(echo "$3" | sed 's/"/\\"/g')\"},"
  case "$2" in FAIL|ERROR) FAILS=$((FAILS + 1)) ;; SKIP) SKIPPED=$((SKIPPED + 1)) ;; esac; }
skip(){ case "$SKIP" in *" $1 "*) part "$1" SKIP "left out (SKIP)"; return 0 ;; esac; return 1; }

skip clash || { if [ -f "$D/tools/nameclash.js" ]; then N="$D/tools/nameclash.js"; else N="$TOP/rebuild/deck/tools/nameclash.js"; fi
  node "$N" "$D" > "$G/clash.log" 2>&1; RC=$?; L=$(tail -1 "$G/clash.log")
  if [ $RC = 0 ]; then part clash PASS "$L"; else part clash FAIL "$(grep -c '^CLASH' "$G/clash.log") clash(es): $(grep '^CLASH' "$G/clash.log" | cut -c10- | cut -d: -f1 | tr '\n' ' ')"; fi; }

skip engine || { ( cd "$WORK/proto/tests" && DECKS="$G/decks.json" OUT="$G/engine.json" node v4reg/run.js "$E" all ) > "$G/engine.log" 2>&1
  L=$(grep -E '^[0-9]+ passed' "$G/engine.log" | tail -1)
  if [ -z "$L" ]; then part engine ERROR "did not finish: $(tail -2 "$G/engine.log" | tr '\n' ' ' | cut -c1-200)"
  elif echo "$L" | grep -q ' 0 failed'; then part engine PASS "$L"; else part engine FAIL "$L: $(grep '^FAIL' "$G/engine.log" | awk '{print $2}' | tr '\n' ' ')"; fi; }

skip gameplay || { ( cd "$TREE" && sh "$HERE/gameplay.sh" ) > "$G/gameplay.log" 2>&1; RC=$?; L=$(tail -1 "$G/gameplay.log")
  if [ $RC = 0 ]; then part gameplay PASS "$L"; else part gameplay FAIL "$L: $(grep '^FAIL' "$G/gameplay.log" | awk '{print $2}' | tr '\n' ' ')"; fi; }

skip ui || { ( cd "$HERE" && ROOT="$TREE/rebuild" DCTEST="$WORK/proto" PORT=$PORT OUT="$G/ui.json" node ui.mjs ) > "$G/ui.log" 2>&1
  L=$(grep -E '^[0-9]+ passed' "$G/ui.log" | tail -1)
  if [ -z "$L" ]; then part ui ERROR "did not finish: $(tail -2 "$G/ui.log" | tr '\n' ' ' | cut -c1-200)"
  elif echo "$L" | grep -q ' 0 failed'; then part ui PASS "$L"; else part ui FAIL "$L: $(grep '^FAIL' "$G/ui.log" | awk '{print $2}' | tr '\n' ' ')"; fi; }

# what changed against the last "main" run (engine + browser lines; a new check that passes is not listed)
CHG=""; M="$WORK/gate/main"
if [ "$LABEL" != main ] && [ -f "$M/engine.json" ] && [ -f "$G/engine.json" ]; then
  CHG=$(node -e '
    const fs = require("fs"), rd = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")).results || []; } catch { return []; } };
    const map = a => Object.fromEntries(a.map(r => [r.id, r.status]));
    const [m, b] = [process.argv[1], process.argv[2]].map(d => ({...map(rd(d + "/engine.json")), ...map(rd(d + "/ui.json"))}));
    const out = []; for (const id of new Set([...Object.keys(m), ...Object.keys(b)])) if (m[id] !== b[id] && !(!m[id] && /PASS|INFO/.test(b[id]))) out.push(id + " " + (m[id] || "-") + ">" + (b[id] || "-"));
    console.log(out.sort().join(", "));' "$M" "$G")
fi
S=$(( $(date +%s) - T0 ))
if [ $FAILS -gt 0 ]; then V=FAIL; X=1; elif [ $SKIPPED -gt 0 ]; then V=PARTIAL; X=3; else V=PASS; X=0; fi
[ -n "$CHG" ] && echo "  vs main:  $CHG"
echo "GATE $V $LABEL $(echo "$SHA" | cut -c1-8) — $FAILS failing part(s), $((S / 60)) min $((S % 60)) s"
printf '{"label":"%s","ref":"%s","sha":"%s","verdict":"%s","at":"%s","seconds":%s,"vsMain":"%s","parts":[%s]}\n' \
  "$LABEL" "$REF" "$SHA" "$V" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$S" "$CHG" "${PARTS%,}" > "$G/summary.json"
rm -rf "$E"
exit $X
