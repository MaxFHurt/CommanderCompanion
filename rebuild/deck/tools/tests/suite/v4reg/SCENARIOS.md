# V4 regression scenarios (owner's directive, Part XII section 33)

Reproducible checks for the 24 mandatory scenarios plus benchmark commanders, run against the V4 baseline
(branch `v4-baseline`, Build 124, commit 13f94ac) so every later phase is compared with the same numbers.
Phase 02's own tests live in `suite/v4/` (contract.js, spiderman.js, UI-V4-DRAFT-01); this folder does not touch them.

## How to run

    sh tools/tests/suite/setup.sh /home/user/dc-test          # once: test data + engine copy (from rebuild/deck)
    cd /home/user/dc-test/proto/tests
    DECKS=../out/v4reg-decks.json OUT=../out/v4reg-<label>.json node v4reg/run.js ../candidate [ids|all|bench]   # engine, ~3 min cold
    sh <repo>/rebuild/deck/tools/tests/suite/v4reg/gameplay.sh                                                    # scenario 21, ~45 s
    (cd <repo>/rebuild/deck/tools/tests/suite/v4reg && node ui.mjs)   # browser: 16, 20, 22-24, ~100 s; PW, DCTEST, PORT (8790), OUT, STRICT optional

ui.mjs serves rebuild/ itself and routes card data from $DCTEST (default /home/user/dc-test/proto). Not covered there:
gameplay screens past Player Setup (frozen) and the Deck Builder card window / deck editor at phone and iPad sizes.

`DECKS` caches generated decks; delete it after any engine change. `STRICT=1` turns GAP into a failure (for the phase
that closes the gap). Run the Node checks one after another (the suite README: parallel runs crash).

## Branch gate (one command per branch)

    sh rebuild/deck/tools/tests/suite/v4reg/gate.sh origin/main main          # the reference run, after each live build
    sh rebuild/deck/tools/tests/suite/v4reg/gate.sh origin/<branch> <label>   # before a branch merges into a release

Runs this copy of the suite against the branch (a detached worktree): the name-clash check (`tools/nameclash.js`), the
engine scenarios, gameplay.sh and ui.mjs, then prints `GATE PASS|FAIL|PARTIAL <label> <sha>` and the lines whose status
differs from the last `main` run. Logs and summary.json go to `$WORK/gate/<label>/` (WORK default /home/user/dc-test).
A GAP or PENDING never fails the gate. `SKIP="ui"` leaves a part out (verdict PARTIAL). Run gates one at a time: the
engine part and the browser part are the heavy ones. The thread that runs it records the verdict on the Project status
page (streams/regression).

## Features found by name

run.js checks whether a later phase's code is present and then runs the real check instead of PENDING / GAP, so one suite
serves main and the feature branches: the Deck Architect contract (`archNew`, Phase 04) turns on S04-c/d and S05-c
(creatures from the Spider-Man sets, support from anywhere), S08-d/e (strict owned only), S09-a (combos Off) and S13-c
(excluded cards, staples included); the Buy List cart (`cartOf`, Build 126) turns on S15-b/c; the Phase 03 settings turn on
S25-b.

## Result words

| Word | Meaning |
| --- | --- |
| PASS | meets the scenario's check |
| FAIL | an existing behaviour does not hold. On the baseline these are real defects of the live build (listed below) |
| GAP | the feature exists or partly exists but misses the V4 spec; expected until its phase lands |
| PENDING | the feature does not exist yet; the acceptance check is written here and becomes real code in its phase |
| INFO | a measurement with no agreed threshold (owner decision 7 is still open) |

Thresholds are the Phase 01 audit's proposals (same as `suite/v4/spiderman.js`), not owner-approved. No win rates are
claimed anywhere; every number is a count from a generated list.

## Generation path

`lib.js gen()` follows the app's Generate button: `genDeck(deck, seeds, ownOnly, own, tier)` then `strFinish` for a price
level when the commander has play data and there is no dollar budget or owned-only limit (ui/storage.js genRun1). Frozen
snapshot data: cards, EDHREC pages, Commander Spellbook combos, pinned card strength. One printing per card, so printing
scenarios are PENDING.

## Scenarios

| # | Scenario | Checks | Where | Baseline |
| --- | --- | --- | --- | --- |
| 1 | Web-slinging strategy | S01-a commander facts read the back face's web-slinging grant · S01-b ≥15 legendary nonland cards · S01-c legal deck | run.js | GAP, GAP, PASS |
| 2 | ETB and recast payoffs | S02-a/b ≥12 cheap (MV ≤3) creatures with enter value (own aims / re-cast aim) · S02-c cast payoffs (INFO) | run.js | GAP 4, GAP 3 |
| 3 | No unproductive bounce | S03-a/b ≤3 cards returning your own permanents (own aims / re-cast aim) | run.js | PASS 1, PASS 3 |
| 4 | Spider-Man universe creatures | S04-a every creature from spm/spe under the set rule · S04-b still legal · S04-c creatures-only universe rule | run.js | PASS, PASS, PENDING |
| 5 | Unrestricted support cards | S05-a noncreature cards may come from any set under a creatures-only rule | run.js | GAP (0 of 28: the only rule restricts the whole deck) |
| 6 | Strict $100 budget | S06-atr/edg/gha Budget deck ≤ $100 and legal · S06-mid budget kept at Mid too · S06-pd value per dollar | run.js | PASS ×3, GAP ($209), PASS (S06-pd: improvePlan cheaper goal, same job, ≤60% price, ≥$1 saved) |
| 7 | Unlimited Apex | S07-* legal, no budget applied, 9 commanders | run.js | 7 PASS, 2 FAIL (defect A) |
| 8 | Owned cards only | S08-a every nonbasic owned · S08-b legal · S08-c cost to complete | run.js | GAP (today's option fills gaps with unowned cards by design), PASS, $3.78 |
| 9 | Infinite combos prohibited | S09-a setting keeps complete combos out · S09-b split combos found | run.js | PENDING (11 combos in 9 Apex decks) |
| 10 | Combos permitted and verified | S10-a counted combos inside identity · S10-b setting with pieces and steps | run.js | PASS, PASS (S10-b: Combo focused = Wanted, winning combo with pieces and result text) |
| 11 | Ten rejected, refill to 100 | S11-a back to 100 · b legal · c ramp/draw/removal/wipes restored · d lands ±1 · e build contract and review | run.js (engine refillPlan since Phase 07; fillDeck before) | PASS ×4, PENDING; Phase 07: PASS ×5 (more in suite/v4/review.js, review-ui.mjs) |
| 12 | Accepted cards kept | S12-a every accepted card still there | run.js | PASS |
| 13 | Rejected cards excluded | S13-a refill never brings one back · S13-b new generation leaves them out | run.js | PASS, FAIL (defect B) |
| 14 | Theme printing over budget | S14-a off-theme printing chosen, chip shown | run.js | PASS (real universe data + ui/printing.js, synthetic printing prices) |
| 15 | Cheapest vs theme Buy List | S15-a choice per card, extra cost shown | run.js | PASS (prtBuyHtml / prtBuyNote, synthetic theme price) |
| 16 | No auto-save before confirm | browser: generate, swap, regenerate; saved list unchanged until Save | ui.mjs | PASS ×4; S16-b GAP: a Swap on an unsaved deck saves it (ui/events.js about line 2428; Phase 02 changes this) |
| 17 | Optimise without overwrite | S17-a working out upgrades leaves the deck untouched · S17-b proposal, compare, keep old version | run.js | PASS, PENDING |
| 18 | Conflicting requirements | S18-a impossible $15 budget kept or reported · S18-b set rule never broken · S18-c player told instead of basics | run.js | PASS (reported in Review: "Over your budget by $77.50"), PASS, PASS (35 basics) |
| 19 | Commander legality | S19-a every generated deck passes validateDeck · 5 bad decks caught (off-colour, duplicate, not legal, 99 cards, non-legendary commander) | run.js | FAIL (defect A), PASS ×5 |
| 20 | User data preserved | browser: seeded profile (decks, collection, buy list) survives load and reload in both apps | ui.mjs | PASS (cc.deckProfile byte-identical) |
| 21 | Gameplay unchanged | S21-a no frozen file changed (freeze-check.sh or the same inline) · game Node suites at baseline counts | gameplay.sh | PASS ×7 |
| 22 | Gameplay navigation | browser: home → game setup, home → Deck Builder (My Decks) still work, Deck Builder home pill returns · Test Deck (S22-g..q, Phase 12): a saved deck's Test Deck opens Guided Play Player Setup with that deck and commander in seat 1, seat 2 open, hand-off used once, the full saved list reaches the game; unsaved drafts and non-Commander decks refused | ui.mjs | PASS ×17 (6 Dec, Phase 12 branch) |
| 23 | iPhone layout | browser 393×852: no sideways overflow, key buttons in view, no page errors (portrait shows the rotate screen; landscape 852×393 too); Test Deck button and the setup it opens | ui.mjs | PASS |
| 24 | iPad layout | browser 1180×820 landscape: the same, Test Deck included | ui.mjs | PASS |
| 25 | Critical staples never lost (owner, 6 Dec) | S25-a Sol Ring, Arcane Signet (coloured decks), Command Tower (2+ colours) in every deck the run builds or refills, unless the deck's own rules rule them out (legality, colours, set / universe / owned-only rule, player exclusion) · S25-b the same with the Phase 03 strategy settings on (UP.ledger, stratOpt, stratPayN) · S25-c staples in the bottom quarter of the card-strength ranking (INFO: a weakest-first cut would take them) | run.js | see the latest run |

## Benchmark commanders

| Commander | Mechanic / archetype, colours |
| --- | --- |
| Peter Parker // Amazing Spider-Man | recast / web-slinging, GWU, no play data |
| Atraxa, Praetors' Voice | proliferate / counters, WUBG |
| Wilhelt, the Rotcleaver | sacrifice / zombies, UB |
| Edgar Markov | tribal vampires / tokens, RWB |
| Ghalta, Primal Hunger | big creatures, mono G |
| Urza, Chief Artificer | artifacts, WUB |
| Anikthea, Hand of Erebos | enchantments / reanimation, WBG |
| Kardur, Doomscourge | goad / politics, BR |
| Hazel of the Rootbloom | tokens / copies, BG |

`run.js bench` prints, per Apex deck, the cost-versus-payoff counts the directive names (section 6): sacrifice outlets vs
token makers, landfall vs extra land drops, lifegain vs lifegain payoffs, discard vs discard payoffs, proliferate vs
counter sources, cards that return your own permanents, lands, cost. They are text-pattern counts for comparing engines,
not quality scores; thresholds wait for owner decision 7.

## Defects found in the live build (baseline FAILs), fixed 6 Dec (owner: "i want all the bugs fixed")

- **A. Off-colour basic land in Apex decks** (S07-wil, S07-kar, S19-a). The strength finish's mana guard
  (engine/strength.js, `strFinish`) picked the basic for the colour with the biggest shortfall over all five colours; when
  every colour's want equals what it has, the sort kept W first and added a Plains, even to UB and BR decks (Wilhelt,
  Kardur). Fix: only the deck's own colours, most needed first, and when a land of one colour does not improve the practice
  games the next colour is tried (before, the guard stopped at the first colour). Effect on the 9 benchmark Apex decks:
  Wilhelt and Kardur get an in-colour basic instead of the Plains; Edgar Markov and Urza get one more land where the second
  colour helped (Edgar 37 lands, Urza 36); the other 5 decks are identical.
- **B. Generation brings back excluded cards** (S13-b). With ten cards in `dismissed`, a new Edgar Markov generation put
  back 2 (Viscera Seer, Captivating Vampire): the cheaper stand-ins the generator works out per slot (engine/generator.js,
  `buildPlanG` pool, used by the Apex-best pass) did not skip dismissed cards, and addCard then cleared them from the list.
  Fix: dismissed cards are left out of that pool. Refill already honoured the list (S13-a).
- Not a defect: S08-a (owned-only adds unowned cards) is the existing option's design ("uses your library first, then
  fills the gaps"); a strict owned-only rule is V4 work (GAP).
