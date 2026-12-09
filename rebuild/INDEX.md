# Where things are (read this instead of skimming)

Line numbers drift; grep the function name (`grep -n "^function name" file`), then `sed -n a,bp` only what you need.

## Docs (logs: read one section, never the whole file)
| Need | Where |
|---|---|
| Owner's rules | HANDOFF.md §2 |
| Live build line | HANDOFF.md line 11; PROGRESS.md "Live build" |
| Architecture (game) | HANDOFF.md §3 |
| Open work | ROADMAP.md (sections 1-8; 7e-7f = latest owner reports) |
| Game test list | HANDOFF.md §6 |
| Deck Builder tests | deck/tools/tests/suite/README.md, check.sh |
| Optimisation (ROADMAP 99): plan, equivalence harness, profile tools | deck/tools/OPT_PLAN.md; deck/tools/opt-equiv.js (run / cmp), prof-top.js, opt-static/, tests/suite/opt-prof-ui.mjs; Result section at the end of OPT_PLAN.md (A-E done, -35% CPU) |
| Which suites a batch needs (and runs them) | tools/suites.sh [base] plan\|run |
| Release steps | `.claude/skills/release/SKILL.md` |

## Deck Builder (`deck/`; sources in engine/ and ui/, bundled by `sh deck/tools/build.sh` into app.min.js / engine.min.js)
| Topic | File · function |
|---|---|
| Deck score (synergy, balance, quality, routes, mana) | engine/score.js · evaluateDeck (EV_W weights; `opt.str` = strength version) |
| Smarter deck score 6.1 (UP.sPow power floor, UP.sSpd mana speed, UP.sInt answer cost; score's reading only unless UP.sPick; UP.qSpd/qInt plain score, off) | engine/strength.js · strValue (5th arg sc), strSpeed, strTempo; score.js qualVal; sweep tools in /home/user/dc-runs/score61/proto/tests/s61 (sweep.sh, sum.js) |
| Reference Apex/Mid/Budget builds (engine) | engine/score.js · apexRef, refScores; ui/upgrades.js · apexFor |
| Score shown on the page | ui/upgrades.js · evalFor |
| Card strength, power, strength builds | engine/strength.js · strengthRef, strBuild, strPicks, strengthPower, strengthPaths, strFinish (branch team/apex2) |
| Power bar benchmark fixed until Regenerate (UP.fixRef) / one measure for upgrades (UP.oneM 1 check, 2 score ranks) | engine/strength.js · strBasis (d.refPin), strChecked + strBasisSim (UP.oneRef: references built with the one measure), barGainFn, barRecheck, strengthPaths (one-measure pass), strFinish; ui/library.js · refPinFor / refUnpin (PIN_SWAP, keepRecs, carryRecs); ui/upgrades.js · upGainFn / powGain (chips, Fix, alternatives), cards.js (card window); tests UI-FIXREF-01, UI-ONEM-01; "Apex = biggest gain" switch UP.oneBest (3 on: Apex best, Mid/Budget lift; strengthPaths BEST/LIFT/APEX3, barRecheck), probe /home/user/dc-runs/tiers/proto/tests/om/tiers.js; probes /home/user/dc-runs/onemeasure/proto/tests/om (lower.js, drifts.sh, sweep.sh); paired practice games (UP.paired): practice.js simulate0/pkey, probes copied to /home/user/dc-runs/paired/proto/tests/om |
| Strength settings | engine/upgrades.js `UP = {…}` (str*, lfix …) |
| Practice games (mana part) | engine/practice.js · simulate (screw = <4 lands on turn 5) |
| Generator | engine/generator.js · buildPlan, genDeck, manaPlan (KARSTEN pips), validateDeck; ui/storage.js · genRun, genPrefetch |
| Generate button | ui/events.js case 'gen-go' → ui/upgrades.js · startPlan |
| Upgrade list | engine/upgrades.js · upgradePaths, tierPick; ui/library.js · recsFor; kept after a swap: ui/library.js · keepRecs / keepRecsAny / carryRecs (every swap button; test UI-SWAP-01); page: ui/deck.js (PV rows, sheets) |
| Upgrades tab number | ui/views.js · upCardCount |
| Fix menus / land rule | engine/mana.js · fixSwaps, landCovers; engine/upgrades.js · landColors |
| Card reading (roles, tags); roles both ways (UP.roles2, owner 28 Nov option B: misses added, over-reads dropped; awaiting approval) | engine/reading.js · roles2Fix (called last in library.js tags); tools/readers-report.md; diff tool /home/user/dc-runs/roles (dump.mjs, diff.sh) |
| Game plan chains (6b) | engine/plans.js · planFacts, CHAINS, planOf, chainFit, chainWhy; table plan-facts.js from tools/plan-facts.mjs (run by tools/build.sh); read-out ui/deck.js · chainsHtml; check tools/tests/suite/plancheck.js + plans/LABELS.md; plans list (UP.planList): plans.js planList/planAim, reading.js buildThemes, matchAim/aimLabel 'plan:' aims, UI ui/cards.js openAnalysis + ui/views.js openMechList, test UI-PLANS-01, bench AIMS=thin; upgrade value (UP.chain): plans.js chainBonus, read in strength.js strValue; score synergy (UP.chainSyn): plans.js chainSyn, read in score.js evaluateDeck; synergy cap (UP.synCap, UP.synPlan/synMode): plans.js chainFull, score.js evaluateDeck synPe; generator (UP.chainGen): plans.js chainCutOk/chainThin, read in generator.js buildPlanG (cuts, thin-side fill, alt), polishDeckG and strength.js strFinish |
| Decklist rows, names, pictures | ui/views.js · listRows, printedName; ui/base.js · shownPrint, pidOf, artFor, ensureTheme |
| Page redraw | ui/cards.js · render |
| EDHREC data (one shared slot `EDH`) | ui/base.js · loadEdh, loadThemes, ensureEdh |
| Downloads (cards, prices, strength) | ui/storage.js · loadStrength, loadStrengthCmd, loadPrices |
| UI tests | deck/tools/tests/suite/ui-test.mjs (`if (RUN('UI-…'))` blocks), ui-test.groups.json |

## Game app (`src/`; another chat works the rules long tail)
| Topic | Where |
|---|---|
| Rules text compiler | src/engine/effects.js · compileEffectText; effects-catalog.js, effects-b49.js |
| Triggers | src/engine/triggers.js, triggers-catalog.js, trigger-subject.js |
| Game flow, ops, legality | src/game/flow.js, ops.js, legal.js, casting.js |
| Playmats, dice, rewards (add a mat or die: one entry only; k-th locked one unlocks at 3k games / 3k wins, or at achievement level 3(2k-1) mats / 6k dice) | src/data/playmats.js (PALETTES), src/data/dice.js (ORDER), src/data/rewards.js; pop-up src/ui/reward-popup.js; test tests/node/rewards.mjs |
| Achievements (firsts, streaks, milestones; 1 achievement = 1 level; fields recorded in profile.js recordGame; Deck Builder firsts via deck/ui/companion.js ccMark) | src/data/achievements.js |
| Terms key (automation labels) | src/data/mechanics.js |
| Rules audit | tools/rules-audit.mjs <scryfall.json> |
| Practice-match bot | src/game/bot.js, practice-match.js; bot seats in a game on one device (Test Deck vs a precon): src/app/bot-seat.js attachBots (session.js local role; seat.bot from seat-form "Played by"; Deck Builder ui/companion.js ccBotSeat); tests tests/node/practice.mjs, tests/bot_ui.py |
| Game screen layout | src/ui/screens/game.js (render; opponent seats oppRowHtml, controlsHtml) · src/ui/game/play-state.js (statusLight, playControls, seatLayout/rotateTo, phone log length; node tests in tests/node/game.mjs) · styles/game-play.css · player effects for the light: game/view.js row.effects |
| iPhone log column (owner's housing replaces the chassis' baked column; Stack/Undo/Board/Table wear the log command keys, pressed/disabled, per palette) | tools/skin-assets.py --log [frame folder] (writes log-housing / log-key-{l,r}-* and rebuilds chassis-phone.webp with LOG_ERASE cleared) -> assets/skin/<palette>/; vars --sk-log-*; styles/game-board.css `.gp-loghousing`, `.gp-tool--log-*`; layout board-layout.js phone `log.housing`, tools.* `logKey` |
| Node tests | tests/node/*.mjs |

## Scratch scripts (live-data measurements, not in the repo)
/home/user/dc-test/live/*.mjs: tourney-live (tournament match), score (old/new score), manaparts (practice-game mana), apex (power/rows),
tabcount. They serve a checkout with `python3 -m http.server <port>` from `rebuild/` and open `/deck/index.html`.

## Rules long tail (game engine; build 103: 22,630 of 32,300 cards automatic)
| Topic | Where |
|---|---|
| Status, batch log, sent-back list (94 by hand, start batch 3 with them) | PROGRESS.md "Where it stands", "Long tail, batch 2" / "Build 101" entries |
| Batch 1-2 wordings | src/engine/effects-b101.js · compileB101Clause, compileB101Sequence (hooked in effects-catalog.js after b49), applyB101, gatherB101 |
| Batch 4 wordings (build 110) | src/engine/effects-b110.js · compileB110Clause / compileB110Sequence / applyB110 / gatherB110 / parseConditionB110 (hooked in effects-catalog.js after b101; conditions in effects.js). Target descriptors (colours, non-X, tapped, without flying, limits set by the source's power): src/game/requirements.js descriptorFits / sourceLimitFits; untap locks and "for as long as … remains tapped": game/flow.js noUntapHolds, engine/combat.js pruneWhileTapped |
| Review fixes (batch 4 parts 6-8 and after) | Limits by graveyard/colours/X/counters removed: engine/effects.js limitOf, unenforceableLimit; game/requirements.js sourceLimitFits (source card filled in by gatherRequirements). Any player may activate: game/legal.js activationRules / abilityRows (foreign), game/ops.js runActivate (anyPlayer), engine/transactions.js payAbilityCosts, game/view.js. Gerrard (fromBattlefieldTurn in moveCard), colour-choice protection (b110-pick-color) in effects-b110.js |
| Batch 4 review additions (conditions, land types, colours) | Conditions for "If <condition>, X deals N damage": effects-b110.js parseConditionB110 / conditionHoldsB110 (monarch, counters put, left graveyard, event mana value/damage, Desert, snow …); tallies: triggers.js tallyTurn (countersPut, nonHandPlays), game.leftGraveyard; intervening if checked when a trigger goes on the stack: effects.js interveningIfFails, ops.js. Land types (CR 305.7): engine/overlay.js applyLandType (temporary effect kind 'land-type'), effects-b110.js b110-land-type, transactions.js resyncManaSource, game/attachments.js (Urborg-style statics, Auras). Colour changes b110-recolor; excess damage: damage effect excessTo; domain: combat.js selfScalingPt, casting.js countPhrase; Pay N life or {M}: rules.js costChoice, ops.js |
| Batch 4 sent-back fixes | Several-card library searches (up to X / exactly N / different names / not named, reveal, hand/battlefield/exile, opponent chooses): effects-b110.js compileManySearch, gatherB110 / applyB110 `b110-search-many`. "If <cond>, instead …" asks only the half that runs: effects-b49.js (onlyIf on requirements) and requirements.js. Entered/cast from library: effects.js `entered-from-library`, card.enteredFrom / castFromZone. Colour-conditional keyword statics (Scion of Draco): combat.js COLOUR_KEYWORDS. Mana tagged by source ("mana from a Treasure was spent"): transactions.js addMana tag / payMana spentTags / stackObject.manaFrom, effects-b110.js `b110-mana-from` |
| Batch 5B wordings (build 112) | src/engine/effects-b112.js · compileB112Clause / compileB112Sequence / applyB112 / gatherB112 / parseConditionB112 (hooked at the end of effects-b111.js; conditions in effects.js). Prepared: game/prepare.js (castable copy in exile, sba.js), Codie trigger in triggers.js. Day/night: game/daynight.js, engine/phase.js advanceTurn, transactions.js 'day-night-changed'. Harmonize: casting.js castModes/castOptions, ops.js runPlay. Cipher, Endure, Empower Jace, "your choice of" keyword picks, group pumps (massGroup), typed targets: effects-b112.js. Spells as targets ("target spell or creature/permanent"): requirements.js candidatesFor, effects.js bounce |
| Batch 7 conditional riders (build 113) | src/engine/effects-b113.js · parseConditionB113 / conditionHoldsB113 (hooked last in effects.js parseCondition / conditionHolds; the compiled card's name is read as "this permanent" through setSourceNameB113). Card descriptors ("creature card", "nonland permanent", "Human"): parseDescB113 / fitsTypeLineB113. "It" / "that creature": refCardB113 (revealed top, dig, last moved, target, event card; last-known type line in bindings.eventTypeLine). Tallies: triggers.js tallyTurn `left` (leaves-battlefield), `entered`, `died`; conditions with `iv: true` are checked when a trigger would go on the stack (effects.js interveningIfFails). Spell flags (cast from, mana spent): game.__resolvingFull / castInfoB113. Tests: tests/node/b113.mjs (each card in tests/fixtures/b113-cards.json played condition true vs false; UNVERIFIED lists the ones the driver could not settle) ; verified names: tools/longtail/behaviour-tested.txt (ledger evidence `behaviour-test`) |
| Phase 14 long-tail batch 1 (8 Dec, after 1.0) | src/engine/effects-b114.js · parseConditionB114 / conditionHoldsB114 (hooked after b113 in effects.js parseCondition / conditionHolds; "A and B" / "A or B" as b114-and / b114-or). Turn tallies: tallyB114 (called first in triggers.js tallyTurn) → game.b114Tally / prevB114Tally (crimes, cycled, scried, loyalty, tokens, discards, draws, dealtTo, lifeLost, sacrificed, toHand, counters …); game.prevTurnTally, game.combatNumber (phase.js / flow.js). "This way": every effect's events go to bindings.__log stamped with __fx (applyEffectsUnsafe / applyEffectsBody); counts parseCountB114 / countLogB114 (amount kind b114-log, also through parseCountB101), "that many" after an earlier instruction compileB114Sequence → set-x {b114-prev} (hooked at the end of effects-b112.js compileB112Sequence), excess damage excessB114 (damage events carry `lethal`). "Remove all KIND counters" → amount b114-counters-on (effects-catalog.js). "… instead" with a pronoun: effects.js insteadPron block. Triggers from the command zone / graveyard by their own "if this card is in …" or "return this card from your graveyard": triggers.js abilityZones / selfZoneWords. Tests: tests/node/b114.mjs |
| Phase 14 long-tail batch 2 (8 Dec) | src/engine/effects-b114.js · compilePermitB114 / applyPermitB114 ("you may play/cast that card … from among those cards", hooked first in effects.js compileSingleClauseRaw; post-check in compileEffectText: needs an exile before it, else the text is read again without it, NO_PERMIT_B114), compileExileUntilB114, compileRestBottomB114, compileMiscB114 (investigate / each draw that many, two mana of different colors (add-mana `distinct`), "put it on the bottom" b114-self-bottom), tap + stun merge in compileB114Sequence. Descend / Celebration: combat.js controllerCond + tools/rules-audit.mjs staticVerdict. "That many" re-check: triggers.js BATCH_TYPES (one-or-more discard / enter / graveyard triggers join the waiting trigger, event.amount counts), attackCountB114; ops.js counting costs set eventAmount; abilities.js analyzeDefinitionSupport marks noAmount (spell / cast / dies / step triggers reading a missing amount; rules-audit respects it). Tests: tests/node/b114.mjs |
| Phase 14 long-tail batch 3 (9 Dec) | src/engine/effects-b114.js · compileMoreB114 (hooked before compileMiscB114 in effects.js compileSingleClauseRaw): b114-move-counter / applyMoveCounterB114, b114-return-attached / applyReturnAttachedB114 (Dragon Auras), damage-each creatures:'blocking' via blockersOfB114, b114-random-return / applyRandomReturnB114; post-check: "it deals … blocking it" after another instruction is by hand. effects-catalog.js: parsePick moves "with power N or less" into the filter, cardFitsWords power/toughness and ", or" lists, dig optional graveyard / bottom picks and "If you don't put the card … put it into your hand" (rest), "exile that many cards from the top" impulse (yes-no for "you may"), twister `you`. "Becomes blocked" once per attacker: flow.js attackerAgain + triggers.js (also "equipped/enchanted creature becomes blocked"). Tests: tests/node/b114.mjs, catalog.mjs |
| Phase 14 long-tail batch 4 (9 Dec) | src/engine/effects-b114.js compileMoreB114: goad-each playerBind, b114-gy-move / applyGyMoveB114, b114-blockers-pump, b114-attacked-damage (attackedByB114; rewritten to a damage effect in effects.js applyEffectsUnsafe), damage to any target and itself, "Attach this Aura", b114-self-bottom `position` (moveCard numeric library position). effects.js: return-from-graveyard `attacking` (enterAttacking), filter `counters`, "You draw N cards, lose N life", "Exile all opponents' graveyards". amounts-b101.js "N minus the number of …". effects-b111.js named tokens (lower case, two colours) and "Destroy this … at the beginning of the next end step". effects-b112.js "Each other attacking creature …", "with counters on them". Twister draw 0. Tests: tests/node/b114.mjs |
| Amounts in card text | src/engine/amounts-b101.js |
| "where X is …", pronouns, "it" after a token | src/engine/effects.js · b101-per-player, COMPILE_DEPTH, __lastMade |
| Per-turn tallies | src/engine/triggers.js · tallyTurn |
| Forced/extra blocks, skipped turns | src/engine/rules.js; src/engine/phase.js |
| Batch tests | end of tests/node/catalog.mjs (447 checks) |
| Batch tools | tools/longtail/ (README): prep.mjs, audit.sh (8-15 min), cl.sh (group failures), sub.sh (named cards), p.mjs (one sentence), review.mjs / cardfx.mjs (newly passing cards) |

Rules: batches of 500, check in with the owner after each. Compare each audit with the previous one both ways and read every newly
passing card's compiled effects before counting it. Misread cards go back to by hand and must then be fixed. Don't run Playwright
alongside an audit (online_ui times out).
