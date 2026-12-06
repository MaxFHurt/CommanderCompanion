# V4 Phase 03: Strategic intelligence, design

Status: design for the owner's review, 6 Dec 2026. Nothing built. Every change below sits behind a new `UP` switch that
defaults to 0, so live results stay the same until a switch is measured and approved. Gameplay code (`rebuild/src`) stays
frozen: plan facts keep reading it through `tools/plan-facts.mjs`, which is Deck Builder code.

## 0. Where we start (checked in the code, not only taken from the audit)

- **Commander faces.** `tools/plan-facts.mjs` cardFacts does loop over `card_faces`, and `library.js fromScryfall` joins both
  faces' text into `c.o` (with ` // ` between them). The back face is lost for a narrower reason: the `KW` table only matches a
  line that *starts* with the keyword (`/^web-slinging\b/`). "Each legendary spell you cast that's one or more colors has
  web-slinging {G}{W}{U}" is a grant, not a keyword line, so it gives no fact. `core.js commanderEngine` and
  `library.js detectStrategy` have no pattern for granted costs either, and `frontType` (front face type line) feeds
  `planFacts`' type facts and `isFinisher`. Today's facts for Peter Parker // Amazing Spider-Man are `genmto gtkmto wens-o`:
  only the front face's 2/1 Spider token.
- **Re-cast chain.** `CHAINS.recast` has E `/^gth[sm][cp-]/`, so anything that returns your own creature to hand is an
  enabler at full weight, and P `/^wens|^wcam/`. Peter Parker's own `wens-o` puts the commander on the payoff side (x3). The
  chain is then thin on enablers (`E < P/2`), `chainThin` returns its E side, and the `UP.chainGen` loop in
  `generator.js buildPlanG` (lines ~538-600) adds bounce cards. That is SPM-04's failure.
- **Per-card value is additive.** `upgrades.js baseScoreRaw` adds `kA * AIM_K * AIM_W[i] * matchAim` per aim; `strength.js
  strValue` adds `UP.chain * chainBonus`; `score.js evaluateDeck` takes `UP.chainSyn` of `chainSyn`. None of them falls as a
  side fills. The only marginal logic is `recommend`'s `bonus()` for ramp/draw/removal/wipe and finishers/protection
  (`def[r]`, `UP.over`), which is linear up to the target and a flat penalty past it.
- **Quality measures:** bench.js agreement@5 (what players add to precons), tourney.js match/core, genstrong.js, deck score
  and practice-game power. None of them checks that a deck's plan is coherent.

## 1. Cost facts and a resource ledger per chain

### 1.1 Facts vocabulary extension (plan-facts.mjs, read by plans.js)

The 6-character code stays (kind · event · side · what · repeat). Additions are chosen so that **no existing CHAINS regex
matches them**: with every new switch off, `planOf` reads exactly what it reads today, even after the table is regenerated.

| New code | Meaning | Read from |
| --- | --- | --- |
| kind `c` (cost) | what playing or using the card takes from you | `costGives` (activated costs) and the KW table |
| `cthmc1` / `cthmp1` | returns your creature / permanent to hand as a cost (web-slinging, ninjutsu, Kor Skyfisher's enter trigger) | KW + `bounce` on `sourceId`-less own scope with "enters" trigger |
| `cscmc1` `cscmp1` `cscml1` | sacrifices your creature / permanent / land as a cost | `costGives` today emits `gscm*`; it will emit both |
| `cdcm-1` | discards as a cost | `costGives` |
| `cgym-o` | exiles your graveyard (delve, escape) | KW |
| `clpm-1` | pays life | activated costs `Pay N life` |
| event `ak` (alt cost granted), what `g` (legendary), `h` (historic), `c`, `-` | e.g. `gakmg1` = gives your legendary spells an alternative cost | new GRANT patterns |
| event `pr` | proliferate, kept apart from `gctm-` (a multiplier, not a counter source) | `givesOf` case `proliferate` |
| type fact `gcamgo` (src `y`) | the card is a legendary spell | `planFacts` type line, **every face** |

`gctm-` stays emitted for proliferate as well while `UP.ledger` is 0, so the counters chain is unchanged.

A second, small table goes next to `PLAN_FACTS` in the generated `plan-facts.js`: `PLAN_COST` (name → compact string), because
a 6-character code cannot hold numbers. Format per entry: `ak:GWU:g+col` (alt cost {G}{W}{U} for colored legendary spells),
`mv:<n>` where the ledger needs the paid cost. Only a few hundred cards need it (alt costs, grants, cost-reducers).

Grant patterns (new, in plan-facts.mjs next to `KW`): `/\b(\w+) spells? you cast[^.]*\bha(?:s|ve) (web-slinging|ninjutsu|
flash|convoke|affinity|cascade|improvise|delve)\b/` → `gak m <class> 1` plus the cost string. The same pattern lets
`gakm-1` cover "spells you cast have convoke" and similar, so it is not a Spider-Man special case.

### 1.2 The ledger

New function `ledgerOf(d)` in `plans.js`, cached on `planOf`'s result like `CH_THIN`. For each detected chain it keeps
stocks and per-cycle flows in six units:

- **cards** (C) · **mana** (M) · **board** (B: a permanent on the battlefield) · **tokens lost** (T) · **life** (L) ·
  **tempo** (S: a turn of a creature that cannot attack or block because it was re-cast or blinked at sorcery speed).

One exchange table converts them into one value unit (V), in `UP` so it can be swept: `C = 1`, `M = 1/3`, `B = 0.5`,
`token = 0.4`, `L = 1/8`, `S = 0.25`. These numbers are **guesses**; the batch that adds them measures them on the practice
games (`practice.js simulate`) before any is used in a pick.

For each card on a chain the ledger reads produce/consume from facts:

| Chain | Consumes (cost) | Produces | Net-positive when |
| --- | --- | --- | --- |
| recast | the returned permanent's board presence and re-cast mana; a returned token is lost (T); the cost card itself if it is a spell (C) | the returned card's enter/cast value; mana saved by an alt cost | mean margin over the deck's **return targets** > 0 and at least `UP.ledN` (6) good targets |
| blink | a card for one-shot blink spells; nothing for repeatable ones | enter value of targets | as recast, tokens are lost |
| aristocrats | fodder (B or token) per sacrifice | death/sac triggers, outlet effect | fodder producers ≥ outlets' demand over 5 turns |
| discard | a card per discard unless the outlet draws first | madness, flashback/escape, reanimation targets, discard payoffs | profitable targets ≥ `UP.ledN`, or the outlet is a loot |
| lifegain | nothing | life (low value alone) | a benefit exists: `wlg*` payoffs or a life-matters finisher; else the gains count as L only |
| landfall | land drops | landfall triggers | expected triggers per turn ≥ 1.3 (1 natural + extra drops, fetches count 2) |
| counters | counter placement | counter payoffs; proliferate multiplies counters already there | proliferate is valued by counter sources in the deck, not on its own |
| tokens, spells, graveyard, handsize, drawpunish | as today | as today | as today (ledger reports, no cost) |

A card's **enter value** is read from the gives facts on the same card (draw `gdr`→1 C, a token `gtk`→0.4, removal role
from `tags(c).roles`→1 C, ramp→1 M per turn left). This is coarse; it is the weakest part of the model and is measured
against the practice games before it steers picks.

**A loop is net-positive** when its cycle (enabler + one payoff + one fodder/target, drawn from the deck's own population,
weighted by `sideW`) has a positive V margin and the stocks stay ≥ 0 over five simulated turns of counts (not a game
simulation, just stock arithmetic). A chain with a negative margin is still shown in the Game plan read-out, marked "costs
more than it gives here", and gets no generator help.

**Enabler weight with the ledger** (`UP.ledger` on): `sideW(c, ch.E)` for recast and blink becomes
`w * clamp(margin/1V, 0, 1)` for cards whose facts include a `c` cost or a plain own-bounce `gth`. So a one-shot "return
target creature you control" spell, which costs a card, only counts when the deck's targets are worth it.

### 1.3 Peter Parker under the ledger

- Facts after batch 1: front `genmto gtkmto wens-o`; back `gakmg1` with `PLAN_COST` `ak:GWU:g+col`; type `gcamgo`.
- The commander's own grant creates a candidate chain **legendary** (new `CHAINS` row: E = `/^gcamg/` legendary spells,
  P = `/^gakmg|^wcamg/`), with the commander on the P side.
- Web-slinging is an alt cost whose cost is `cthmc1`: return a **tapped** creature. Per cast: saves `max(0, mv - 3)` M on
  the legendary spell; costs the returned creature's board presence and re-cast mana; gains its enter value on re-cast. If
  the returned creature is a token (the front face's own Spider token, any token maker), it is lost: T.
- Margin for a 6-mana legendary returning a 2-mana creature with an "enter: draw a card": +1 M (saved 3, re-cast 2) + 1 C
  − 0.5 B for a turn − 0.25 S ≈ +1.1 V: positive. Returning a token: +1 M − 0.4 − 0.25 ≈ +0.35 V, small, and the token is
  gone for good. Returning a 2/2 vanilla: about 0.
- Therefore the generator wants: colored legendary spells, weighted toward high mana value (SPM-02, ≥ 15); cheap creatures
  with enter or cast value (SPM-03, ≥ 12); few bounce spells (SPM-04, ≤ 3), because a bounce spell is a card spent for one
  re-cast and the commander already supplies the bounce. The recast chain's E side is no longer "thin" when web-slinging
  provides the returns, so `chainThin` stops asking for bounce.

## 2. Marginal card value

### 2.1 Model

A deck state `st = deckState(d)` holds, for each **role** `r`, the current weighted count `n_r`:
core roles (ramp, draw, removal, wipe from `targetsOf`/`roleNeeds`), routes (fin, prot from `routeNeeds`), each aim
(`matchAim ≥ 0.7`, weighted by `matchAim`), and each chain side (`E`, `P` weights as in `planOf`, ledger-adjusted).

Each role has a value curve `V_r(n) = A_r * (1 - exp(-n / τ_r))`, with `τ_r` set so that the role's target `T_r` reaches
`UP.margSat` (0.85) of `A_r`. For chains, sides are complementary: `V_ch = A_ch * f(E) * f(P)` with the same concave `f`,
so an enabler is worth little without payoffs and vice versa (what `chainFull` already does for the deck score, now per
card). A card's marginal value is

`marg(c | st) = Σ_r [V_r(n_r + w_r(c)) - V_r(n_r)]` for adds and `V_r(n_r) - V_r(n_r - w_r(c))` for cuts,

plus, past a role's ceiling `1.4 T_r`, a small dilution term (−`UP.over`, as today). `A_r`: core roles keep today's
`recommend` scale (2-4 points), aims take `AIM_K * AIM_W[i]` times the aim's target count, chains `UP.margCh`.

### 2.2 Where it plugs in (one code path)

`baseScore` is memoised on settings, **not on the deck's cards** (the `BSM` key), so the deck-dependent part must stay
outside it. Plan:

1. New `engine/marginal.js` (added to `files.json` engine list): `deckState(d)` (cached like `PLANC`, incremental
   `stAdd(st, c, q)` / `stCut`), `margOf(st, c)`, `margCut(st, c)`, and `margBound(c)` (the first copy's value, for the
   search bound).
2. `baseScoreRaw`: with `UP.marg` on, the aims term becomes a base fit only (`UP.margA` share, default 0.3); the rest
   moves into `marg`. The memo stays valid because `UP` values are in its snapshot (`upSnap`).
3. `upgrades.js recommend`: `bonus(c)` becomes `margOf(st, c)` (it already updates `def` after each pick; it will call
   `stAdd`). `p.ub` uses `margBound` so the early `break` in the pick loop stays correct. This one change covers
   **generate** (`buildPlanG` → `fillDeck`), **fill/refill** (`fillDeck`) and the Phase 07 Refill to 100.
4. Cuts and **replace**: `buildPlanG`'s weakHere loop, the theme pass and the thin-side loop rank cuts by
   `baseScore + margCut` instead of `baseScore` alone; `chainCutOk` stays as a hard guard. The thin-side loop becomes
   redundant when `UP.marg` is on (a thin side's marginal value is already high), so it is skipped then.
5. **Upgrades**: `strength.js strValue`'s `UP.chain * chainBonus` is replaced by `UP.margU * marg` for the swap's add
   minus the cut's `margCut` (one swap = one cut + one add, on the same state).
6. Deck score: unchanged in Phase 03 (it already saturates synergy via `synCap`/`synPlan`). A per-card marginal reading in
   `evaluateDeck` is listed as a later option, not built.

Risk: `recommend` is the hot loop (up to 400 picks over the library). `margOf` must be a few array reads per card: role
weights per card are precomputed once (`rowW` pattern) and the state is a flat array.

## 3. Commander analysis and strategy options

New `strategyOptions(d)` in `plans.js` returns 2-4 candidates
`{id, label, aims: [...], source: 'facts'|'edhrec'|'both', why, engine: 'E'|'P'|'EP', winHint}`:

1. **From facts, every face** (primary): for each `CHAINS` row (including the new `legendary` row) where the commander's
   own-text facts (any face, `src !== 'y'`) put it on a side, a candidate `plan:<id>`; strength = repeat (1 vs o) +
   both sides (EP) + ledger margin sign. A back face reached by a transform cost is weighted by
   `UP.faceB` (0.8): it needs mana before it works (Peter Parker transforms for {1}{G}{W}{U} at sorcery speed, and returns as
   the front face from the command zone).
2. **Tribe** from `detectStrategy` (unchanged) as a candidate when the commander rewards a type.
3. **EDHREC themes** (`EDH.tags`/`tmap`) as the secondary signal: a theme whose fact reading agrees with a facts candidate
   merges into it (`source: 'both'`, ranked first); a theme without agreement is kept only when its share of the commander's
   decks is ≥ `UP.stEdh` (15%); with no play data (Peter Parker in the frozen snapshot) only facts are used.
4. Ranked, deduplicated, capped at 4; the first is today's default.

Mapping to the contract: `contractOf(d).strategy` gains `id` (the chosen option's id, or `''` for today's aims) and
`options` is **not stored** (it is computed from the commander and data and would go stale). `strategy.aims` stays the
applied list, so old decks read the same. The Deck Architect (Phase 04) shows `strategyOptions(d)`; choosing one writes
`d.contract.strategy = {id, aims, chosen: true}`. In Phase 03 the options appear only in tests and in the existing
`buildThemes` suggestions behind `UP.stratOpt`.

Peter Parker: (1) Legendary spells with web-slinging (`plan:legendary` + `plan:recast`, facts, engine P); (2) creatures and
tokens entering (front face token, weak, `plan:tokens`); (3) Hero creatures/Marvel on theme (`themeOf`, set family) if the
type count supports it. No EDHREC candidate in the frozen snapshot.

## 4. Win-condition check

What counts as a **route** (each a distinct way the game ends):

1. A complete winning combo in the deck (`combosOf(d).full` with `win`).
2. A text finisher (`finByText`: mass pump, extra combats, drain, "win the game", reanimation engine with `UP.reF`).
3. A chain that converts to damage: a detected, net-positive chain whose payoff side includes damage or life loss to
   opponents (aristocrats drain, landfall damage, spells "deals damage to each opponent", proliferate onto poison or
   planeswalkers).
4. Commander damage: commander power ≥ 5 with evasion, plus ≥ 6 equipment/auras/pump that target it.
5. Big evasive threats (`isFinisher` by size) count `UP.bsF` (0.5) each, as in the score today.

**Verification:** a route counts only when its supports are in the deck: every combo piece; a finisher's chain fed (the
chain is detected and not net-negative); a drain payoff with fodder ≥ `UP.ledN`. The check passes with ≥ 2 independent
routes, or 1 route plus ≥ 2 tutors that find it. Returns `{ok, routes: [{kind, cards, support, missing}]}` from new
`winCheck(d)` in `score.js` next to the routes reading; it does **not** change the routes score in Phase 03.

**Explanation to the player** (Build stats, under the Game plan read-out; wording chosen, owner may edit): "How this deck
wins: 1. Drain with Blood Artist and Zulaport Cutthroat, fed by 11 token makers. 2. Craterhoof Behemoth." When it fails:
"Only one way to win: Craterhoof Behemoth. Add a second, such as …" with the top `winCheck` add from the marginal values.

## 5. Rollout and measurement

**Switches (all default 0):** `UP.ledger` (cost facts + ledger weights), `UP.marg` with `UP.margA`, `UP.margCh`,
`UP.margU`, `UP.margSat`; `UP.stratOpt`; `UP.winChk` (read-out only); exchange rates `UP.ledC/M/B/T/L/S`, `UP.ledN`,
`UP.faceB`, `UP.stEdh`.

**Benchmark commanders** (proposal; owner decision 7 is still open): Peter Parker // Amazing Spider-Man; Korvold,
Fae-Cursed King; Tatyova, Benthic Druid; Anje Falkenrath; Atraxa, Praetors' Voice; colorless: Kozilek, the Great Distortion
(its discard-to-counter needs profitable discard targets: a good test of section 1); five-color: Jodah, the Unifier (a
second legendary-spells reading, so the Spider-Man fix is not a one-off).

**Plan checks** (new `tools/tests/suite/v4/planchecks.json`, run by a new `v4/strategy.js` that generalises
`v4/spiderman.js`; Apex and Budget, own aims and the top strategy option; thresholds are proposals):

| Commander | Must contain | Must avoid |
| --- | --- | --- |
| Peter Parker | web-slinging grant in facts; ≥ 15 colored legendary nonland; ≥ 12 creatures mv ≤ 3 with enter/cast value | > 3 own-bounce cards; token makers counted as re-cast targets |
| Korvold | ≥ 6 sac outlets or sac-as-cost; ≥ 12 fodder makers (Treasure, Food, Clue, fetches) | outlets > fodder makers; aristocrats chain marked net-negative |
| Tatyova | ≥ 8 extra-land-drop or land-to-battlefield cards; ≥ 38 lands | landfall payoffs > 2× extra-drop cards; lifegain offered as a strategy without payoffs |
| Anje Falkenrath | ≥ 8 madness / discard payoffs; ≥ 6 loot/rummage outlets | discard outlets that draw nothing > 3 |
| Atraxa | ≥ 12 counter sources (+1/+1, planeswalkers, poison) | proliferate cards > counter sources / 2 |
| Kozilek, the Great Distortion | ≥ 8 cards drawing or filling the hand | cards that discard without a counter use |
| Jodah, the Unifier | ≥ 20 legendary nonland | — |
| all | `winCheck` ok; deck validates; no hard rule broken | — |

**Old metrics beside them:** every run prints one table per switch setting: plan checks pass/fail (the gate), then
bench.js agreement@5 (tune/test), tourney.js match/core, genstrong.js strongTyp/core, plancheck.js, deck score and practice
power, each as a delta against `v4-baseline`. Whether a strategy gain may be traded against a drop in agreement is owner
decision 6: until answered, any old-metric drop is reported and the switch stays off.

**Scripts to extend:** `v4/spiderman.js` (STRICT on after batch 2; becomes the Peter Parker row of `v4/strategy.js`);
`plancheck.js` + `plans/LABELS.md` (new chain `legendary`, a "net-negative" column); `gensym.js` (print the ledger and
strategy options); `bench.js`, `tourney.js`, `genstrong.js` unchanged but run with `UP='{...}'`; `accept.js` and
`semantics.js` as regression. Per CLAUDE.md usage rules, bench/tourney/genstrong are large jobs: run them alone, once per
batch.

## 6. Batches

| # | Work | Files | Tests | Risks |
| --- | --- | --- | --- | --- |
| 1 | Facts: grants (`gak*`), cost kind `c`, `pr`, legendary type fact on every face, `PLAN_COST`; plan-check runner with known gaps | `tools/plan-facts.mjs`, `plan-facts.js` (regenerated), `plans.js planFacts` (parse `PLAN_COST`), `tools/tests/suite/v4/strategy.js`, `v4/planchecks.json` | SPM-01 passes; plancheck, bench identical with switches off | Regeneration drifts other cards' facts (the engine changed since the last table): diff the table and run plancheck before/after; Scryfall blocked in the cloud, but `~/.cache/cc-plan/cards.json.gz` exists |
| 2 | Ledger + ledger-weighted recast/blink enablers, `legendary` chain, `chainThin` respects ledger (`UP.ledger`) | `plans.js` (ledgerOf, CHAINS row, sideW), `generator.js` thin loop guard | SPM-04 passes with `UP.ledger=1`; plancheck; LABELS rows for Silk, Web Weaver stay right | Exchange rates are guesses; the `legendary` chain may show for incidental legends (threshold: commander on a side or ≥ 12 legendary) |
| 3 | Marginal value (`UP.marg`) in recommend, cuts, upgrades | new `engine/marginal.js`, `files.json`, `upgrades.js` recommend/baseScoreRaw, `generator.js` cut passes, `strength.js strValue` | SPM-02/03; all plan checks; bench/tourney/genstrong deltas (run alone) | Largest change; speed of `recommend`; `p.ub` bound; may lower agreement@5 (players add staples regardless of saturation) |
| 4 | Strategy options (`UP.stratOpt`), contract `strategy.id` | `plans.js strategyOptions`, `reading.js buildThemes`, `contract.js` | v4/contract.js extended; options for the 7 commanders printed and checked by hand | EDHREC agreement rules are heuristic; contract change must keep old decks reading identically |
| 5 | Win-condition check + read-out text (`UP.winChk`) | `score.js winCheck`, `ui/deck.js chainsHtml` | plan checks' `winCheck` row; UI test for the read-out; DEVICE_CHECKS entry | Route detection by text has misreads; independence of routes is approximate |

Order: 1 → 2 → 3, then 4 and 5 can run in parallel (different files). Batch 3 is one large item on its own, per the batch
rules.

## 7. Uncertain

- The exchange rates and enter-value reading (section 1.2) are not grounded yet; the practice-game simulator does not
  model most triggers, so calibration may need hand-labelled decks instead.
- Saturation curves trade against agreement@5: real upgrade lists are not saturation-aware, so the main old metric may drop
  even when decks improve. Owner decision 6 decides how to weigh that.
- Grant patterns cover alt costs written as "spells you cast have X"; other wordings (cost reducers, "may cast from")
  remain uncovered until the long tail is read.
- Benchmark commanders and thresholds are proposals until owner decision 7.
