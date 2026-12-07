# V4 status report

Updated 6 Dec 2026. Distinguishes implemented, tested and owner-approved work.

| Item | State |
| --- | --- |
| Live version | Build 128 (app 1.0.0-rebuild.128, Deck Builder 0.9.85 / build 230), 6 Dec: Test Deck, Architect (hidden), Review/Refill, printing chips, What's new |
| Baseline checkpoint | branch `v4-baseline` = commit 13f94ac (tag pushes are refused by the session's git proxy, so a branch holds it) |
| Current phase | 02 Shared architecture, first batch (owner-approved 6 Dec) |
| Working branch | `claude/v4-phase02` (not live) |

## Completed (live in Build 125)
- Gameplay freeze check `rebuild/V4/freeze-check.sh`: passes on the branch; verified it fails on a gameplay edit and allows the stamp lines.
- Master docs: this file, ROADMAP.md, DECISIONS.md, FEATURES.md.
- Profile versions: `deck/engine/contract.js` migrateProfile (v0 -> v1 adds `profile.drafts`); run on load, on adopting another window's or the device copy's save, and on backup restore. Test `tools/tests/suite/v4/contract.js`: 14/14.
- Generated decks are proposals: a swap no longer saves an unsaved deck; Regenerate no longer saves the open unsaved deck; opening another new deck parks the unsaved one in `profile.drafts` (up to 12, never listed by the game's player setup); the Decks page lists every unsaved deck with Keep editing / Save deck / Discard. UI test UI-V4-DRAFT-01 (new) and UI-FIX-01 (updated to the V4 rule) pass.
- Build contract reader `contractOf(d)` (engine/contract.js): reads the existing deck fields; nothing uses it yet, so no result changes.
- Spider-Man benchmark `tools/tests/suite/v4/spiderman.js`: 1 pass, 3 known gaps (web-slinging grant not read; 10 legendary nonland cards, target 15; 4 cheap enter/cast creatures, target 12). STRICT=1 turns gaps into failures (Phase 03).

## Tests on the branch (cloud, 6 Dec)
accept 39/0/1 n/a · semantics 61/2 (same as baseline) · edge throws 0 · v4/contract 14/0 · quick UI check 13/0 · UI-V4-DRAFT-01, UI-FIX-01 pass · freeze-check ok.
Pending: the full Deck Builder live run and the game suites on the owner's computer (baseline first, then this branch).

## Known issues / limitations
- Unsaved decks are not in backup files' draft list unless the backup is taken after this build (they travel inside the profile from now on).
- Plan facts are not regenerated in this batch (`PLAN_CARDS=/nonexistent sh tools/build.sh`), so scores and picks stay as live.

## Blockers
- None. EDHREC and Scryfall are blocked from the cloud sandbox, so live-data generation is checked on the owner's computer.

## Decisions requiring the owner (audit section 15, still open)
5 installed-app start page · 6 strategy checks vs imitation metrics · 7 thresholds and benchmark commanders · 8 curated universe data · 9 retailer pricing · 10 natural-language intent · 11 rewrite CLAUDE.md for V4 · 12 open owner inputs.

## Completed (live in Build 126)
- Buy List chunks 1-3 (owner, 6 Dec): `cartOf` in `deck/engine/contract.js` (confirmed cards only, copies across the chosen decks minus owned once, Mass Entry lines, printings kept or flagged); per-deck Buy tab and Buy list page show Compare Options and Export Confirmed Purchases; the card window's chosen printing now keeps its set code and number. Tests: `v4/buylist.js` 15/0 (owner's acceptance test BUY-ACC), UI-V4-CART-01 pass, buy-related UI tests pass, quick 13/0.

## Next proposed workload
Build 125 released Phase 02 batch 1. Next here: Buy List chunks 1-2 (ROADMAP.md "Buy List"), then printing batch 1. Phase 03 belongs to the strategy thread: recognise granted abilities such as "has web-slinging" in plan facts (every face is already read; the audit was wrong on this), add cost facts (returns own permanent, sacrifices, discards) and a resource ledger per chain, behind an `UP` switch, measured on the benchmark commanders before any score change goes to the owner.
