# Deck Builder optimisation plan (ROADMAP 99: speed and clean-up, every result identical)

Measured on Build 123 (branch wt/opt-plan, bundles build 225), 28 Nov 2026. Nothing in the app was changed; this folder adds
tools only: `tools/opt-equiv.js` (equivalence harness), `tools/prof-top.js` (profile summary), `tools/tests/suite/opt-prof-ui.mjs`
(browser timings).

## 1. Equivalence harness

    sh tools/tests/suite/setup.sh /home/user/dc-runs/<name>        # test layout (once per work folder; ~180 MB, delete when done)
    node tools/opt-equiv.js run base.json  --suite <name>/proto/tests --cand <name>/proto/candidate     # baseline, before any change
    node tools/opt-equiv.js run new.json   --suite <name>/proto/tests --cand <name>/proto/candidate     # after a change (copy engine/ ui/ files.json in first)
    node tools/opt-equiv.js cmp base.json new.json                 # exit 0 = identical; prints every differing path (40 per task)

- `--cand` is the app folder whose files.json lists the engine files (a setup.sh `proto/candidate`, or `rebuild/deck` itself: the harness
  loads the readable engine files, not the bundles). `--suite` defaults to the newest `/home/user/dc-runs/*/proto/tests`.
- 21 tasks: 10 precons (`deck:`), the 5 workbook decks from tests/workbook.json (`wb:`), 6 generated decks (`gen:` Doom, Ghalta,
  Giada at Apex and Mid, with the strength finish the page runs after genDeck). `--only deck:doom,gen:` filters by substring,
  `--sections score,upgrades,fix,play` and `--gen 0` shorten a run, `--jobs N` (default 3 worker processes), `--partial` in cmp
  ignores tasks missing from one side. A full run takes about 3.5 minutes at 3 jobs (9 CPU-minutes); one deck alone about 37 s.
- Recorded per deck: **score** (evaluateDeck: total, exact, cmp, parts, contrib, raw, why, qShow; strengthPower; Apex/Mid/Budget
  reference scores from strRefParts/refScores; the Apex reference itself; analyze summary), **upgrades** (the page's whole pipeline:
  upgradePaths, scoreCheck, stickTheme, strengthPaths, then the Highest-score search poolScout/poolQueue/poolApply/poolPromote,
  with every row, tier pick, chip value dScore/gain/sGain/bar, alternatives, why/cutWhy, package check, counts, costs, confDrop,
  scored), **fix** (ramp/draw/removal/wipe/curve/wins through the power bar as ui/upgrades.js builds them, Lands swaps and Mana
  adds measured with fresh games, landFixPlans/rampFixPlans), **play** (simulate(d,300,7) and practiceGames(d,40,7): full hash
  plus the headline numbers).
- Tolerance: **none needed, exact.** The engine uses no Math.random (practice games are keyed), so two runs of one build are
  byte-identical, also across `--jobs` (checked: jobs 1 vs 3 identical). Dropped from the comparison: timings (`*Ms`) and the lazy
  caches the engine hangs on shared card objects (`_fin`, `_ft`, `_ix`, `_mt`: they depend on what ran earlier in the process, a
  real source of false diffs). `--tol 1e-9` exists for a deliberately float-reordering change; say so in the commit if used.
- Not covered (use `sh tools/tests/suite/run.sh quick|full` and suites.sh as before): page rendering, helper-core batching
  (work.js; the harness runs the same measureBatch in one process, which is what the helpers run), the Fix window's landRank swap
  order (ui/cards.js), localStorage caches.
- Baseline of Build 123 is kept at `/home/user/dc-runs/optplan/base.json` (3.7 MB, valid only for this build's engine; to compare a
  later change take a fresh baseline from the unchanged tree first).

## 2. Baseline timings (Node, one core per task; 4 cores, 3 jobs)

Per deck, average of the 15 decks (single-job time for Doom Prevails in brackets):

| Step | s per deck | Note |
|---|---|---|
| apexRef (Apex reference build, designed once) | 1.6 (9.1) | the page saves it in localStorage; cold decks only |
| evaluateDeck (deck score) | 1.4 | 300 practice games |
| upgradePaths | 0.5 | |
| scoreCheck | 4.9 (5.7) | of which the kept-pick re-check (`fresh` batch) 3.1 s on Doom: 25 full evaluateDecks at 125 ms; the 300 `swap` measurements 2.2 s |
| stickTheme + strengthPaths | 0.8 | |
| Highest-score search (pool) | 14.1 (16.0) | 38% of everything; the page spreads it across helper cores |
| Fix menus | 2.6 | |
| practice summaries | 0.03 | cached |
| **whole Upgrades path + fix** | **about 25 (37 incl. apexRef)** | |
| Generate Apex / Mid (genDeck + strFinish) | 19.6 / 18.0 Giada, 48.7 Mid Doom, 36 Apex Doom, 9 to 17 Ghalta | |

Browser (Playwright Chromium, 4x CPU slowdown, helper cores on, Doom Prevails; `opt-prof-ui.mjs`; 1x in brackets):
deck score + power bar 5.5 s (0.02) after the Apex reference 6.4 to 8.4 s (1.5, first use only); Upgrades list checked 4.9 s
(1.4); Highest-score search done 5.0 s (3.8); a swap, new list 2.6 s (0.6); Fix: Ramp 8.4 s on first use (1.6), Draw 1.8 (0.14),
Removal 2.6 (0.44), Curve 0.3 (0.1), Mana 2.6 (1.7); Generate Apex 11 s (10.4), Mid 10 s (9.0); Build stats tab render 0.1 s.
"Open deck" (65 to 77 s at 4x) and "Analyze" (8.7 s at 4x, 0.1 s at 1x) are dominated by the mocked network (aborted routes and
loadEdh/loadThemes retries), not engine CPU: do not optimise those from these numbers. Generation barely speeds up with helper
cores, so it is the heaviest wait a user sees.

## 3. Top 10 hotspots

Profile: `node --cpu-prof` of the harness (Doom + Giada + workbook Avengers upgrade paths and two generated decks, 157 s) and of a
Mid generation and an upgrade path alone. Summarise with `node tools/prof-top.js <file.cpuprofile> 40`. Shares are of engine CPU.

| # | Hotspot | Where | Share | Idea (result unchanged) | Est. gain |
|---|---|---|---|---|---|
| 1 | The Apex/random reference decks scored again for `qShow` (the shown Card quality) | score.js:575 `as`, in evaluateDeck 563-585 | 24% of the mix; 42% of a generation; 12% of an upgrade path | qShow is display only (UP.qEff 0; read at ui/cards.js:1061, ui/upgrades.js:2419, 2475). Compute it lazily (enumerable getter on the result) so swapScore2, the generator and the pool search never pay for it; it is cached per land list (`AR.eff.sig`) but every land change misses | gen -35%, upgrades -10% |
| 2 | Paired shuffle: `pkey` string hashing per card copy, per game, per shuffle, plus array-of-pairs sort | practice.js:227 pkey (9.9% self), 264 shuffle, 272 | 14% incl. + GC 4.8% | the key of (seed, game, pass, card name, copy) never changes between a deck and its swapped deck: cache the 32-bit hash per name and the float per (seed, g, pass, i) (Float64Array per name), sort indices of a typed array | -12 to 15% |
| 3 | Swap measurements re-play all 300 games for a one-card change | practice.js simulate0 (31% incl.), upgrades.js:728 swapScore2 (57% incl.) | 31% | (a) hoist per-card `simCard`/`payable`/`costOf` resolution out of the game loop (practice.js:147, 355, 360: 3.5+2.4+3.5 s self); (b) phase 2, needs a design review: record per game whether the cut/added card was ever drawn or searched, and reuse the base game's result when neither was (keys are paired, so the rest of the order is identical) | (a) -4 to 5%, (b) -15 to 25% |
| 4 | `roleNeeds` cache thrashes: score.js:366-376 flips `UP.rdef` 0 to 1 around the call and the cache (library.js:763) is keyed on `rdef`, so analyze and evaluateDeck evict each other and the EDHREC map is walked twice per evaluation | library.js:761-778 (callback at 766 is 3% self) | 4% | keep one cache slot per rdef value (the value is the same function of the same inputs) | -4% |
| 5 | Deck-wide recomputation for every one-card swap: `analyze` (ctxOf, detectStrategy, matchAim, tags) | library.js:871, 685, 498, 424 | 10% incl. | memoise the pieces that depend only on (commander, themes, EDH) per deck context, and per-card results per context key; invalidate on d.cards change as PLANC does | -6 to 8% |
| 6 | Synergy and chain reading per swap: `planOf` rebuilds all rows and re-tests every card against 8 chain regexes; `chainSide`, `chainSyn` | plans.js:66, 56, 162; score.js:314 synOf (11% incl.) | 9% | cache each card's (E,P) weights per chain once (pure of the card), sum per deck in the same order; memo `chainSyn(d, c)` per (plan key, card) | -6% |
| 7 | `qualVal`/`spellMean`/`baseScore` recomputed for every unchanged card of every swapped deck | score.js:84-110, upgrades.js:154 (13% incl.), 392 | 10 to 13% | per-card value memo keyed by (card, ctx signature); a swap changes one card and at most the ctx | -8% |
| 8 | Kept-pick re-check (the 1.3 s per deck): every kept swap below `UP.confMax` is a full evaluateDeck on its own paired games | upgrades.js:1519-1560 (scoreCheckG), measureBatch kind `fresh` 790 | 55% of scoreCheck (3.1 of 5.6 s on Doom) | share `fresh[0]` (the deck) work with the others (hotspots 1, 4 to 7 shrink it), replace `JSON.parse(JSON.stringify(b.d))` by a copy of the cards array, evaluate only the games-dependent parts via the paired path; skipping swaps by a larger confMax would change results (owner decision) | -40 to 50% of the re-check |
| 9 | Generator candidate loop: `recommend` -> `baseScore` for every slot and tier; `apexRef0` designs the whole Apex build (7.4 s per cold deck) | generator.js:408 buildPlanG (16 to 31% incl.), 1437 fillDeck, upgrades.js:351 recommend (15%) | 15 to 30% of generation | memo baseScore per (card, ctx) across the three tiers and the polish rounds (same memo as 7); in `polishDeckG` evaluate with lazy qShow (1) | gen -15% |
| 10 | Small and constant-factor: `norm` (library.js:10, 1.8% self), `tags` first-call reading (library.js:233), `find`, `isBasic` regex, `JSON.stringify(UP)` (195 keys) on every `simulate()` call (practice.js:213), deep clones `JSON.parse(JSON.stringify(d))` in measureBatch and swap loops | library.js, practice.js | 5% | memo `norm` in a Map, UP version counter instead of stringify, clone only `cards` | -3 to 4% |

Combined estimate: not additive (shares overlap), about -45 to 55% engine CPU for the upgrade path, about -55 to 65% for a
generation; the re-check's 1.3 s should drop to about 0.6 s with (1), (4) to (7) alone. The Highest-score search (38% of CPU) is
only sped up through the same per-measurement costs: pruning candidates would change results and needs the owner.

## 4. Clean-up candidates (nothing removed yet)

195 `UP` keys (engine/upgrades.js:2102-2324).

- **Never read (33 keys, 33 lines):** jmu, jn, jk, cb, ck, lt, wa, wo, pbDyn, pk, lslack, lfast, inflate, pb, pc, preMin, wi, ws, wf, wd,
  wk, T, m, fn, pool, extra, prior, fitMin, wfThin, mThin, fitMinThin, extraThin, curve.
- **Off, with dead branches (about 300 lines):** conf + confT (the pre-paired confirm; upgrades.js:1519-1560, 43+4 lines, superseded by
  paired), apexMax (upgrades.js:1323-1335, 51), polishSlot (generator.js:910-1326, 32), rankPick (upgrades.js:1156-1195, 22), agM,
  agMB, agRes, agBy, agPop (strength.js:757-1075, about 35), optW (14), syn (12), xPlan (12), newTh (13), qEff (8), sPick (8), qSpd/qInt (4),
  synMode (8), rdef (9, but see hotspot 4: remove the cache flip with it), looseAll (6), polP (4), midOpen/budOpen (6), strLands (4),
  strAim (2), tsMid, pwMid, gv, gc3 (1 each). Line counts are the guarded statements counted by `tools/opt-static/dead.js <keys>`
  (upper bounds; read before cutting).
- **Permanently on, else branches dead:** v2 (4 sites), v2sim (14, 8 negative), oneM (32, 7), oneRef, fixRef, paired (7; the
  non-paired `rnd` shuffle path in practice.js:278-282 and `conf`), planFix (14, 6), planList, chainGen (12), lfix (7, 5), rs (7, 5),
  bs, str (20), strKeep*, strPips, strManaGuard and about 25 single-site flags (kw, nmh, thA, tl, lf, spare, rank, trim, sjx, weak,
  mb, roleT, theme, pool2, staples, aimText, roles2, tierPolish, cbec, ctok, ttok, altar, costR, msrc, fx, reF ...). Estimate 150 to
  250 lines once each `if (!UP.x)` / ternary is folded. Caution: the sweep tools under tools/tests/suite and the dc-runs scripts set
  `UP='{"key":..}'` for experiments; removing a key silently ends such an experiment (grep them first).
- **Unused functions (6, 103 lines):** ui/upgrades.js tmLabels (2593, 32), kindBar (1090, 22), sortBar (1072, 18), viewBar (944, 14);
  ui/storage.js wkRestart (897, 14; tests call it); engine/generator.js polishDeck (907, 3; tests call it). Script:
  `tools/opt-static/static.js` (names appearing once in the app sources; check html strings and tests before deleting).
- **Duplicate code:** `jscpd` finds 221 duplicated lines, all inside engine/practice.js: `simulate0` (234) and `practiceGames` (502)
  share about 230 lines of game loop (clones at 625/342 78 lines, 702/418 40, 590/310 23 ...). One shared core with the paired
  and plain flavours as parameters removes about 220 lines. (jscpd covered only 9 files; other files were not scanned.)
- Total: about 650 to 850 lines (of 30,000), and the `UP` object shrinks by roughly 60 to 100 keys.

## 5. Work packages (disjoint files; run each against the harness, merge one by one, full suites once at the end)

Rules: each agent works in its own worktree off the same Build 123 commit, takes its own `base.json` first (or reuses the stored
one), commits when `cmp` says IDENTICAL on all 21 tasks plus `sh tools/tests/suite/run.sh quick`. **Flag removal:** a package removes dead
branches in its own files but leaves the `UP` entry; the `UP` object in upgrades.js is cut last by one agent after all merges
(entries with no remaining reader; check with `tools/opt-static/up.js`).

| Package | Files | Work | Expected gain | Risk |
|---|---|---|---|---|
| **A: practice games** | engine/practice.js (836 lines) | hotspots 2, 3a, `JSON.stringify(UP)` in simulate; merge simulate0/practiceGames (-220 lines); drop non-paired shuffle. Phase 2 (hotspot 3b, footprint reuse) only after A1 passes, own review | -17 to 20% CPU (phase 2 another -15 to 25%); -220 lines | low (phase 1), high (phase 2) |
| **B: score and plans** | engine/score.js, engine/plans.js, engine/functions.js, engine/core.js | hotspots 1 (lazy qShow getter, no caller changes), 6, 7 (qualVal/spellMean memo); remove qEff, qSpd, qInt, syn, synMode, rdef-flip leftovers | gen -35%, upgrades -20% (largest single package); about -60 lines | low |
| **C: library and reading** | engine/library.js, engine/reading.js, engine/mana.js, engine/rules.js | hotspots 4, 5, 10 (norm/find/tags/analyze memo); dead: newTh, xPlan, rdef, nmh, roleT, v2, costR, fx ... | -10 to 12% CPU; about -50 lines | low to medium (memo invalidation: test with edge.js) |
| **D: upgrades, generator, strength, UI** | engine/upgrades.js, engine/generator.js, engine/strength.js, ui/*.js | hotspots 8, 9, baseScore memo; scoreCheckG re-check cleanup (-1.3 s to about 0.6 s); delete conf/confT/apexMax/rankPick/polishSlot/ag* branches; the 6 unused functions | -10 to 15% CPU, the re-check halved; about -350 lines | medium (upgrades.js is 3,250 lines; many switches) |

Order: B and A first and in parallel (largest gains, independent), then C, then D (it benefits from B's memo), then one clean-up
pass for the `UP` object and the final full suite (`suites.sh`, device checks emulated per the 28 Nov rule). Gains on a package are
re-measured with `run` (timings in `.timings`) and `cmp` prints the cpu-time change. Up to four agents at once, but note the
harness itself uses 3 cores: run one harness at a time per machine, or `--jobs 1`.

Open points for the owner (they would change results, so not in these packages): pruning the Highest-score search candidates,
raising `UP.confMax` to skip more re-checks, dropping the Apex reference's cold design from first open.

## Result (28 Nov, packages A-E)

- **A** practice.js: simulate0/practiceGames merged into one game core, JSON.stringify(UP) out of simulate, non-paired shuffle dropped.
- **B** score/plans/functions/core: lazy `qShow` getter, chain weights, qualVal/spellMean memo, dead qEff/qSpd/qInt/syn/synMode.
- **C** library/reading/mana/rules: roleNeeds cache per `UP.rdef`, landfall test cached per card, nmh/costR/fx/roleT/xPlan folded.
- **D** upgrades/generator/strength/UI: baseScore memo (per card, keyed on play-rate weights and apex flag), dead branches
  (conf/confT, apexMax, rankPick, polishSlot, ag*, polP, mid/budOpen, ...) and unused UI functions removed.
- **E** clean-up: 27 `UP` keys with no reader and no tool setting them removed (optW optN optMin polP polG midOpen budOpen tsMid pwMid
  costR conf confT gc3 nmh apexMax rankPick strPips agM agMB agBy agRes strLands polishSlot looseAll gv fx roleT); unused `payable`
  in practice.js removed. Kept although unread by name: keys read through the `K = UP` alias (jmu, jn, jk, cb, ck, lt, wa, wo ...) and
  wi, m, mThin (accept.js) and wf (bench.js example). reading.js, mana.js, rules.js: nothing clearly unreachable.
- Lines: 350 added, 721 removed over all files (source only: see `git diff --stat 1e58186 -- . ':!*.min.js'`).
- Harness (21 tasks, 3 jobs): total CPU 556 s (Build 123) -> 364 s (-34.6%); wall 201 s -> 131 s. All 21 tasks IDENTICAL to base.json.
- Caveat found: `wb:wakanda-forever` differs when it runs in the same worker after `deck:wakanda-forever` (state carried between decks of
  one commander: apexRef/eff cache). Already so on Build 123 (92 diffs vs a fresh run); with the lazy qShow the carried values differ
  slightly (qShow.pct 85 -> 84, apexR.eff.floor). Fresh runs are identical. Not changed (would alter results); worth a look.
