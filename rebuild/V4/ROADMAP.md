# V4 master roadmap

Order and gates from the owner's directive; repository work from the Phase 01 audit (section 11). Status: Done, Active, Next,
Planned, Deferred (needs separate owner authorization).

| Phase | Status | Work in this repository | Gate |
| --- | --- | --- | --- |
| 01 Repository audit | Done (6 Dec) | Read-only audit, inventory, baseline, freeze boundaries | Owner approval (given 6 Dec) |
| 02 Shared architecture | Active | Baseline branch + freeze check; master docs; profile version + migrations; drafts until saved; build contract reader; Spider-Man known-gap test | Old decks load identically; game player setup lists the same decks |
| 03 Strategic intelligence | Next | All commander faces in plan facts; cost facts and resource ledger per chain; marginal card value with role saturation; win-condition check; strategy options | Benchmark plan checks; Spider-Man reads as legendary web-slinging |
| 04 Deck Architect | Planned | One setup screen writing the contract: strategy, budget, colors, sets/universes by type, 0-4 sliders, combos, presets, required/excluded | Every control writes the contract; conflicts explained |
| 05 Guided and Apex | Planned | Generator on the contract and the Phase 03 model; Apex tries several strategies; Maximize All | Hard rules never broken |
| 06 Deck Review | Built, on branch claude/project-thread-6o0ab3 (not live) | Per-card states and actions, filters, bulk actions, summary, Confirm & Save | Nothing saved before Confirm |
| 07 Refill to 100 | Built, on branch claude/project-thread-6o0ab3 (not live) | Replace, batch replace, Refill to 100 on the contract | Accepted and locked cards never change |
| 08 Printing intelligence | Planned | Printing table, theme printing choice, chips, value per dollar | Every chip backed by real printing data |
| 09 Collection and Buy List | Next (Buy List exports pulled forward, 6 Dec) | Collection by printing, completion cost, pending vs confirmed purchases; Compare Options vs Export Confirmed Purchases (see "Buy List" below) | No duplicate buys; owner's acceptance test passes |
| 10 Deck optimization | Built (branch claude/project-thread-0xxopt) | Improve… on a saved deck: weak spots; proposals for stronger, a category, cheaper or a new budget, more on theme, staples, Apex (hook for a deeper search); now vs proposed; Apply keeps the old version in History, or Save as a new deck (engine/improve.js, ui/improve.js) | Confirmed deck never overwritten without Apply; tests v4/improve.js 23, v4/improve-ui.mjs 13, v4reg S17-b |
| 11 App simplification | Built (6 Dec, branch claude/project-thread-ftrhqu) | Top bar names match the app home; Deck Builder home retired (My Decks); deck More menu; Profile & Backups; Buy List screen ↔ deck tab links. Drafts in Phase 06, chips in Phase 08, root forwarder already existed | Every old feature reachable (UI-V4-NAV-01) |
| 12 Gameplay navigation | Test Deck built (branch claude/project-thread-mkd0o1, not live) | Test Deck via `cc.return` + player-setup `params.seats`; Play; Continue game | Game suites identical to baseline |
| 13 Deck Builder validation | Done (Version 1.0, build 129, 7 Dec) | 24 V4 scenarios, benchmarks vs baseline, migrations, iPhone/iPad; **last step: every version players see says 1.0** (see "Version 1.0" below) | Audit section 13 criteria |
| 14 Gameplay overhaul | Active (8 Dec: card rules long tail in batches of ~500, check-in after each; batch 1: 24,192 → 24,500, batch 2: → 24,540, batch 3: → 24,591, batch 4: → 24,634, batch 5: → 24,816, batch 6: → 24,940, batch 7: → 25,032, batch 8: → 25,131, batch 9: → 25,192, batch 10: → 25,336, batch 11: → 25,432, batch 12: → 25,520, batch 13: → 25,627, batch 14: → 25,735 automatic, branch claude/project-thread-049nky) | Card work resumed by the owner 8 Dec; 12 Dec: finish it, agents in parallel | No check-in between batches (owner, 12 Dec) |
| 15 Interface stabilization | Deferred | | Owner authorization |
| 16 Tutorial framework | Deferred | | Owner authorization |
| 17 Feature tutorials | Deferred | | Owner authorization |
| 18 Release validation | Deferred | | Owner authorization |

## Buy List (owner, 6 Dec 2026, Phase 09)

Owner's requirement, in his words: keep the existing grouped export for comparing cards, but label it **Compare Options** so
nobody mistakes it for a cart list. Add a separate **Export Confirmed Purchases** option for TCGplayer Mass Entry. Export only
cards the player confirmed they want to buy. Never include unchosen swaps. For decks the player wants to keep assembled at the
same time, total the copies needed and subtract owned copies once across those decks. Preserve the selected printing wherever
the importer supports it. If it can't guarantee the exact printing, flag that card for manual selection instead of silently
substituting another version.

**Acceptance test (owner's):** two decks each need one Sol Ring, and the player owns one copy. Another slot has two swap
options, and the player confirms only one. The cart export contains exactly one Sol Ring and one copy of the chosen swap, with
the selected printing preserved or flagged. The unchosen swap stays in Compare Options and never appears in the cart export.

Constraints: audit `rebuild/deck/ui/views.js` first (`buyData`, `buySnap`, `buyText`, `buyHtml`, `addWant`; cross-deck list
`viewBuy` in `ui/library.js`) and reuse the existing Buy List and printing data; regression tests; gameplay untouched.

TCGplayer Mass Entry (checked 6 Dec, help.tcgplayer.com "Getting Started With Mass Entry"): one item per line,
`<qty> <name> [<SET>] <number>`, e.g. `1 Lightning Bolt [SLD] 84`. Set code plus number pins a printing; set code alone
accepts any art in that set; name alone accepts any printing. No line limit stated. Not expressible: finish (foil/etched) and
condition, and TCGplayer set codes can differ from Scryfall's for some sets (promos, The List, Secret Lair variants), so those
lines are flagged for manual selection rather than trusted.

Chunks (each small, released in a batch with its tests):
1. Audit + regression test harness: the owner's acceptance test and cart rules as known gaps (`suite/v4/buylist.js`).
2. Label the existing export Compare Options; confirmed-purchase state on Buy List rows (chosen swap per slot, unchosen stay in Compare).
3. Export Confirmed Purchases (Mass Entry lines), per deck and across the decks marked "keep assembled", owned copies subtracted once.
4. Printing on cart lines: `[SET] CN` when the entry has an exact printing and the set code is safe; otherwise a "pick printing" flag in the export header and on the row. Finishes in Phase 08 printing data.

## Version 1.0 (owner, 6 Dec 2026: "When the current work is done every version of the app should say 1.0")

**Shipped 7 Dec 2026 as build 129 (Deck Builder build 231).** Screens show src/version.js SHOWN_VERSION; the next update changes it to 1.0.1 or 1.1.

Final step of Phase 13, one release stamp at the end of this cycle. Places a version is shown today:
1. Game home screen footer: `src/ui/screens/landing.js` "Commander Companion • ${VERSION}" (VERSION = `1.0.0-rebuild.N`, src/version.js).
2. Game Settings: `src/ui/settings-modal.js` "Commander Companion ${VERSION} • ${BUILD_DATE}".
3. Deck Builder settings/about: `deck/ui/boot.js` shows `window.VERSION (build N)`, e.g. "0.9.84 (build 229)" (deck/index.html, deck/version.json).
4. Not shown on screen but carries the version: bug-report text (settings-modal reportText), `build.json` (the update check compares it with VERSION to reload stale copies), `deck/version.json`, the service-worker cache name.
Internal build numbers stay for update checks and cache-busting; what players read becomes "1.0". Owner chose (6 Dec): exactly "1.0" everywhere (one-line edit in the frozen settings-modal.js at that release). After 1.0 every update is a version update: propose 1.0.1 = fixes, 1.1 = features, and switch the Project status page to show the version.
