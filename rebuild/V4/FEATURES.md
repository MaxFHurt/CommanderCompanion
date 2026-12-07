# V4 feature inventory

From the Phase 01 audit (6 Dec 2026, Build 124). Classes: Reusable, Improve (exists, needs work), Partial, Missing,
Redundant, Investigate. Update a row when a phase changes it, with the build.

| V4 capability | Today (file · function) | Class | Phase |
| --- | --- | --- | --- |
| Generate a deck from a commander | `deck/ui/deck.js` openGenerate, `ui/events.js` gen-go, `ui/upgrades.js` startPlan, `engine/generator.js` buildPlanG | Improve | 05 |
| Commander analysis | `engine/core.js` commanderEngine (regex), `engine/plans.js` chains | Improve | 03 |
| Strategy choice | up to 3 mechanics (EDHREC themes or plan: chains), Best overall / Theme first | Partial | 03-04 |
| Natural-language intent | none | Missing | deferred (decision 10) |
| Build contract | deck fields; `engine/contract.js` contractOf (reader, Phase 02) | Partial | 02-04 |
| Functional card roles | `engine/library.js` tags; plans.js enabler/payoff sides | Improve | 03 |
| Deck-level evaluation | `engine/score.js` evaluateDeck; `engine/strength.js` one power measure | Reusable | 03 |
| Adaptive land and role counts | landTarget; roleNeeds (EDHREC) else 37/10/10/8/3 | Improve | 03 |
| Price levels | TIERS Budget <$3, Mid <$12, Apex | Improve | 04 |
| Total budget | Budget level only: genBudget, fitBudget | Partial | 04, 08 |
| Unlimited / strict / out-of-pocket budget | Apex uncapped; owned cards at any price in replacements | Partial | 04, 09 |
| Five-position sliders | none | Missing | 04 |
| Color preferences | deck colors, focus penalty | Partial | 04 |
| Set restrictions | whole deck Preferred / Only (mustOk, filtBonus) | Improve | 04 |
| Per-card-type set rules | none | Missing | 04 |
| Universe restrictions | 8 set families (core.js UNIVERSES), themeOf | Partial | 04, 08 |
| Presets, saved configurations | none | Missing | 04 |
| Guided vs Apex | price levels + strFinish | Partial | 05 |
| Combo allow / forbid | combos read for win routes only | Missing | 04-05 |
| Proposal before saving | draft slot S.draft; auto-saves removed in Phase 02 | Improve | 02, 06 |
| Per-card review actions | Review tab (ui/review.js): Accept, Lock, Replace, I don't own (4 ways), I own, Remove; filters, bulk; state e.rv / e.l | Built (Phase 06) | 06 |
| Refill to 100 | engine/review.js refillPlan (keeps cards, restores lost jobs, budget left, contract, staples, never rejected; conflicts with choices) | Built (Phase 07) | 07 |
| Final confirmation | Confirm & Save sheet (reviewSummary): section 22 items; short/illegal decks save only as unfinished | Built (Phase 06) | 06 |
| Undo, history | undoLast, openHistory, ver-restore | Reusable | |
| Printing choice | printings list, print-cheap, PRINT.map, entry pid | Improve | 08 |
| Status chips | set/rarity tag, On the Buy List, You own this, GC | Partial | 08 |
| Collection | ui/library.js (by name); one component for the Collection screen and the deck tab (libPanel); renamed from Library in Phase 11 | Improve | 09 |
| Buy List | buyData, viewBuy; one grouped text export (options per slot, not a cart) | Improve: Compare Options + Export Confirmed Purchases (Mass Entry) | 09 |
| Pricing | one daily market price per card | Improve | 08 |
| Existing-deck optimization | Upgrades tab, Fix menus, power bar, Compare, Regenerate; V4: Improve… sheet (engine/improve.js, ui/improve.js) reusing upgradePaths, fixSwaps, sameJobAs | Built (Phase 10, not live yet) | 10 |
| Card search | Search screen | Reusable | |
| Brackets and legality | BRACKETS, validateDeck, cisweep | Reusable | |
| Test Deck into gameplay | deck/ui/companion.js ccTestDeck: saved deck's bar → Guided Play Player Setup, deck in seat 1 (cc.return + params.seats, no game edits) | Built (Phase 12) | 12 |
| Plan facts for double-faced commanders | every face is read; static grants such as "has web-slinging" are not recognised | Extend (needs owner OK: changes scores) | 03 |

Game app (`src/`, frozen): Table Tracker, Guided Play, Free Play, local/hosted/online multiplayer, host tools, Ask the Judge,
Card ID, Profile, rewards. Reusable; only entry points change this cycle.
