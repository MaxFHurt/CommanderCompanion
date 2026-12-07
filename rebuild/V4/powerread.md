# Power reading next to the deck score (ideas/powerread)

7 Dec 2026. Numbers first, nothing switched on, no app code changed. Probes: `deck/tools/tests/suite/powerread/`
(`feat.js` per-deck signals, `ana.py` the analysis; run from `proto/tests` after `setup.sh`).

## Data

1,869 real Archidekt decks with a declared bracket (26 commanders, test-data corpus; 95-101 cards). Declared: 744 Bracket 2,
867 Bracket 3, 247 Bracket 4, only 6 Bracket 1 and 5 Bracket 5, so in practice the test is 2 / 3 / 4.

## What the app already shows

The deck view already shows a bracket track right above the score (`ui/upgrades.js` bracketHtml): Bracket 2 with no Game
Changers, 3 with one to three, 4 with more or any mass land denial. That rule matches the declared bracket on **73.5%** of the
decks (Bracket 2: 97%, 3: 61%, 4: 50%), rho 0.65.

## Signals against declared bracket (Spearman)

| signal | all decks | within commander | same app bracket 2 | same app bracket 3 |
|---|---|---|---|---|
| Game Changers | 0.64 | 0.62 | - | -0.04 |
| price (log) | 0.48 | 0.45 | 0.16 | 0.04 |
| card strength in strong decks (mean) | 0.45 | 0.44 | 0.03 | 0.04 |
| strongest 20 cards' strength | 0.45 | 0.45 | 0.06 | 0.04 |
| staple use (overall rank) | 0.36 | 0.30 | 0.00 | -0.02 |
| winning combos | 0.38 | 0.35 | 0.22 | 0.21 |
| tutors | 0.32 | 0.34 | 0.10 | 0.08 |
| fast mana (beyond Sol Ring, Signet, Fellwar, Mind Stone) | 0.31 | 0.31 | 0.04 | 0.11 |
| lands | -0.28 | -0.26 | -0.17 | -0.16 |
| this commander's play rate / synergy | -0.19 / -0.22 | | | |

Staple use, card strength and price track bracket mainly because strong decks hold more Game Changers. Among decks with the
same Game Changer count they say almost nothing (rho 0.00-0.06); combos, lands and price say a little.

## Estimated bracket, each commander scored by a model fitted on the other 25

| reading | matches declared | Bracket 2 / 3 / 4 found | rho |
|---|---|---|---|
| app now (Game Changers, MLD) | **73.5%** | 97 / 61 / 50% | 0.65 |
| price only | 60.0% | 65 / 73 / 1% | 0.47 |
| card strength only | 58.7% | 64 / 66 / 20% | 0.46 |
| staple use only | 52.0% | 48 / 70 / 3% | 0.35 |
| Game Changers + staples + strength + price | 71.5% | 93 / 65 / 33% | 0.64 |
| every signal (incl. combos, tutors, fast mana, curve, lands) | 71.3% | 91 / 65 / 37% | 0.66 |
| every signal + this commander's play data | 71.8% | 90 / 66 / 39% | 0.66 |
| app bracket, moved up one step when the other signals say so | 73.1-73.4% | | |

Within one Game Changer bracket the other signals tell "declared one higher" apart with AUC 0.64 (app Bracket 2) and 0.67
(app Bracket 3): better than chance, too weak to move a deck's bracket (of the decks moved, 56-58% were right).
Without play data (NODATA=1) the numbers are the same.

## Reading

No power reading built from staple use, strong-deck play and price predicts declared brackets better than the Game Changer
bracket the app already shows next to the score. Declared brackets on Archidekt follow Game Changer counts closely (Archidekt
suggests a bracket from them), so this corpus cannot validate a finer strength number; anything beyond the Game Changer rule
would ship unproven. Nothing was built into the app.
