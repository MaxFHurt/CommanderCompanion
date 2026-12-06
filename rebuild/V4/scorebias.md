# Deck score: fair to decks built around their commander (ideas/scorebias)

6 Dec 2026. Setting `UP.qCmd` (off). Code: `deck/engine/score.js` qcOn / qcVal / qcAnchor. Probes: `deck/tools/tests/suite/scorebias/`.

## What was found

1. **The score the page shows already weighs this commander's play rate** (card strength, `UP.strPopW` 0.7 since 22 Nov).
   With play data, the app's builds of the 8 benchmark commanders read 91-97, a deck of the spells most of the commander's
   players run ("cons") 83-95, and a deck of the most played spells in all of Commander ("good") 51-78.
2. **The popularity bias is in the plain score** (`evaluateDeck` without `opt.str`: the generator's swap checks, upgrade gains
   through `qualVal`, and what `v4/strategy.js` prints). Its quality part is overall EDHREC rank only. Anje with play data:
   app build 40, cons 1, good 100. Kozilek: 72, 64, 100.
3. **Without play data nothing replaces it honestly.** On 49 commanders with saved pages, with their data hidden, overall rank
   finds 14.5 of the 60 cards their players run most; the best mix of plan fit, engine fit and strength finds 15. In the
   no-data context the plain total ranks the five benchmark decks against real players' agreement (rho -0.34), and a plan-fit
   term makes that worse (-0.45 to -0.56). So no-data scoring is left alone.
4. **Popularity is what tracks power.** On 2,600 real decks (26 commanders, declared brackets) the plain quality part
   correlates 0.30 with bracket and 0.48 with price. Replacing it with play rate takes that to about 0 (negative for 17-18 of
   26 commanders). So play rate is added as a third way to be "proven", never swapped in.

## The candidate

With play data, a spell's quality value is the best of: overall play (as before), strength in strong decks (`cardStrength`),
and `qCmd` x min(1, play rate with this commander / `qCmdK` 0.3), precon copies taken out. CORE staples keep 1. Anchors
refitted on the 2,600 decks. No play data: unchanged.

| | old | qCmd 0.4 | qCmd 0.5 |
|---|---|---|---|
| real decks: rho(quality, bracket) | 0.297 | 0.278 | 0.213 |
| real decks: rho(quality, price) | 0.476 | 0.395 | 0.289 |
| real decks: rho(quality, players' agreement) | 0.246 | 0.536 | 0.678 |
| spread of the typical deck's quality between commanders (points) | 13.1 | 9.6 | 10.9 |
| benchmark, plain total: app build (mean of 8) | 90.1 | 92.0 | 92.5 |
| benchmark, plain total: cons | 87.3 | 89.4 | 90.7 |
| benchmark, plain total: good stuff | 68.9 | 68.9 | 68.9 |
| benchmark, plain total: no-data engine's build, scored with data | 84.0 | 81.4 | 79.2 |
| Anje plain quality: app build / cons / good | 40 / 1 / 100 | 95 / 69 / 100 | 100 / 89 / 100 |
| shown score, same decks | 94.5 | 94.5 | 94.5 |
| regenerated app builds: shown score / players' agreement | 94.5 / 0.392 | 94.5 / 0.389 | 94.4 / 0.391 |
| regenerated: cards changed (of 8 decks with data) | - | 0-12, 4 decks unchanged | 0-12, 3 unchanged |
| plan checks (v4/strategy.js, 33) | 30 | 30 | 29 (Anje loot outlets 5, want 6) |
| Sol Ring / Arcane Signet in every regenerated deck that can use them | yes | yes | yes |

Setting off: the 16 generated decks and 32 scores are identical to before.

Also off against qCmd 0.4: v4reg engine suite 36 passed, 0 failed, 7 gaps both ways; upgrade-pick benchmark (bench.js tune,
TIER=apex) identical line for line (the picks come from the strength builds, which do not read the plain quality part).

## Reading

qCmd repairs the plain score's reading for commanders whose own cards are played nowhere else, without lowering any deck of
widely played cards. It does not change the score players see, and regenerated decks come out with the same shown score and
the same players' agreement, so there is no measured gain for players from switching it on. Owner decision pending (6 Dec).
The clearer fix for test tools that quote the plain score (`v4/strategy.js`) is to print the shown score beside it.
