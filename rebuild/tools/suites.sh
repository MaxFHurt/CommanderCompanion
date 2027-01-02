#!/bin/sh
# Release checks for a batch, chosen by what the batch changed (owner, 13 Nov: test what a batch can break, not everything).
# Usage (repo root or anywhere): sh rebuild/tools/suites.sh [base-ref] [plan|run]
#   base-ref defaults to origin/main. plan (default) prints what would run; run runs it and prints one summary.
# Rule: a change in an engine folder (deck/engine, src/engine, src/game, data files) runs everything for that app;
# UI-only changes skip the engine benchmarks and rules suites. Unknown paths run everything (safe default).
BASE=${1:-origin/main}; MODE=${2:-plan}
R=$(cd "$(dirname "$0")/.." && pwd); cd "$R" || exit 1          # rebuild/
FILES=$(git diff --name-only "$BASE"...HEAD -- . | sed 's#^rebuild/##')
[ -z "$FILES" ] && { echo "No changes under rebuild/ since $BASE."; exit 0; }
DK=""; GN=""; GP=""
dk(){ case ",$DK," in *",$1,"*) ;; *) DK="${DK:+$DK,}$1";; esac; }
for f in $FILES; do
  case "$f" in
    *.md|wip/*|tools/*|deck/engine.min.js) ;;                               # docs, tools: nothing
    deck/tools/tests/*) dk screens ;;                                       # test edits: the UI suite proves them
    deck/ui/*|deck/index.html|deck/cc-theme.css|deck/manifest.json|deck/version.json|deck/app.min.js) dk screens ;;
    deck/engine/upgrades.js|deck/engine/score.js|deck/engine/mana.js) dk upgrade; dk screens ;;
    deck/engine/reading.js|deck/engine/rules.js|deck/engine/functions.js|deck/engine/library.js|deck/data.js|deck/lists.js) dk cards; dk screens ;;
    deck/engine/generator.js) dk generator; dk screens ;;
    deck/engine/practice.js|deck/match-worker.js) dk sim ;;
    deck/*) dk all ;;                                                        # core.js, strength.js, work.js, engine.min.js …
    src/engine/*|src/data/mechanics.js) GN=all; GP=all ;;
    src/game/*) [ "$GN" = all ] || GN=game; GP=all ;;
    src/ui/*|src/app/*|src/net/*|src/data/*|src/main.js|src/version.js|styles/*|index.html|sw.js|build.json|precache.json|manifest.webmanifest|assets/*) GP=all ;;
    cloud/*|tests/*.py|tests/fixtures/*) GP=all ;;
    tests/node/*) [ "$GN" = all ] || GN=game ;;
    *) DK=all; GN=all; GP=all ;;
  esac
done
NODE_ALL="game mechanics smoke rewards catalog tracker practice rules-server b113 b114 b115 b116 b117 b118 b119 b120 b121 b122 b123 b124 b125 b126 b127 b128 b129 b130 b131 b132 b133 b134 b135 b136 b137 b138 b139 b140 b141 b142 b143 b144 b145 b146 b147 b148 b149 b150 b151 b152 b153 b154 b155 b156 b157 b158 b159 b160 b161 b162 b163 b164 b165 b166 b167 b168 b169 b170 b171 b172 b173 b174 b175 b176 b177 b178 b179 b180 b181 b182 b183 b184 b185 b186 b187 b188 b189 b190 b191 b192 b193 b194 b195 b196 b197 b198 b199 b200 b201 b202 b203 b204 b205 b206 b207 b208 b209 b210 b211 b212 b213 b214 b215 b216 b217 b218 b219 b220 b221 b222 b223 b224 b225 b226 b227 b228 b229 b230 b231 b232 b233 b234 b235 b236 b237 b238 b239 b240 b241 b242 b243 b244 b245 b246 b247 b248 b249 b250 b251 b252 b253 b254 b255 b256 b257 b258 b259 b260 b261 b262 b263 b264 b265 b266 b267 b268 b269 b270 b271 b272 b273 b274 b275 b276 b277 b278 b279 b280 b281 b282 b283 b284 b285 b286 b287 b288 b289 b290 b291 b292 b293 b294 b295 b296 b297 b298 b299 b300 b301 b302 b303 b304 b305 b306 b307 b308 b309 b310 b311 b312 b313 b314 b315 b316 b317 b318 b319 b320 b321 b322 b323 b324 b325 b326 b327 b328 b329 b330 b331 b332 b333 b334 b335 b336 b337 b338 b339 b340 b341 b342 b343 b344 b345 b346 b347 b348 b349 b350 b351 b352 b353 b354 b355 b356 b357 b358 b359 b360 b361 b362 b363 b364 b365 b366 b367 b368 b369 b370 b371 b372 b373 b374 b375 b376 b377 b378 b379 b380 b381 b382 b383 b384 b385 b386 b387 b388 b389 b390 b391 b392 b393 b394 b395 b396 b397 b398 b400 b401 b402 b403 b404 b405 b406 b407 b408 b409 b410 b411 b412 b413 b414 b415 b416 b417 b418 b419 b421 b422 b423 b424 b425"
case "$GN" in all) NODE="$NODE_ALL"; SOAK=1;; game) NODE="game mechanics smoke rewards tracker practice"; SOAK=1;; *) NODE=""; SOAK="";; esac
[ -n "$GP" ] && NODE="${NODE:-smoke}"
PY="align_check game_ui flows_ui bot_ui try_ui mats_ui net_ui online_ui accounts_ui offline_ui update_ui pair_ui challenge_ui tracker_test tracker_net_ui"
echo "Changed: $(echo $FILES | wc -w) files since $BASE"
echo "Deck Builder: ${DK:-none}${DK:+ (check.sh $DK live)}"
echo "Node suites:  ${NODE:-none}${SOAK:+ + soak 40 x3}"
echo "Browser:      $([ -n "$GP" ] && echo $PY saves_ui twodev_ui || echo none)"
echo "Devices:      $([ -n "$GP$DK" ] && echo "devices_ui (8 phone/iPad profiles, ~12 min)" || echo none)"
[ "$MODE" = run ] || exit 0

# every app file must be in precache.json (offline start): a new file left out breaks offline_ui (build 110)
MISS=$(node -e 'const fs=require("fs"),p=JSON.parse(fs.readFileSync("precache.json","utf8"));const L=JSON.stringify(p);const w=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(d+"/"+e.name):[d+"/"+e.name]);console.log(w("src").filter(f=>f.endsWith(".js")&&!L.includes(f)).join(" "))')
[ -n "$MISS" ] && echo "PRECACHE MISSING (run node tools/stamp.mjs): $MISS"
T0=$(date +%s); OUT=$(mktemp -d); trap 'pkill -f "http.server 4180" 2>/dev/null; rm -rf "$OUT"' EXIT
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
# Deck Builder first, alone (it uses 3 of 4 cores); then the game suites.
if [ -n "$DK" ]; then
  W=/home/user/dc-runs/$(date +%m%d-%H%M%S)-rel; sh deck/tools/tests/suite/setup.sh "$W" >/dev/null 2>&1
  (cd "$W/proto/tests" && sh check.sh "$DK" live 2>&1 | sed -n '/^== check.sh/,$p') > "$OUT/deck"
  pkill -f "http.server 8765" 2>/dev/null
fi
node_one(){ printf '%-15s %s\n' "$1" "$(node tests/node/$1.mjs 2>&1 | tail -1 | cut -c1-140)"; }
# Node suites + 3 soak runs run concurrently (at most 4 processes), each into its own file; summary order is unchanged.
mkdir -p "$OUT/n"; JOBS=""
for s in $NODE; do JOBS="$JOBS node:$s"; done
[ -n "$SOAK" ] && for i in 1 2 3; do JOBS="$JOBS soak:$i"; done
RUNNING=0
for j in $JOBS; do
  case "$j" in
    node:*) (node_one "${j#node:}" > "$OUT/n/$j") & ;;
    soak:*) (echo "soak 40 #${j#soak:}     $(node tests/node/soak.mjs 40 2>&1 | tail -1 | cut -c1-140)" > "$OUT/n/$j") & ;;
  esac
  RUNNING=$((RUNNING + 1))
  [ "$RUNNING" -ge 4 ] && { wait; RUNNING=0; }
done
wait
for j in $JOBS; do cat "$OUT/n/$j"; done > "$OUT/node"
[ -n "$NODE_ONLY" ] && { echo "== node only ($(($(date +%s) - T0)) s)"; cat "$OUT/node"; exit 0; }
if [ -n "$GP" ]; then
  python3 -c "import playwright" 2>/dev/null || pip install -q playwright==1.63.0
  (setsid nohup python3 -m http.server 4180 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1
  for t in $PY; do
    L=600; [ "$t" = pair_ui ] && L=180
    timeout $L python3 tests/$t.py > "$OUT/py_$t" 2>&1; RC=$?
    if [ "$RC" = 124 ]; then R="$t TIMED OUT after $L s"; else R=$(tail -1 "$OUT/py_$t" | cut -c1-140); fi
    printf '%-15s %s\n' "$t" "$R"
  done > "$OUT/py"
  printf '%-15s %s\n' saves_ui "$(timeout 300 node tests/saves_ui.mjs 2>&1 | tail -1 | cut -c1-140)" >> "$OUT/py"   # deck edits are never lost (26 Dec)
  printf '%-15s %s\n' twodev_ui "$(timeout 300 node tests/twodev_ui.mjs 2>&1 | tail -1 | cut -c1-140)" >> "$OUT/py"   # two devices on one save
fi
# device layouts (Phase 15): every screen on iPhone 15 Pro / SE / SE 3rd gen / iPad, both ways; game or Deck Builder screen changes
if [ -n "$GP$DK" ]; then
  python3 -c "import playwright" 2>/dev/null || pip install -q playwright==1.63.0
  pgrep -f "http.server 4180" >/dev/null || { (setsid nohup python3 -m http.server 4180 --bind 127.0.0.1 >/dev/null 2>&1 &); sleep 1; }
  P=${W:+$W/proto}
  if [ -z "$P" ] && ! ls -d /home/user/dc-runs/*/proto >/dev/null 2>&1; then
    W=/home/user/dc-runs/$(date +%m%d-%H%M%S)-dev; sh deck/tools/tests/suite/setup.sh "$W" >/dev/null 2>&1; P=$W/proto
  fi
  CC_STATIC=http://127.0.0.1:4180 DC_PROTO="$P" timeout 1500 python3 tests/devices_ui.py "$OUT/dev" > "$OUT/py_dev" 2>&1
  if [ "$?" = 124 ]; then R="devices_ui TIMED OUT after 1500 s"; else R=$(tail -1 "$OUT/py_dev" | sed 's/; screenshots.*//' | cut -c1-140); fi
  printf '%-15s %s\n' devices_ui "$R" >> "$OUT/py"
  grep '^known exceptions' "$OUT/py_dev" | cut -c1-200 >> "$OUT/py"
  grep '^FAIL \[' "$OUT/py_dev" | head -8 | cut -c1-200 >> "$OUT/py"
fi
echo "== suites ($(($(date +%s) - T0)) s)"; cat "$OUT"/deck "$OUT"/node "$OUT"/py 2>/dev/null
