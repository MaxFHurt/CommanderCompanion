# Commander Companion — the whole roadmap

Every change still open across the app, in one place (written 2 Nov 2026, updated 7 Nov: live build 1.0.0-rebuild.66, Deck
Builder 0.9.40 build 185). Each section lists its items in the suggested order. Details and history stay in the documents named at the end
of each item; this file is the list. Update it when an item is done (move it to "Done" at the bottom with its build).

**Owner's rules for all of it** (full list in HANDOFF.md section 2):
- Work in batches; stop every 500 newly automated cards to check in (owner, 12 Nov; was 100). Nothing is to be left resolved by hand (owner, 12 Nov).
- Live pushes need every suite to pass (node catalog, game, mechanics, smoke, tracker, forge-triggers; `soak.mjs 40` three
  times with 0 problems; every Playwright suite; the Deck Builder suite). Builds 53–64 went out with the owner's
  minimum-testing waiver: the full runs are owed (section 1).
- Release steps: bump `src/version.js`, `node tools/stamp.mjs`, bump the `sw.js` cache, HANDOFF live line, PROGRESS.md entry,
  push the branch, fast-forward `main`. `git fetch` and check `origin/main` first; never undo another session's work.
- Every choice a card gives a player is asked of that player.
- Nothing from the corrections report is fixed without the owner's approval.
- iOS work is on hold.

**Round of 7 Nov (owner: "fix everything except the 10k rulings left"), builds 68–72 — done:** every suite run and green
(Gisa and tracker tests fixed, seven Deck Builder tests updated, one real badge bug); Moraug, Kardur, copied-land mana, Dredge
for every drawing player, Echo/Cumulative upkeep action costs; the player toolbox (with the Worker deployed); hosted games
move between devices; owned and built-in precon printings; the card-data job merged with its schedule fixed; the reader
comparison over every card, the engine's reading filling the Deck Builder's gaps (64 cards, benchmark unchanged) and card
interactions in the card window; the stylesheet cleanup (pixel-identical); nine mechanics' glossary labels corrected.
**Still open:** the items below not marked done — chiefly the long tail and the card-by-card handoff (set aside by the owner),
the mechanics the glossary still marks manual (113, most rare: Connive and Forage are the common ones; Connive needs its
discard asked after the draw), practice games with bots (5.3), online-game privacy (4.2), and the owner's questions/approvals.

**Round of 7 Nov, part 2 (owner: "do them all"), build 75 — done:** Modular moves its counters when it dies (the
controller is asked, onto a target artifact creature); Companion (a deck's companion sits outside the game, {3}: put it in
hand as a special action, once; imported from a "Companion" section and set in the Deck Builder); voting (Will of the council,
Council's dilemma: every player asked in turn order); Suspect, Devour, Sunburst and Awaken. **Rare old mechanics** (banding,
haunt, cipher, assist, forecast, attractions) stay by hand: each needs its own rules work for a handful of cards.
**Online-game privacy — done, build 76 (owner: "pass turns to a player offline… but I cannot pay"):** new online games run
on a rules server, a Supabase Edge Function on the owner's free Supabase project (2 s CPU per request; one move takes about
35 ms cold). The game is dealt there and lives only there; each device sends its moves and gets only its own player's view,
so no device ever holds another player's hand or library. Seats have private keys (the server keeps their hashes); the
online profile carries them to the player's other devices; a device with only the code gets names, never a view. Moves
need a connection (offline moves are refused, not queued). Games made before build 76 carry on the old way on the Worker.
Tried first: the Cloudflare free plan (10 ms CPU) cut off heavier requests, so it was not safe to rely on.

---

## Order of work (owner, 13 Nov: "All judgement tools should come last on actual changes, right before the code
- **Owner, 22 Nov:** when only card corrections (card data, rules long tail, batch 6) are left, do NOT start them without consulting the owner first.
- **Owner, 23 Nov: "Stop all card work until the system is fixed."** All card work (verifier wt/verify1, long tail, batch 6) is paused until the Deck Builder scoring/swap system is fixed (one measure, fixed benchmark). Resume only when the owner says so.
- **Owner, 28 Nov:** "No more card updates for the game side right now. Finish every other task." Game-side card work (rules long tail, verifier, batch 6) stays paused; all other roadmap work continues.
- **Owner, 28 Nov:** no waiting on the owner for QA (they report problems); "check this" items (device checks, image speed, card reasons) are kept as a record in DEVICE_CHECKS.md, not listed as open work. Focus: finish the Deck Builder; game-side work off the short list.
- **Deck Builder finished (Build 124, 28 Nov):** every Deck Builder roadmap item done, including its code optimisation (deck/tools/OPT_PLAN.md). Remaining roadmap work is game-side (paused) and the game app's own optimisation.
- **Forge (owner, 22 Nov):** MTG Forge card scripts (GPL-3.0) are an OFFLINE check only: the clone and translator stay outside the repo (/home/user/dc-runs/forge); never commit or ship anything Forge-derived; only our own fixes go in. Each card batch compares our readings with Forge's to catch misreads.
optimization. That way we don't have to rework anything later due to new mechanics.")

1. **Features and screens** that are not judgement: 1.4 device checks, 4, 4b, 7, 7b, 7c, 7f.2.
2. **Card rules and mechanics**: section 2 (the long tail, the mechanics still by hand: Connive, Forage …).
3. **Judgement tools**, once the rules are complete: deck score, card strength and the power bar's marks, mana rules,
   upgrade reasons, Fix menu picks, generator picks, game-plan awareness (6, 6b, 7f.3, 7f.5, 5.1-5.2). Parked work for this
   step: `rebuild/wip/README.md`.
**Change (owner, 15 Nov):** quickest items first, with several agents on them: the parked judgement work (reasons, strongest decks) and plan-aware Fix picks were pulled forward alongside card rules batch 6; results still go to the owner before shipping.
**Final checks early (owner, 16 Nov):** when the roadmap is down to long-tail card fixes, run the device checklist and other final checks on everything except the card interactions in progress and what they can affect.
**Change (owner, 22 Nov):** all card data and card interactions (long tail, batch 6, rule wordings) go last; first finish every other roadmap item with several agents, then the card work, then every final test as stated (device checklist and full suites).
4. **Optimise all the code** (section 99), after everything else.

## 0. Priority 1: visual rebuild (owner, 15 Nov; handoff in rebuild/roadmap/) — live in Build 115 (7c done with it); iPhone log-column art live in Build 120; left: owner's device check, more achievements
Apply the supplied art to every screen (51 routes incl. Deck Builder), iPhone and iPad, per
`rebuild/roadmap/Commander-Companion-Claude-Integration-Handoff.md`. Owner's answers (15 Nov): keep portrait support (masters
cover landscape); 7c (landing art, enlarge small buttons) folds in; centre-opponent rotation, eight playmats, independent dice
are in scope: check what exists and flag gaps before coding; send iPhone+iPad screenshot pairs after theme+headers, after
gameplay, after each screen batch, full device pass at the end; card rules batch 6 held until this is integrated and tested.
Gap inventory: `rebuild/roadmap/visual-handoff/GAPS.md`.
Owner's answers to the gaps (15 Nov): no uploaded mats ("if we give players free choice to upload our upgrades mean nothing"):
eight built-in mats, Amethyst free, the other seven unlocked by the existing slot achievements (palettes.json order); one palette
for the whole app, set by the chosen playmat; status light green = healthy, yellow = temporary status, red = poison or harmful
lasting effects (replaces the handoff's always-amber light); separate Draw / Attack / next phase / End Turn jewels shown only
when legal, the suggested-action button goes. Assets: 17 ZIPs to upload to rebuild/roadmap/visual-handoff/.

## 1. Check first after the reset (owed from the minimum-testing week)

1. **(Done, build 68.)** **Run every suite once on the live build** (the full list above, plus `offline_ui.py`, `pair_ui.py`, and the Deck Builder
   suite: `sh tools/tests/suite/setup.sh <dir>` then `sh check.sh all live` from `<dir>/proto/tests`). Fix anything red before
   new work. Builds 53–64 ran only: node game/mechanics/smoke/catalog, `online_ui.py` (40), `game_ui.py`, the Deck Builder
   quick check, and the Deck Builder tests named in each build's log.
2. **(Done, build 68.)** **Deck Builder test UI-B145-01** (Gisa, no play data): fails with no theme pages loaded on build 171 and later; probably the
   `test-data` branch lacks the Zombie theme page. Add the page or fix the test.
3. **(Done, build 68.)** **`tracker_test.py` "no console errors"** fails only when the test machine has internet (Scryfall answers 404 for the
   test's made-up card). Make the test ignore that 404, so it passes either way.
4. **Real-device checks (owner's phone and iPad):**
   - Deck Builder on iPad: safe area (portrait, landscape, home-screen app), the one-line Upgrades page, Show all details,
     health badges (GC and green +; the Mana and Win routes + were not seen on screen), the Back button and swipe back, the
     card window leading with the row's swap (from a row and from the chosen Sheets tile).
   - Precon printings: load the Hatsune Miku precon (and reopen a Miku deck loaded before build 65): reskins should show
     their Miku art and names.
   - Card data: a fresh Deck Builder load should fill from the daily file in seconds (no "Downloading cards from Scryfall").
   - Profile sync between two linked devices: newer profile taken on open, "Continue your game?", Deck Builder edits sent
     when a deck is closed or the app is put away, the "saved from another device" choice.
   - QR pairing over a phone or iPad hotspot without internet; offline use after the first launch.
   - Hosted rooms between separate devices (games, Judge mode, Table Tracker); Card ID camera scan.
   - iPhone content inside the frame (builds 41–42); iPad home-screen black strip after re-adding the icon (iPadOS 26 WebKit
     bug 301108); whether Personal Hotspot works with no cell signal and Safari's local (mDNS) candidates over it.

## 2. Game rules engine (cards in play)

1. **The card long tail:** 28,202 of 32,309 on the 8 Dec card file, live in 1.0.16 (Phase 14 batches 70-106, 29 Dec-2 Jan (70-80 live in 1.0.42), fourth pass finished, fifth pass finished, sixth started, about 1,550 more, library searches fixed, attack taxes (Ghostly Prison, Propaganda) built, false indestructible fixed, plural "target creatures you control" picks fixed, type lords ("Other Goblins you control get +1/+1") fixed, control Auras (Control Magic …) and false flying (every Reach creature) fixed, conditional flash fixed, token mana and chosen-colour protection fixed, conditional "can't be countered" and chosen-type anthems fixed, loyalty mana abilities and single-graveyard picks fixed, Aura and Equipment "for each" bonuses fixed, unpaid counterspell taxes fixed, free costs and "greatest power" misreads fixed; batches 55-69, 21 Dec, branch, third pass, 28,202 after them; card work stopped by Aaron 21 Dec; about 15 live misreads fixed (unchecked "Activate only" restrictions, free sacrifice/remove-counter costs, non-Angel targets, flash and keyword grants); batches 48-54, 21 Dec, 305 new, 9 sent back, second pass over every by-hand card finished, live misreads fixed (land-type targets, same-name sweeps); batch 47, 21 Dec, branch, 79 new, 2 sent back, modal target sharing and up-to-one graveyard returns fixed; batch 46, 20 Dec, branch, 38 new, copy "tapped and attacking" fixed; batch 45, 20 Dec, branch, 46 new, 2 older misreads sent back, Mana Leak payer fixed; batches 42-44, 20 Dec, branch, by popularity, second pass; 113 new, 1 sent back (Nissa Steward of Elements), graveyard subtype targets and one-card look limits fixed; batches 37-41 20 Dec, live in 1.0.13, first pass over every by-hand card done; 278 new, 2 older misreads sent back, about 30 older readings fixed (trigger discard picks, copy haste, combat-damage batching); batches 32-36 19 Dec, branch, by popularity; 255 new, 20 older misreads sent back, 17 fixed (two-damage sentences, "differently named" counts); batch 31 53 new, 8 older misreads sent back (Radiance, counters on a spell's target), attack-trigger counter doubling fixed; batches 27-30 237 new, 30 older misreads sent back, copy-token riders and "controls no" conditions fixed; batch 26 65 new, 2 older misreads sent back, "for each other" counts fixed; batch 25 82 new, about 30 older readings fixed (counter choice on entry, can't be regenerated); batch 24 86 new, 6 older misreads sent back; batch 23 69 new, 14 older misreads sent back, about 30 older readings fixed; batch 22 62 new, 15 older misreads sent back, 12 older animate misreads fixed; batch 21 +48, 13 older misreads sent back; batch 20 +62, 2 sent back; batch 19 +53; batch 18 +69; batch 17 +54; batch 16 +94; batch 15 +136, 3 sent back; batch 14 +108; batch 13 +115, 9 sent back; batch 12 +124, 34 sent back; batch 11 +96, 1 sent back; batch 10 +150, 6 sent back; batch 9 +61; batch 8 +99; batch 7 +113, 21 sent back; batch 6 +131, 7 sent back; batch 5 +200, 18 sent back; batch 4 +43; batch 3 +51, 1 sent back; batch 2 +50, 10 misread sent back; batch 1 +311, 3 sent back). Before: 22,630 of 32,300 Commander-legal cards run by themselves (build 103, batch 2: 679 more; 178 of batch 1's 272 sent-back cards restored, 94 left). Build 101: 21,958 ( batch 1 of 12 Nov on that day's Scryfall file: 237 newly automatic, 272 misread cards sent back to by hand; PROGRESS.md). Before: 21,695 of 31,836 (build 89, 8 Nov; was about 21,500) (top 1,000: all; build 78 added 171 and build 79 269,
   most-played first: Earthbend, Discover and energy payments inside effects, wipes with qualifiers, "equal to" amounts,
   Syphon Mind, Noxious Gearhulk, Kozilek, Soul Shatter, Homeward Path, Balefire Dragon …). About 10,270 still need
   something done by hand. Work most-played first, in batches of wordings (each covers a few dozen cards); Forge's scripts are
   the answer key. Tools: `tools/rules-audit.mjs`, the Scryfall bulk file split into 4 chunks. (RULES_AUDIT.md, PROGRESS.md)
2. **Mechanics still resolved by hand** (build 79 did the medium round: Rooms (doors unlock as a special action; "When you
   unlock this door" fires; 28 Room cards, 4 left by hand), flip cards ("flip this creature", ki-counter flips), time travel,
   Classes' and energy cards' wordings (Druid Class, Paladin, Sorcerer, Warlock, Guide of Souls, Lightning Runner …), and
   Echo/Cumulative upkeep paid with a choice ("Sacrifice a creature", "Discard a card": asked whether to pay, then which
   cards; Cumulative upkeep asks for one per age counter). Build 86: Cumulative upkeep costs an opponent takes part in (Wall
   of Shards, Varchild's War-Riders, Sheltering Ancient: the opponent chosen again for each age counter), suspend given by
   other cards (Delay, Jhoira of the Ghitu, Taigam), "you may pay any amount of {E}" (Galvanic Discharge). Still by hand:
   Herald of Leshrac and Jötun Grunt's upkeep costs, Clockspinning, flip conditions the game doesn't track (Rune-Tail's 30
   life, "enchanted by two or more Auras"), splice, cipher, attractions/stickers, banding, haunt, assist, forecast, and
   anything the terms key marks "manual" or "partial".
3. **(Done.)** **Known rule limits:** Moraug, Kardur, copied lands, Dredge for other players' draws, Echo/Cumulative upkeep
   action costs (build 68); costs that need a choice (build 79); costs an opponent takes part in, and card data cached before
   build 28 (split/adventure costs repaired on load; build 86).
4. **Measure which cards real decks resolve by hand most** (from played games) and automate those first. No data yet: the shared rulings store
   is empty (7 Nov), and the app sends nothing else about hand resolutions. Recording that would mean sending play data, so it
   needs the owner's say. Until then the order is EDHREC popularity (`tools/rules-audit.mjs` on the Scryfall file).

5. **The card-by-card handoff (owner, 7 Nov; set aside for now: "except the card data work"):** a zip of machine-assisted
   requirements for all 39,287 cards (42,678 faces, 67,471 ability clauses, 151,838 acceptance contracts, 25,900 audit
   warnings, 13,923 unverified rule lines), with ledgers (CARD-INDEX, CONFIRMATION, ABILITY, WARNING-CONFIRMATION,
   INTERPRETATION-CHECKS) and CARD-BY-CARD.jsonl. Its request: confirm each card against current Oracle text and rulings,
   reproduce, implement confirmed gaps, record real test results; start with Commander-legal flagged and unverified cards;
   document false positives. It is a requirements draft, not proven bugs. The owner also points to TCGplayer's card rulings
   as a source. The zip is not in the repository (25 MB); ask the owner for it again (Commander-Companion-Claude-Full-Card-
   by-Card-Handoff.zip; extract CLAUDE-CARD-HANDOFF.tar.xz and read 00-START-HERE-CLAUDE.md).

## 3. Player toolbox (done, build 69) (the next card-decisions feature)

When a card is resolved by hand, the player gets a toolbox of steps (move a card, tap, counters, life, draw, token …),
suggested tools first, "that card" carried from step to step, applied as one change; a remembered ruling replays its steps.
1. **(Done, build 69.)** Engine side, screens, and Worker deployed (`sh cloud/deploy.sh`); commits 6d3b374 and 0137f90.
(PROGRESS.md "Paused: not finished" 1)

## 4. Multiplayer and sync

1. **(Done, build 70.)** **Hosted games between devices** (owner, 2 Nov: later): moving an in-person hosted game (room code or QR pairing) to
   another device means handing over the host role mid-game: the old host stops (or becomes a player), the new one reopens
   the room with the same code, every connected device follows. Single-device games already travel with the profile
   (build 53); online "play over time" games live on the Worker and their list travels with the profile.
2. **Online games privacy:** each device holds the whole game (it runs the rules), so someone using developer tools could
   read other hands. **Done for online games, build 76** (top of this file): they run on the free Supabase rules server.
   Hosted live games: each phone is sent only its own view (other hands hidden); only the host device itself holds the
   whole game in memory (readable with developer tools, never shown), so it matters only when someone plays on the host
   device. Hosting on a device nobody plays on avoids it.
3. **Native iOS wrapper with Multipeer Connectivity** (true Bluetooth): on hold (owner, 1 Nov). Needs an Apple Developer
   account and a Mac.

## 4b. Card data job

1. **(Done 7 Nov; schedule moved to minute 17.)** **Merge the card-data job change into Deck-Companion `main`** (branch `claude/card-effects-fixes-rcosbu`, commit 3a9d2c0):
   the daily `cards.json.gz` then also keeps battles' defense, reprint and printed (flavor) names. The app works without it.
2. **(Checked 7 Nov, build 77.)** Every run since the schedule change succeeded (the push runs of 7 Nov 10:58 UTC); the first
   run at the new time is 8 Nov 09:17 UTC (4:17 a.m. New York). Before the change the scheduled runs started 7-8 hours late.
3. **(Done, build 77.)** The job also asks the online-games rules server for a code that does not exist (a read of the games
   table) on every run, so the free Supabase project is used every day and never pauses for a week without use.

## 5. Deck Builder × game engine (owner, 2 Nov: add all three)

0. **First: compare the two readers properly.** Quick pass done 7 Nov (top 1,000, instants and sorceries only, a rough
   effect-to-role mapping): the game engine compiles 148 of the 229 spells (65%); where both readers see one of ramp, draw,
   removal or wipes they mostly agree (removal 31, wipes 12, draw 14, ramp 5). Most disagreements came from the rough mapping
   (rituals, Nature's Lore and cantrips count as ramp/draw in the Deck Builder; counterspells are its "Interaction", not
   removal). Real Deck Builder misreads found: Demonic Consultation tagged as a board wipe, Curse of the Swine as single
   removal. So basic spell roles are mostly right already; the gain from item 1 is in permanents, triggers, counters and
   cards the Deck Builder reads as nothing. Next: a proper effect-to-role mapping, then the same comparison over every card
   (permanents included), listing each disagreement. Script: scratch `cmp.mjs` (loads `deck/engine.min.js` in Node with
   `buildIndex`, compiles Oracle text with `src/engine/effects.js` compileEffectText).
Today the Deck Builder has its own simple card reader (`deck/engine/reading.js`), solo mana-only practice games
(`deck/engine/practice.js`) and a score (`deck/engine/score.js`); none of the game's rules work reaches it.
1. **(Done, build 80.)** Rebuilt with build 79's engine, the engine list adds only 2 cards, both wrong (Chainer and Goblin
   Pyromancer destroy their own Nightmares/Goblins), so it was kept as it was. The engine's wipe and protect readings were
   mostly wrong (Maelstrom Pulse as a wipe, self-hexproof as protection). The comparison's real use was the other way: 129
   Deck Builder misreads fixed (0.9.48) — draw triggers ("Whenever you draw a card, …": Sheoldred, Bowmasters, Smothering
   Tithe) are not card draw; a target you own or control (blinks, Staff of Compleation) is not removal; Demonic Consultation
   is not a wipe. Benchmark: holdout 0.325 → 0.334, test 0.317 = 0.317, tuneall 0.281 → 0.280 (owner: ship it, 8 Nov).
   Earlier (build 70): lists.js ENGINE_ROLES fills cards the reader gives no role. **Use the game engine's card reading in the Deck Builder:** feed it the game side's compiled effects for every card the
   rules engine understands, for better roles (ramp, draw, removal, wipes, protection, finishers) and theme tags. Biggest gain
   for the effort. Measure with the Deck Builder benchmark (`bench.js`, must not drop) before shipping.
2. **(Done, build 81: measured, kept as a reason only.)** Counting the cards in the deck an upgrade works with (library.js
   ixDeckMatches, the card window's "Works with" interactions) at 0.1–1 per card, capped at 2 or 6, never raised agreement
   with the expert lists (tuneall 0.280 → 0.277 at 0.3, 0.265 at 1; test and holdout the same or lower), as with synergy
   with the commander (UP.syn) before. An upgrade that works with 3+ cards in the deck now says so ("Works with N cards in
   the deck"); the score is unchanged. Earlier (build 71): "Works with" in the card window. **Card interactions from triggers:** pairs where one card's effects set off another's triggers (sacrifice outlets with
   death triggers, token makers with "whenever a creature enters", spells with cast triggers…) count as synergy, and the card
   window says which cards it works with. Builds on 1.
3. **(Done, build 99, 12 Nov.)** **Real practice
   games:** full games with the game engine and bots (as `soak.mjs` does) to measure how a deck performs,
   beyond mana and curve. Most accurate; slow in a browser, so run in the background helpers and keep the goldfish numbers
   as the fast first answer. Builds on 1.
   What was built: `src/game/bot.js` (a steady casual player: keeps 2–5 lands, plays a land then its biggest spell, attacks
   that don't lose a creature for nothing or that are lethal, blocks to survive or trade up, removal at opponents, declines
   optional sacrifices, counters big spells), `src/game/practice-match.js` (playMatch: one seeded, repeatable game; loops are
   cut off at 500 moves a turn and reported), `src/game/practice-cards.js` (the Deck Builder's card rows back into game cards),
   `deck/match-worker.js` (a module worker; the page splits the games over up to 3 of them). In the Deck Builder: Build stats →
   Practice games → **Games against other decks** (owner, 12 Nov: "simulating your newly built deck vs any other deck in your
   deck library including precons"): up to three opponents, each one of the player's own Commander decks or a built-in precon
   ("No player" for a smaller game, so 1-on-1 works); 6 games; shows wins, average winning round, round knocked out, commander
   cast round, spells and damage, and the cards the engine left to be resolved by hand (skipped by the bot). About 3–4 s a
   4-player game on a laptop core (6 games ≈ 10–40 s across 3 workers). Tests: `tests/node/practice.mjs` (20 checks: card
   conversion, bot choices, 4-player and 1-on-1 precon games with no problems, same seed = same game). The hand-resolved list
   is also data for 2.4 (which cards to automate next): e.g. Orcish Bowmasters, Laboratory Drudge, Frontier Siege.
   Not done: the deck score does not use these games (too slow and too noisy at 6 games); offline, the worker needs the game
   files cached (the service worker precaches every file, so this should hold, but it was not tried on a device).

## 6. Deck Builder

1. **Smarter deck score** (owner, 22 Nov: build it; audit of Build 120: the score barely tells fast mana from any ramp, rates Ancient Tomb 0, disagrees with card power on tutors; the 4 named categories are only 37 of 193 'we play, they don't' cards, most are cheap green ramp and value cards; prototype on wt/score61) (large, discuss first): close the gap to top tournament lists at Apex (about half our cards match;
   we miss fetch lands, original duals, fast mana, free interaction, tutors and win cards; we include protection equipment,
   slow rocks, wipes and big creatures they never play). Must be measured against the upgrade benchmark and the tournament
   comparison before and after. (deck/ROADMAP.md "Queue", Large 3)
   - **Built on wt/score61 (22 Nov), approved by the owner, 22 Nov; live in Build 121:** UP.sPow 0.7 (a card's Apex value is at least 0.7 x
     its strength, so a much stronger card is not buried by a low play rate), UP.sSpd 0.2 (mana speed from text and the practice
     reading: Sol Ring, Vault, Moxen, Ancient Tomb up; 3-mana rocks, Cultivate, tapped lands down), UP.sInt 0.1 (free/1-mana answers
     up, 3-mana and soft counters down). The score's reading only (UP.sPick 0). Sweep: Mana Vault swap +0.54 -> +1.29 (power -0.1 ->
     +2.6), Chrome Mox +0.44 -> +1.19, Demonic Tutor +0.34 -> +0.96 (power -0.6 -> +1.9), Ancient Tomb 0.01 -> 0.07; Apex ref 88.7 ->
     91.6, precons 82.7 -> 82.6, Apex > precon 10/10; bench, tourney, genstrong, we-play-they-don't unchanged (the generator does not
     read them). Dropped: sPow in the picks (bench tuneall 0.167 -> 0.076, test 0.220 -> 0.007); qSpd/qInt in the plain score (tourney
     60 -> 59%, we-play 193 -> 196). Closed by the owner, 28 Nov ("Leave the gap": tie-break nudges to fast mana, mana lands and free interaction left tournament match at 60%; closing it would mean weighing raw power over fit for Apex; branch wt/genpick2 kept, not merged). Was open: the generator's picks (judgement step), lands (fetches/duals, Ancient Tomb in practice
     games), the weak-card spread.
1b. **One measure for upgrades and power** (owner, 22-23 Nov: "Fix it until Regenerate"; "If a card tells me it's an upgrade, it
   should be an upgrade to everything"; "any time I see the word power it should be referring to the deck's overall power on a
   unified scale"). Built on wt/onemeasure:
   - **A, ON (approved):** UP.fixRef: the Apex/Mid/Budget builds the bar measures against are worked out once per upgrade list
     (d.refPin) and kept through swaps; Regenerate, a commander or settings change, or cards changed by hand set it again. Drift
     test: Apex score constant over 10 swaps (before: moved every swap). Test UI-FIXREF-01.
   - **B, UP.oneM 1 ON, approved by the owner (23 Nov, "On everywhere"):** every "+x power" (rows each tier, alternatives, Highest score, card
     window chip and its choice of cut, Fix menus, kept list after a swap) is the power bar's change on the deck's own practice
     games; picks that don't raise the bar give way to the next alternative or are dropped; the generator's strength finish
     takes a swap only if it raises the score. Offered upgrades that lower the bar (10 precons): 70/268 -> 3/223 (fresh-game
     noise). Bench agreement@5 0.033/0.167/0.220 -> -0.003/0.136/0.190; finished Apex decks vs tournament lists match 65.3 ->
     61.7%, score 89.4 -> 90.7. Dropped: oneM 2 (bar ranks a strength shortlist): bench -0.138/0.014/0.111. "Raw power" filter
     renamed "Strongest cards". Test UI-ONEM-01. Paired practice games (6.1b, UP.paired 1, ON, awaiting the owner's approval, 28 Nov): each card copy's shuffle key comes
     from (seed, game, shuffle, card, copy), so a swapped deck is dealt the same games; chip vs fresh re-measure p10/p50/p90
     -0.04/0/+0.25 -> -0.10/0/+0.07 (rms 0.14 -> 0.08), offers that lower the bar 8 -> 4 of 643, bench agreement@5 unchanged in every tier.
   - **Apex rebuilt with the one measure, UP.oneRef ON (owner, 23 Nov: "Yes, rebuild Apex"):** the Apex/Mid/Budget reference builds
     take each strength-build swap only when it raises the deck score (else the next 3 strongest cards for the slot), scored on the
     reference deck's own practice games, so the Apex build never scores below the deck it came from; the bar is capped at 100.
     Generated Apex/Mid decks (10 commanders) 97.0-100.0 (before 97.8-107.3); precon Apex scores +0.3..+3.2, precon bar 81.5-97.9;
     bench and finished-deck numbers unchanged (-0.003/0.136/0.190; tourney match 61.7%). Reference build +~1 s once per pin on a
     4x-slowed CPU (1.3 -> 2.3 s).
   - **"Apex = biggest gain", UP.oneBest (owner, 23 Nov), approved by the owner, 23 Nov; live in Build 121:** 1 = each tier picks the biggest bar gain
     among its own and the cheaper tiers' strength shortlists (pick, alternatives, next oneK strongest); 2 = lift only (strength
     pick stays unless a cheaper pick on the row gains more, which then shows there too). Both give Apex >= Mid >= Budget on every
     row (10 precons x 3 tiers: rows with a cheaper tier ahead 2 + 9 Budget>Mid -> 0). Bench agreement@5 tune/tuneall/test:
     0 -0.008/0.134/0.190; 1 (oneK 6) 0.007/0.117/0.163 (below the 0.17 bar, so left off); 1 with oneK 1 0.013/0.117/0.171;
     2 -0.008/0.134/0.190. Tourney match unchanged (generator not touched). Tests UI-B129-01/B130-01 compare the bar change when on.
     **ON as 3, approved by the owner, 23 Nov ((b) for Apex only; 1 hit Mid/Budget hard: test 0.207/0.161 -> 0.158/0.065):** Apex
     takes the biggest bar gain (on an Apex deck in the pick pass, as 1; on a Mid/Budget deck after those tiers, from no other row);
     Mid and Budget keep the card they show and are lifted only by a card at a cheaper price that gains more. Per tier (A/M/B)
     test 0.171/0.185/0.152, tuneall 0.117/0.147/0.127 (oneBest 0: 0.190/0.207/0.161, 0.134/0.146/0.120); rows with a cheaper
     tier ahead 0 (oneBest 0: 2 + 9); mean bar gain 0.754/0.626/0.575 (0: 0.619/0.560/0.496); strengthPaths 23.7 s for 30 decks
     (0: 21.6 s). Upgrades tab: no number while the page says "Thinking…" (it counted the unchecked list; UI-TAB-01 in the full run).
2. **Open questions for the owner** (deck/WORK_SESSION_HANDOFF.md section 0):
   - (Answered 9 Nov: keep it as it is.) The Apex rule against players: keep, or review the biggest score finds (Archpriest
     of Shadows, Evolution Witness, The Soul Stone…) in case the score overrates them.
   - (Answered 8 Nov, build 82.) The upgrade list is kept after a swap (owner: "Apex suggestions should not change based on an
     upgrade I made of a mid or budget quality"): the row keeps its higher tiers, shows the card you put in (In your deck)
     and the card you took out (a red Replaced chip); the list is worked out again only on Regenerate or another change.
   - (Done, Build 95.) Speed: each card's reading is kept between launches and the background core reuses
     it (phone speed: every card ready 37.8 s -> 1.4 s, opening a precon 47 s -> about 24 s); the library was already sent to the
     background core once at launch (Build 143).
   - (Answered 9 Nov: "The engine should see all plans.") Plans the engine can't see yet: fliers, defenders/toughness, goad,
     untap and opponents' cards were already in (engine v2, 20 Oct); Big creatures switched on and Keyword counters added (both
     offered, not picked for a deck on their own).
   - Do the reasons on cards read the owner's commanders correctly?
   - (Answered 9 Nov: "either".) Should alternatives be matched to the card going out rather than to the pick? See
     alternatives now lists cards doing either card's job, in the pick's price band. (guide blind spots: Sheoldred and Yawgmoth
     for Doom, Swords to Plowshares for Turtle Power, Brightglass Gearhulk for Wakanda)
   - (Answered 10 Nov, replacing 9 Nov's "match EDH": "If our deck needs mana to swing because of its current state we need to
     adapt to the deck's mana needs".) Land count: a deck with most of its spells follows its own mana needs (our formula:
     average mana value, cheap ramp, landfall); a deck still being built starts from the commander's EDHREC average.
3. **(Done, build 68.)** **Printings (build 67 system):** owned cards (the library keeps names only, so "the printing I own" cannot
   win yet: store set + number when cards are added to the library, then make it rule 2b); built-in precons (lists.js) get
   their printings only through the by-name EDHREC lookup on opening (store set + number in lists.js instead); generated
   decks and upgrade swaps use the commander's set or the default printing by design.
4. **(Done: the first two in build 68, the third in build 77.)** **Upgrades page polish (from this week):**
   - The card window's lead swap shows no reason line; add "The swap this upgrade suggests" when opened from a row.
   - Path to Apex inside Show all details repeats the health list below it; fold the two together.
   - The green + is decided from card tags; check its picks against the Fix menus (which measure each swap) and use the same
     rule if they disagree. Build 77: they disagreed on lands (the + marked lands that always enter tapped, which the Fix menus
     take out, and lands making none of the deck's colours) and on Win routes (the fix also offers the missing card of a
     winning combo). The + now uses the Fix menus' rules (ui/upgrades.js fixesMore, comboWins); test UI-B192-01.
5. **Known limits:** checking upgrades takes about 1 s more per deck (2–3 s on a phone); opening a card for a full deck takes
   about half a second; deck history records only changes made through the app's buttons.
6. **Suite speed:** (Done, Build 95.) The full live run 83 min -> 36 min: independent checks 3 side by side,
   cisweep 1,466 s -> 623 s and genstrong 727 s -> 250 s split across 3 processes; every number identical. Still open: the
   UI suite itself (about 650 s on 3 browsers) needs less work per test (fewer practice games, a smaller card library).

## 6b. Game-plan aware Deck Builder (owner, 13 Nov) — batches A–E live (E in Build 120, with the synergy cap fix A+B)

Owner: "The app needs to be gameplan aware for decks also. Some functions such as web-slinging instigate reactions from other
effects. If I keep putting cards into my hand I'm either trying to force a discard OR I'm using spells that have an entering
trigger. ... There are a lot of actions and interactions that are just looking for keywords and not actual gameplay aware."

Today the Deck Builder reads cards mostly by keywords and EDHREC theme pages (themes, reasons, synergy, Fix menus). Goal: read
what the deck actually does: chains of enablers and payoffs (bounce to hand → re-cast / enters triggers; filling the hand →
discard outlets, madness, "no maximum hand size", or hand-size payoffs; sacrifice outlets → death triggers; tokens → enters
triggers), so plans, synergy, upgrade reasons, Fix menus and generation follow the deck's real game plan.
1. Design first (owner approves before building): how plans are detected (game engine's compiled effects and triggers, section
   5, rather than keywords), what each part of the app does with them, and how it is measured (owner's decks, the upgrade
   benchmark, tournament match).
2. Build in batches; each batch measured. Builds on 5.1-5.2 (engine readings, card interactions from triggers).
   Batch A built (branch wt/6b-a, 21 Nov): plan facts from the game engine (plan-facts.js), 12 chains, Game plan read-out in
   Build stats, chain-based "Works with" and upgrade reasons; picks and scores unchanged. Waiting: owner's labels for rows 1-5
   of deck/tools/tests/suite/plans/LABELS.md. Next: B Fix menus, C plans list, D upgrade value, E score and generator.
   Batch C built (branch wt/6b-c, 22 Nov): strong chains offered as plans ('plan:<id>' aims) in Build analysis and the
   Mechanics list, leading the suggested build only for commanders with little or no play data; switch UP.planList (1,
   approved by the owner; live in Build 119; 0 = suggestions before). Bench and tourney identical (no test-set commander is thin).
   Batch D built (branch wt/6b-d, 22 Nov): upgrade value: a spell that fills the thin side of a detected chain (its own
   text, not its type line) adds UP.chain to its card value (strength.js strValue, plans.js chainBonus); the deck score's
   synergy part reads the value without it (batch E). Switch UP.chain 0.03 (approved by the owner; live in Build 119; 0 = picks before).
   Sweep 0 / 0.03 / 0.06 / 0.1: bench test 0.211 / 0.220 / 0.220 / 0.217, tuneall 0.168 / 0.167 / 0.160 / 0.158.
   Batch E built (branch wt/6b-e, 22 Nov): deck score synergy takes UP.chainSyn of a spell's synergy from the chains when
   higher (plans.js chainSyn: own-text side weight x how full the other side is); the generator keeps kept chains (4+ on the
   weaker side, or the commander on a side) whole at every cut (plans.js chainCutOk in buildPlanG, polishDeckG, strFinish),
   prefers same-side stand-ins, and fills a thin side with up to UP.chainGen cards. Switches UP.chainSyn 0.5, UP.chainGen 2
   (approved by the owner, 22 Nov; live in Build 120; 0 = before). Bench tune/tuneall/test identical at every setting (picks come from the
   strength list); tourney match/core 59/58% -> 58/57% combined; holdout still sealed.
   Synergy cap (branch wt/syncap, 22 Nov; owner approved fixing it): synergy saturated at 0.72 raw, so most decks showed 100.
   Now UP.synCap 0.9 (saturates later) and UP.synPlan 0.3 (30% of the part is how full the best chain's two sides are,
   plans.js chainFull, 8 weight = full); approved by the owner, 22 Nov; live in Build 120; both 0 = before. Synergy 100: precons 6 -> 2 of 10,
   generated decks 60 -> 16 of 60; bench identical; tourney 58/57 -> 60/58%; genstrong 0.405/0.71 -> 0.423/0.76.

## 7. Look and layout

1. **(Done, build 72: the last unused rules removed; the override sections had already been folded; pixel-identical.)** **Stylesheet cleanup:** fold `styles/app.css` override sections 16–32 into their base rules, checked pixel-for-pixel with
   `tests/style_diff.py` (and the Deck Builder's `cc-theme.css` appended sections into its base rules).
2. Anything the real-device checks in section 1.4 turn up.

## 7b. Profile page clean-up (owner, 10 Nov; 7b.1 done, 7b.3 built, not live)

1. **(Done: Settings → Backup, built on branch claude/vibrant-faraday-9fv5in, build 104.)** **Profile page clean-up:** anything not about the player moves off the page or goes. List the page's sections and have the
   owner confirm what goes before removing anything.
2. Sign-in and automatic saving: dropped (owner, 10 Nov: "If it's already transferable by profile key, then none of this is
   necessary"). The profile key already backs a linked device up automatically. Offered instead, not decided: a warning on a
   device that is not linked (its data lives only there) and a reminder to keep the key safe.
3. **(Superseded: replaced by Accounts, sign in with an emailed code, live since Build 110.)** **Recovery email (owner, 10 Nov: "We should tie the profile to an email or phone number also"):** a player can add an email
   to the profile (optional, prompted on the profile page); a lost key is recovered with a sign-in link sent to that email
   (Supabase on the owner's project; free at this volume). Phone (SMS) later if wanted: it needs a paid SMS service. The key
   keeps working as now; the email only finds the profile again. Checks: both apps' tests, recovery tried on a second device.
   **Built (recovery branch, not released):** Settings → Backup → Online has a Recovery email row (add/change/remove) and "Lost your key? Recover by email";
   `src/app/profile-recovery.js`, Supabase Auth email links (magic link) by plain fetch; the tapped link returns to the app with ?recovery=link|recover|unlink and the token in the hash, table + row rules in `cloud/supabase-recovery.sql`.
   **At release:** apply that SQL; paste the project's anon key into `SUPABASE_ANON_KEY`; Auth → URL Configuration: site_url and redirect allow-list `https://maxfhurt.github.io/CommanderCompanion/rebuild/**` (no template change; the free plan cannot edit it);
   later a custom SMTP sender (the free default allows a few emails an hour). Test: `tests/recovery_ui.py`.

## 7c. Landing buttons: use the owner's original art (owner, 10 Nov)

The six landing buttons (assets/img/landing/*.png, about 830 x 250 px) were cut from a landing mock-up on 4 Oct (commit
0580abe) with a flat black box pasted over each label area; that box covers the inner edge of the frame, and the images are
blown up about 3x on an iPhone, so the frames look soft and doubled. Next: the owner re-sends the original button files (at
least about 2,500 px wide, or SVG); put them in unchanged, check phone, iPad and PC sizes (and an ultra-wide screen, where the
landing stretches), and use the same art for the other screens' buttons (mode select, Profile, Settings use one stretched
frame, ui/button-frame-large.png, with typed labels).

Also with the new art (owner, 14 Nov: "Yes enlarge the small buttons but not yet. When I get you the assets"): buttons under
36 px tall (Deck Builder `.btn.sm` 30-31 px, Swap, Close; game top bar and Back 25-26 px on iPhone sideways; tests/devices_ui.py
tap-target check) are enlarged to at least 36 px in the same pass, so the button art is reworked once.

## 7d. Clearer deck generation (Done, build 97, live in 98: setup pop-up for empty decks, plan listed to add) (owner, 10 Nov: "If you don't know where to look, you don't know where to start")

1. **Setup pop-up on first generation:** after choosing how to make a deck (the mode), the criteria (commander or colours,
   tier, mechanics/themes, owned cards, budget) open as a pop-up that walks the player through them the first time, instead of
   being spread over the page.
2. **Empty decks fill by suggestion:** a player who starts an empty Commander deck (or an empty Standard deck) sees every
   remaining card of a base-level (precon-level) build as upgrade suggestions to add, with no replacements (no cuts) until
   the deck is full; each can be added on its own or all at once.
3. Before building: confirm with the owner the pop-up's steps and wording, and whether the precon-level fill uses the Budget
   tier's prices. Checks: generator benchmarks (genstrong, tourney), UI suite, phone and iPad layouts.

## 7f. Owner's reports of 12 Nov (Build 100)
1. **(Done, Build 100.)** Heralds of the Shredder read as Vigor in the decklist.
2. **Decklist images slow (Build 100: pictures load lazily):** not reproduced in Chromium; owner to say whether it is better on the
   phone, and if not: which deck, how long, Wi-Fi or cell, and whether only on the first open after an update.
4. **(Done, Build 102.)** The Upgrades tab's number did not match the cards listed to replace.
5. **(Done, closed by the owner 22 Nov after the Build 120 audit: staples raise the score, Mana Vault +0.54, Chrome Mox +0.44, tutors +0.3.)** **Deck score to agree with the strongest version (owner, 12 Nov: "make the score match the strongest version of the deck"):**
   the score's synergy part rewards cards specific to the commander, so strong staples (Sol Ring, tutors) lower it, and its card
   quality part measures against the engine's own Apex reference, not the strength build. Next, before item 3 ships.
3. **(Done, closed by the owner 22 Nov after the Build 120 audit: generated Apex power 100-106 with 0-3 rows; Theme-first leftovers by design.)** **Generated Apex deck at power 66 with 28 upgrades (owner chose the strongest version, 12 Nov; built on branch team/apex):** power and the upgrade list use the strength
   builds (Build 93), the generator does not. Built and reverted (commit 8fa9ab2): finishing generated decks on the strength build
   (power 100), which swaps 59-76 of the generator's cards and lowers the engine's score (Turtles 91 -> 77, synergy 100 -> 62) and
   needs Theme first, the land formula, no-play-data decks and building ahead reworked (five tests). Other way: generate with
   the strength values from the start. Owner to choose.

## 8. Needs the owner's approval before any work

- **The corrections report** (rule corrections players send in, read with the dev PIN): nothing from it is fixed without the
  owner's say.
- Deck Builder "discuss first" items (section 6.1 and 6.2).

---

## 99. Last of all: optimise all the code (owner, 13 Nov: "When we are completely done with the roadmap all code needs optimization")

After ALL other roadmap work is done, including the rules long tail, the game-plan work (6b) and section 8 (owner, 13 Nov: "Make sure the optimize all code is at the end of ALL roadmap work"): a pass over the whole codebase (game app src/, Deck Builder deck/, cloud/, tests) for speed,
size and duplication, with no change in behaviour. Measure first (load time on a phone, bundle sizes, background-core time,
suite time), change only what the numbers point to, and prove each step with the full suites and the benchmarks unchanged.

## Done (recent, newest first)
- **Version 1.0.35 (build 164, Deck Builder 266), 28 Dec:** Every menu screen works upright; Profile shows every tool on a phone. Details and tests: PROGRESS.md.
- **Version 1.0.51 (build 180, Deck Builder 282), 2 Jan:** Compare swaps, Power on My Decks, creature count, two card labels, card batches 105-106.
- **Version 1.0.50 (build 179, Deck Builder 281), 1 Jan:** card batches 103-104, planeswalkers entering uncast keep loyalty.
- **Version 1.0.49 (build 178, Deck Builder 280), 1 Jan:** card batch 102, "for each" mana abilities fixed.
- **Version 1.0.48 (build 177, Deck Builder 279), 1 Jan:** card batch 101, plan picture in Build a deck, Deadpool replays (UP.swapSac 1).
- **Version 1.0.47 (build 176, Deck Builder 278), 1 Jan:** hotfix: Deadpool decks open again (hqwb41).
- **Version 1.0.46 (build 175, Deck Builder 277), 31 Dec:** card batches 99-100 (049nky), worst-card upgrades (5solgq), multicolor lands (io0cop), no freeze on open (cfbc1x), owned cards in other decks (pamvs6), discard plans (p776rh).
- **Version 1.0.45 (build 174, Deck Builder 276), 31 Dec:** card batches 89-98 with live rules fixes (049nky), test tools follow the app (0g3ect).
- **Version 1.0.44 (build 173, Deck Builder 275), 31 Dec:** hotfix: iPhone Build tab no longer blank below an opened section (1b5lqx).
- **Version 1.0.43 (build 172, Deck Builder 274), 31 Dec:** card batches 81-88 with attack taxes and live rules fixes (049nky), pasted decks start on their own plan (e3ce9c), counters strategy reads Doubling Season and others (p776rh).
- **Version 1.0.42 (build 171, Deck Builder 273), 30 Dec:** card batches 70-80 with live rules fixes (049nky), suggested cuts follow a card's job (5solgq).
- **Version 1.0.41 (build 170, Deck Builder 272), 29 Dec:** the 88 "As this enters" cards, Build a Deck in steps, Deadpool's exchange in the Deck Builder.
- **Version 1.0.40 (build 169, Deck Builder 271), 29 Dec:** Deadpool, Trading Card exchanges text boxes in the game, and Try a card in Free Play sets up any cards to test (Aaron: "Deadpool itself as a card does not interact properly during the game"). 88 cards with an "As … enters" line nothing carries out now count as by hand, waiting for the owner. Details and tests: PROGRESS.md.
- **Version 1.0.39 (build 168, Deck Builder 270), 28 Dec:** One price a deck on every device, and a deck code to compare two devices (Aaron: "still shows 2 different prices on phone and ipad"). Details and tests: PROGRESS.md.
- **Version 1.0.38 (build 167, Deck Builder 269), 28 Dec:** Say how much money you have on a deck's Upgrades tab and see the best upgrades it buys. Details and tests: PROGRESS.md.
- **Version 1.0.37 (build 166, Deck Builder 268), 28 Dec:** A deck with too much mana says so at the top of its page (Aaron: "Just clearly warned"); cards that give back what they exile count as reanimation. Details and tests: PROGRESS.md.
- **Version 1.0.36 (build 165, Deck Builder 267), 28 Dec:** Health reads its targets both ways, lands and ramp as one, fixes and your own cards as pictures, a Card use check, a main plan count (Aaron: "not be a one way judge"). Details and tests: PROGRESS.md.
- **Version 1.0.34 (build 163, Deck Builder 265), 28 Dec:** Unsaved builds sync between devices, and a sync that arrives during an edit is joined whole (Aaron: "Save synching is still not working right either"). Details and tests: PROGRESS.md.
- **Version 1.0.33 (build 162, Deck Builder 264), 28 Dec:** Deck Health no longer contradicts itself, fixes keep plan cards, one price a card, more cards read as serving a plan (Aaron: "a bunch of conflicting info"). Details and tests: PROGRESS.md.
- **Version 1.0.32 (build 161, Deck Builder 263), 28 Dec:** As many game plans as wanted (Aaron: "unlimited gameplan options"); copy plans found by searching copy. Open test findings: PROGRESS.md.
- **Version 1.0.31 (build 160, Deck Builder 262), 28 Dec:** Sacrifice and discard outlets read as feeding reanimator, graveyard and sacrifice plans (Aaron on Trading Post: "clearly a misread"); 22 forgotten screen tests joined the full run. Details: PROGRESS.md.
- **Version 1.0.30 (build 159, Deck Builder 261), 28 Dec:** The two open Generate bugs fixed at the cause (Aaron: "Fix them asap"): one reference build whichever deck asks first; card data saved while Generate is open. Details and tests: PROGRESS.md.
- **Version 1.0.29 (build 158, Deck Builder 260), 28 Dec:** Game plan picker on any deck, about 70 more plans in 13 groups, wider card readers (e3ce9c; Aaron: "We need to cover all like ideas"). Details and tests: PROGRESS.md. UI-B143-01 (two near-equal cards) fixed in 1.0.30.
- **Version 1.0.28 (build 157, Deck Builder 259), 28 Dec:** Generated decks start healthy (usm9w5; owner 28 Dec: "Don't just patch this and limp along. Fix it"): the budget spend and the strength finish ran after the health finish and undid it. Every swap now keeps the health checks passing (healthHolds) and genHealthG / jobsFill (engine/healthfill.js, UP.hFill) fills what is short within the budget. 432 decks (48 commanders, no budget / $100 / $250, 3 theme levels): 214 with a warning -> 0, power +0.3 to +0.8 on average (12 of 144 all-on-theme decks lose 3 to 9); 250 more over $25-$500, presets, brackets, owned cards, set limits, no play data: 0, but only-owned builds from a small collection can still miss lands in their colours.
- **Version 1.0.27 (build 156, Deck Builder 258), 28 Dec:** Health tab with a step-by-step fixing guide and the levels Bad, Okay, Good, Great (usm9w5); power as a share between the weakest and strongest version, upgrades from the cards in the deck now (7j37kf); cards of deleted decks stay in the Collection, free, and are reused first (pamvs6).
- **Version 1.0.26 (build 155, Deck Builder 257), 27 Dec:** power never stops at 0; Budget, Mid and Apex card on every upgrade (7j37kf); no more freezing after a deck change (cfbc1x).
- **Version 1.0.25 (build 154, Deck Builder 256), 27 Dec:** Generate search results not cut off, one set/universe drop-down (eswod6); Build a Deck reads its own commander data at once (0g3ect, idea ordertests).
- **Version 1.0.24 (build 153, Deck Builder 255), 27 Dec:** combo steps refresh weekly from the card-data branch, bundled copy as backup (kdbr77).
- **Version 1.0.23 (build 152, Deck Builder 254), 27 Dec:** version history tab, deck values at today's prices, Stay on theme slider, two-device sync, card picture first; shipped when tested ("Send all updates that are ready live until told otherwise").
- **Version 1.0.22 (build 151, Deck Builder 253), 27 Dec:** generated deck page uses the full screen, Apex report folded on the Decklist (tzquhi); hotfix ("Hurry and push the hotfix asap").
- **Version 1.0.21 (build 150, Deck Builder 252), 27 Dec:** deck saves never lost (5wgm6w); shipped early on short checks (Aaron: "I am not waiting 75 minutes").
- **Version 1.0.20 (build 149, Deck Builder 251), 26 Dec:** build options stay put, no reload or jump (0g3ect); card search shows decks, ask-to-add Collection, own toggle (y6oqrk); every strategy by category (p776rh); shipped on test pass per Aaron.
- **Version 1.0.19 (build 148, Deck Builder 250), 25 Dec:** generation summary (xy15k1); upgrades fit the deck's plan and end in an optimized deck, fair power scale (7j37kf); upgrade pages, resuming app updates (nthyga); midnight release.
- **Version 1.0.18 (build 147, Deck Builder 249), 24 Dec:** clearer Build stats combo diagrams (kdbr77; midnight release).
- **Version 1.0.17 (build 146, Deck Builder 248), 23 Dec:** combo and card interaction diagrams on Build stats (kdbr77; midnight release).
- **Version 1.0.16 (build 145, Deck Builder 247), 22 Dec:** Deck Builder fewer sliders, combos always in (c8jjtl); card batches 55-69, the last card work (midnight release).
- **Version 1.0.15 (build 144, Deck Builder 246), 22 Dec:** card batches 48-54 (midnight release).
- **Version 1.0.14 (build 143, Deck Builder 245), 21 Dec:** Deck Builder Basic / Advanced mode (c8jjtl), card batches 42-47 (midnight release).
- **Version 1.0.13 (build 142, Deck Builder 244), 20 Dec:** card batches 25-41 (shipped as soon as tested).
- **Version 1.0.12 (build 141, Deck Builder 243), 18 Dec:** card batches 19-24 (midnight release).
- **Version 1.0.11 (build 140, Deck Builder 242), 17 Dec:** card batch 18 (midnight release).
- **Version 1.0.10 (build 139, Deck Builder 241), 16 Dec:** card batches 16-17 (midnight release).
- **Version 1.0.9 (build 138, Deck Builder 240), 15 Dec:** simpler deck pages, upright home screen, card batch 15 (first midnight release, owner 15 Dec).
- **Version 1.0.8 (build 137, Deck Builder 239), 14 Dec:** card batch 14 (open development cycle hotfix).
- **Version 1.0.7 (build 136, Deck Builder 238), 14 Dec:** card batch 13 (open development cycle hotfix).
- **Version 1.0.6 (build 135, Deck Builder 237), 14 Dec:** card batch 12 (open development cycle hotfix).
- **Version 1.0.5 (build 134, Deck Builder 236), 14 Dec:** card batch 11 (open development cycle hotfix).
- **Version 1.0.4 (build 133, Deck Builder 235), 13 Dec:** card batch 10 (open development cycle hotfix).
- **Version 1.0.3 (build 132, Deck Builder 234), 13 Dec:** Your save redesign + Google sign-in + privacy page, commander-box strategy fix, aiming filters (on), card batches 8-9.
- **Version 1.0.2 (build 131, Deck Builder 233), 13 Dec:** Deck Builder redesign + Stay on theme v2 + emerging game plan, 1.0.2 optimize, mechanics/combos/sets, bold Apex, cross-save, card batches 5-7, versionlabel, repozips.
- Build 128: V4 Test Deck, universe data, Deck Architect (hidden), Review/Refill, printing chips, Buy List exact printings and price flags, What's new.
- Build 127: V4 deck-first home screen.
- Build 126: V4 Buy List Compare Options + Export Confirmed Purchases; generator fixes (basics in colours, dismissed cards stay out).
- Build 125: V4 Phase 02 batch 1 (profile versions, drafts until Save, contract reader, freeze check); see rebuild/V4/STATUS.md.
- Build 115: visual rebuild live (all screens, V3 Deck Builder skin, gameplay layout), achievements with random rewards, 33 mats / 33 dice; 7c done.

- Build 102 (Deck Builder 0.9.67, build 212): the Upgrades tab counts the cards the page lists to replace.
- Build 100 (Deck Builder 0.9.66, build 211): decklist names follow the printing the picture shows (Heralds of the Shredder); card pictures load as they come into view.
- Build 99 (Deck Builder 0.9.65, build 210): real practice games: your deck against any of your decks or the precons, full bot games on the rules engine (5.3).
- Build 98 (Deck Builder 0.9.64, build 209): top bar re-checked on every layout change; Flip chip on two-sided cards (Reverse for reversible).
- Build 97 (Deck Builder 0.9.63, build 208): the top bar fits every screen; Profile clean-up (Settings pop-up for engine and card data); Set up your deck pop-up for empty decks with the full build listed to add (7d).
- Build 96 (Deck Builder 0.9.62, build 207): typing no longer interrupted, practice games once per deck, I don't have this card
  shows real variations (the wait-for-data rule for the upgrade list is built but off) (owner, 10 Nov). Next week: options C + D (upgrade list
  on the background helper, built ahead).
- Build 95 (Deck Builder 0.9.61, build 206): health fixes only in the Health pop-up, land target from the deck's own mana
  needs, card readings kept between launches (precon opens in about half the time), full test run 83 -> 36 min (owner, 10 Nov).
- Build 94 (Deck Builder 0.9.60, build 205): Fix menus and alternatives by card strength (either job), EDHREC land target,
  all plans seen (Big creatures, Keyword counters), on-theme spare rows, benchmark scores the list players see (owner, 9 Nov).
- Build 93 (Deck Builder 0.9.59, build 204): card strength on: deck power and the upgrade list from the strength builds
  (Apex like tournament decks, Budget and Mid as cheaper versions of it), following every deck rule (owner, 9 Nov).
- Build 92 (Deck Builder 0.9.58, build 203): Health pop-up with the fixes in place, one section per problem (best fix,
  options, a 'for now' card); card strength built but off until its picks follow the deck rules (owner, 8 Nov).
- Build 91 (Deck Builder 0.9.57, build 202): pop-ups on iPhone and iPad keep every part in their scrolling body (the card
  window's details were squeezed to nothing on a phone held sideways); a search's list of cards stays open through background
  redraws, so a tapped result is not missed; a tap outside a search closes its list (owner, 8 Nov).
- Build 90 (Deck Builder 0.9.56, build 201): card quality shown as the deck's rating against its Apex build by what the cards
  do (synergy, balance, ways to win, mana), not popularity; upgrade picks unchanged.
- Build 89: 18 more cards (21,695 of 31,836): triggers that never fired (Niv-Mizzet, Visionary; Glaring Fleshraker; Argent
  Dais; Tome of Legends), token colours, Planar Genesis, Peer into the Abyss, Ad Nauseam.
- Build 88 (Deck Builder 0.9.55, build 200): deck history across devices and windows; the card window opens at once.
- Build 87 (Deck Builder 0.9.54, build 199): health fixes shown at the top of the upgrade list.
- Build 86: 148 more cards (21,677 of 31,836): Galvanic Discharge, suspend from Delay/Jhoira/
  Taigam, Cumulative upkeep costs with an opponent, old cached split/adventure costs repaired, and long-tail wordings (Lairs,
  Blackmail, Disallow, Scarab God, Pestilence, damage equal to a land count …; PROGRESS.md).
- Build 85 (Deck Builder 0.9.53, build 198): search finds cards by printed (flavor) names, including ones published after the build.
- Build 84 (Deck Builder 0.9.52, build 197): mana stuck only when nothing could be cast for colour; health warnings red only
  when severely short; a reskinned commander (the Miku precon) shown under its printing's name and art everywhere.
  Open from this round (owner, 8 Nov): health fixes in the upgrade list (done, build 87);
  card quality by what the cards do, not popularity (done, build 90: shown, not scored; scoring picks by it lowered the
  benchmark to 0.221/0.203/0.287, so the owner chose display only, and UP.qEff stays off); card search
  finding newly renamed printings (done, build 85).
- Build 83 (Deck Builder 0.9.51, build 196): tokens the deck makes listed at the bottom of the decklist, not counted in the 100.
- Build 82 (Deck Builder 0.9.50, build 195): the upgrade list stays after a swap; the row shows Replaced and In your deck.
- Build 81 (Deck Builder 0.9.49, build 194): upgrades say how many cards in the deck they work with (measured: not scored).
- Build 80 (Deck Builder 0.9.48, build 193): 129 card-role misreads fixed (draw triggers, own-permanent targets, Demonic Consultation).
- Build 79: Rooms, flip cards, time travel, Echo/Cumulative upkeep paid with a choice, Class and energy wordings (269 more cards).
- Build 78: 171 more cards run by themselves (the long tail, most-played first).
- Build 77 (Deck Builder 0.9.47, build 192): the green + follows the Fix menus' rules; the card-data job keeps the free
  rules server awake; the job's schedule checked.
- Build 76: online games on the free Supabase rules server; no device holds another player's hidden cards.
- Build 75: Modular, Companion, voting, Suspect, Devour, Sunburst, Awaken.
- Build 72: stylesheet cleanup; glossary labels for nine automatic mechanics.
- Build 71: card interactions in the card window.
- Build 70: hosted games move between devices; engine roles fill the Deck Builder's gaps.
- Build 69: the player toolbox.
- Build 68: every suite green; Moraug, Kardur, copied lands, Dredge, action upkeep costs; owned and built-in printings.

- Build 67: one printing system for every card (choice, source printing, printed name, commander's set, default).

- Build 66: the Deck Builder's cards come from the daily card-data file, not Scryfall's paged search (fallback only).
- Build 65: precons load in their exact printings (Hatsune Miku reskins); older precon decks repaired once on opening.

- Build 64: the card window leads with the upgrade row's swap (row and chosen Sheets tile).
- Builds 61–62: GC and green + health badges on upgrade card images (ramp, draw, removal, wipes, lands, curve, mana, win routes).
- Build 60: shorter Upgrades page; Path to Apex, the next-build line and Lands helper in Show all details.
- Build 59: Deck Builder edits sync when the app is put away.
- Build 58: Back button on every Deck Builder page; browser and phone back.
- Build 57: searched cards replace a card doing the same job.
- Build 56: swap gains shown in power.
- Build 55: deck health in one colour-coded line with a details pop-up; "Foundation" instead of "Starter".
- Build 54: Deck Builder edits sync when a deck is closed.
- Build 53: profile sync between devices (online games list, single-device game in progress).
- Build 52: Deck Builder iPad safe area; legend rule, ward on abilities, phasing, mutate, offline use, QR pairing.
- Build 51: the top 1,000 cards all run by themselves.
