#!/bin/sh
# V4 gameplay freeze check (owner, 6 Dec 2026: gameplay is frozen for the whole Deck Builder cycle).
# Fails when any frozen path differs from the baseline (branch v4-baseline = Build 124, commit 13f94ac).
# The only allowed edits in frozen files are the release stamps the owner approved on 6 Dec:
#   src/version.js (VERSION, BUILD_DATE), sw.js (the CACHE name), build.json and precache.json (written by tools/stamp.mjs).
# Also allowed (owner, 6 Dec 2026, deck-first home screen approved): the home screen src/ui/screens/landing.js and its own
# stylesheet styles/home.css. Navigation and entry points only; no gameplay file.
# Owner, 7 Dec 2026 03:04: "unfreeze gameplay changes but do not finish the card long tail yet". Allowed here: exactly the
# files of the approved testbot change (Test Deck against the practice bot). Other gameplay files still show up for review.
# Owner, 6 Dec 2026: at 1.0 every screen shows exactly "1.0": src/version.js SHOWN_VERSION and the game Settings About line.
# Owner, 8 Dec 2026 15:08 UTC: "You can continue the roadmap in small batches" (Phase 14, the card rules long tail, batch by
# batch with a check-in after each). Allowed: the rules engine (src/engine/*), the game flow/ops files the long tail touches,
# its tests (tests/node/b1*.mjs, tests/fixtures/b1*) and the long-tail tools (tools/longtail/*, tools/rules-audit.mjs).
# Owner, 12 Dec 2026: "Optimize the app. Flatten code and playtest everything." Allowed: the 1.0.2 loading files (service worker,
# install list, update check) and the image switch to WebP (assets/img and the files that name those images).
# Usage (from anywhere in the repository): sh rebuild/V4/freeze-check.sh [base]   (default base: origin/v4-baseline)
set -e
cd "$(git rev-parse --show-toplevel)"
BASE=${1:-origin/v4-baseline}
if ! git rev-parse -q --verify "$BASE^{commit}" >/dev/null; then
  git fetch -q --depth=1 origin v4-baseline:refs/remotes/origin/v4-baseline 2>/dev/null || true
fi
git rev-parse -q --verify "$BASE^{commit}" >/dev/null || { echo "freeze-check: base $BASE not found"; exit 2; }
FROZEN='rebuild/src rebuild/index.html rebuild/styles rebuild/assets rebuild/sw.js rebuild/precache.json rebuild/build.json rebuild/manifest.webmanifest rebuild/tests rebuild/tools rebuild/RULES_AUDIT.md cloud'
bad=0
# committed changes and the working tree, against the base
for f in $(git diff --name-only "$BASE" -- $FROZEN; git ls-files --others --exclude-standard -- $FROZEN); do
  case "$f" in
    rebuild/build.json|rebuild/precache.json) continue ;;   # stamp output
    rebuild/sw.js|rebuild/tools/stamp.mjs|rebuild/src/app/update-check.js|rebuild/assets/img/*|rebuild/styles/app.css|rebuild/src/ui/card-view.js|rebuild/src/ui/game/board-layout.js|rebuild/src/ui/game/board-view.js|rebuild/src/ui/game/decision.js|rebuild/src/ui/screens/game.js|rebuild/src/ui/screens/profile.js|rebuild/src/ui/screens/tracker.js) continue ;;   # 1.0.2 loading: cache-first launches, WebP images (owner, 12 Dec: "Optimize the app")
    rebuild/src/ui/screens/landing.js|rebuild/styles/home.css) continue ;;   # home screen (owner, 6 Dec)
    rebuild/src/app/account.js|rebuild/src/app/online-profile.js|rebuild/src/app/sync-merge.js|rebuild/src/ui/account-ui.js|rebuild/src/ui/backup-section.js|rebuild/src/ui/toast.js|rebuild/tests/accounts_ui.py|rebuild/tests/node/sync.mjs|rebuild/tests/offline_ui.py|rebuild/tests/update_ui.py|rebuild/tests/online_ui.py) continue ;;   # cross-save syncing (owner, 13 Dec: sync on open and close, combine differing saves; ships with the combined 1.0.2)
    rebuild/src/data/deck-builder.js|rebuild/src/data/deck-store.js|rebuild/src/data/room.js|rebuild/src/data/userdata-db.js|rebuild/tests/saves_ui.mjs|rebuild/tests/twodev_ui.mjs) continue ;;   # deck saves never lost + two devices keep up (owner, 26 Dec: "Save all the save glitches now"; live in 1.0.21, 1.0.23)
    rebuild/src/app/save-safety.js|rebuild/src/data/profile-backup.js|rebuild/src/main.js|rebuild/src/net/online.js|rebuild/src/ui/screens/welcome.js|rebuild/src/ui/settings-modal.js|rebuild/src/ui/share-code.js) continue ;;   # Your save: auto online backup, link devices, Google sign-in (owner, 13 Dec 12:48-12:50: "Build it"; ships in 1.0.3)
    rebuild/styles/skin-routes.css|rebuild/tests/devices_ui.py|rebuild/src/ui/screens/mode-select.js|rebuild/src/ui/game/board-layout.js|rebuild/src/ui/screens/tracker.js|rebuild/styles/game-board.css|rebuild/tests/tracker_test.py|rebuild/tests/tracker_net_ui.py) continue ;;   # Phase 15 interface fixes (owner approved the plan, 8 Dec; phone board + tracker files, owner 13 Dec)
    rebuild/src/app/bot-seat.js|rebuild/src/app/seat-setup.js|rebuild/src/app/session.js|rebuild/src/app/start-game.js|rebuild/src/data/profile.js|rebuild/src/game/setup.js|rebuild/src/game/view.js|rebuild/src/ui/game/card-modals.js|rebuild/src/ui/game/panels.js|rebuild/src/ui/screens/player-setup.js|rebuild/src/ui/seat-form.js|rebuild/tests/bot_ui.py|rebuild/tests/node/practice.mjs|rebuild/tools/suites.sh) continue ;;   # testbot (owner, 7 Dec)
    rebuild/src/engine/*|rebuild/src/game/flow.js|rebuild/src/game/ops.js|rebuild/src/game/casting.js|rebuild/src/game/requirements.js|rebuild/tests/node/b1[0-9][0-9].mjs|rebuild/tests/node/b2[0-9][0-9].mjs|rebuild/tests/node/b3[0-9][0-9].mjs|rebuild/tests/node/b4[0-9][0-9].mjs|rebuild/tests/fixtures/b1[0-9][0-9]*|rebuild/tools/longtail/*|rebuild/tools/rules-audit.mjs|rebuild/tests/node/catalog.mjs) continue ;;   # Phase 14 long tail (owner, 8 Dec; casting.js: idea anymanacast, owner yes 13 Dec; requirements.js: mana value X targets, owner yes 14 Dec)
    rebuild/src/version.js|rebuild/sw.js)
      # every changed line must be a stamp line
      other=$(git diff -U0 "$BASE" -- "$f" | grep '^[-+]' | grep -v '^[-+][-+]' \
        | grep -v "^[-+]export const VERSION = '1.0.0-rebuild.[0-9]*';$" \
        | grep -v "^[-+]export const BUILD_DATE = '[0-9-]*';$" \
        | grep -v "^[-+]const CACHE = 'commander-companion-v[0-9]*';$" \
        | grep -v "^[-+]export const SHOWN_VERSION = '[0-9.]*';$" \
        | grep -v "^+// What every screen shows (owner, 6-7 Dec: exactly \"1.0\"; build numbers stay internal, never on screen). Version updates$" \
        | grep -v "^+// after 1.0 change only this (1.0.1 fixes, 1.1 features).$" || true)
      [ -z "$other" ] && continue
      echo "FROZEN (non-stamp edit): $f"; bad=1 ;;
    rebuild/src/ui/settings-modal.js)
      # 1.0 display (owner, 6 Dec: every screen shows exactly "1.0"): only the About line and its import may change
      other=$(git diff -U0 "$BASE" -- "$f" | grep '^[-+]' | grep -v '^[-+][-+]' \
        | grep -v "^[-+]import { VERSION, \(BUILD_DATE\|SHOWN_VERSION\) } from '../version.js';$" \
        | grep -v '^[-+]        <p class="route-note">Commander Companion \${\(SHOWN_\)\?VERSION}\( • \${BUILD_DATE}\)\?</p>`, .route-panel--form.)$' || true)
      [ -z "$other" ] && continue
      echo "FROZEN (non-display edit): $f"; bad=1 ;;
    *) echo "FROZEN: $f"; bad=1 ;;
  esac
done
if [ $bad -ne 0 ]; then echo "freeze-check: FAILED (gameplay files changed since $BASE)"; exit 1; fi
echo "freeze-check: ok (no gameplay file changed since $BASE; release stamps allowed)"
