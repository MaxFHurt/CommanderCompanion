---
name: release
description: Ship a tested build live (version bumps, stamp, notes, push main). Use only after the batch's suites (rebuild/tools/suites.sh) passed (owner, 14 Nov: push every build live once proven bug free, no separate yes).
---
Cadence (owner, 6 Dec 23:44: "from now on, one release a day maximum. not counting today. one test run a day."): from 7 Dec at
most ONE release a day and ONE full release test run a day; collect everything finished (gates passed) into that day's build.
Branch gates (v4reg/gate.sh) run on each branch before it merges (owner, 6 Dec: "Yes to both"); the build stops on a name clash.
0. Tests (owner, 13 Nov: batch builds of ~3-5 small items or one large one; test what the batch can break):
   `sh rebuild/tools/suites.sh origin/main plan` shows the suites the changed files need; `... run` runs them in the background.
   A batch touching `deck/engine/` or `src/engine/`/`src/game/` gets the full runs; to finish faster, split them over extra
   cloud sessions (create_session, same branch, one suite group each: Deck Builder `check.sh all live`; node suites + soak;
   browser suites) and collect the summaries.
1. `git fetch origin`; rebase/merge onto `origin/main` (never undo another session's work). Next numbers: `grep -o "rebuild\.[0-9]*" rebuild/src/version.js`, `cat rebuild/deck/version.json`.
2. `sh rebuild/deck/tools/tests/suite/release.sh <app N> <deck build> <deck version>` bumps src/version.js, sw.js cache, deck/index.html, deck/version.json, runs stamp.mjs and build.sh.
3. Notes (short): HANDOFF.md live line (line 11, prepend), PROGRESS.md "Live build" + a `### Build N` entry at the top of the Log
   (what changed, owner's words, tests with numbers), ROADMAP.md Done line (and mark the item done); add phone/iPad checks for anything visible to rebuild/DEVICE_CHECKS.md.
4. `sh rebuild/deck/tools/tests/suite/run.sh quick` on the stamped build, then commit "Build N live: …", push the branch,
   `git push origin HEAD:main`, and wait for https://maxfhurt.github.io/CommanderCompanion/rebuild/deck/version.json to show it
   (the cloud proxy may block github.io; then say the live check could not be made).
5. Project status page (owner, 6 Dec, idea "releasehook"; last step of every release, never skipped): in artifact
   da72abc7-3d4f-4a1b-b773-f50e98b2187d, `db_get status/current`, then `db_write` (ifVersion) live = {build, version, date,
   deckBuilder "<deck version> (build N)", note (one plain sentence), highlights (2-5 player-facing lines from the PROGRESS entry)}
   and next (the following build, or remove it); move every `phases/pNN` this build ships from "shipping" to "done"; update the
   release stream doc (`streams/phase02`). Field shapes: project memory status-artifacts.md.
6. What's new sheet (from Build 128): put a new entry at the top of `rebuild/whatsnew/notes.json` (id = VERSION in
   src/version.js, date, 2-4 plain player-facing sentences; from 1.0 on also "version"), before step 4's commit. A release with
   nothing a player would notice can skip it. See rebuild/whatsnew/README.md.
