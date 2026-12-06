# Printing vs card identity: design (V4 Phase 02, feeding Phases 08-09)

Status: design only, nothing built. Figures marked (est.) are estimates from Scryfall's public documentation (roughly 100,000-115,000
paper printings across about 1,000 non-digital sets); the sandbox cannot reach Scryfall, so none was measured. Figures marked (measured)
come from `/home/claude/dcdata/cd/` (5 Dec 2026): 32,651 cards, 24.8 MB uncompressed / 5.1 MB gzipped `cards.json.gz`, prices 333 KB gz,
`sets.json` 1,070 sets (1,008 non-digital).

## 1. What exists today (verified)

- Library: one row per card, the cheapest printing (`prefer:usd-low`, `unique=cards`, in `deck/tools/fetch-card-data.mjs`; rows built by `engine/library.js`). A row carries `id` (a printing uuid), `set`, `rar`, `fn`, `p` (price), and `oracle_id`.
- Printings on demand: `ui/base.js` `loadPrints`, `printsHtml`, `shownPrint`, `pidOf`, `PRINT.map` (commander-set themed printings), `ensureTheme`. Deck entries optionally carry `pid/ps/pr/pn` and `psc/pcn`.
- Collection: `ui/library.js` `lib()` is `profile.library` (name to count); `libPrints()` is `profile.libPrint` (name to ONE `{psc,pcn}`), so a player cannot hold two printings of one card.
- Buy List: `ui/views.js` `addWant` (entry `{n,q,at,pid,ps,pp}`), `buyData`, `d.want`, `d.lack`.
- Prices: `ui/storage.js` `loadPrices/applyPrices` write one number per card name (`PX.p[name]`) into `c.p`. The source says `tcgplayer.com`, i.e. Scryfall's `prices.usd` field, which is a market estimate, not a listing.
- Universe: `engine/core.js` `UNIVERSES` (8 set-code families), `universeOf`; `generator.js` `themeOf/franchiseOf`.
- Profile: `engine/contract.js` `PROFILE_V = 1`, `migrateProfile` (additive steps only).

## 2. Data model

Two identities, never mixed:

- **Card (gameplay identity)** = `oracle_id`. Everything the engine scores, tags, legality-checks and counts uses it. Name stays the human key and the key used by the game side; `oracle_id` becomes the stable key inside the new structures (names change on reprint errata and flavor names, oracle ids do not). The library row keeps today's shape and gains `oid`.
- **Printing (physical identity)** = Scryfall printing `id`. Fallback key when no id is known: `set/collector_number` (`"2xm/117"`), which is stable and human-readable. Stored keys use `set/cn`; the uuid is looked up from the table only when an image is needed. This keeps profile data small and exportable as plain text (matches the existing "(SET) 123" import lines).

### Printings table (new file, produced by the card-data job)

Produced by `fetch-card-data.mjs` into the card-data branch as `printings/<set>.json.gz`, one shard per set (not one big file), plus `printings/index.json.gz` mapping `oracle_id` to the list of set codes holding it. Source: Scryfall bulk `default_cards` (all English printings, no tokens; the bulk file is a single download, so it adds one request to the job rather than paged searches). Row fields, positional arrays to stay small:

`[cn, oid_index, id22, rarity(1 char), finishes bitmask (nonfoil/foil/etched), usd, usd_foil, usd_etched, flags bitmask (promo, fullart, borderless, showcase, extended, textless, reprint, gamechanger-free), flavor_name?]`

`id22` is the uuid as 22-char base64url. `oid_index` is an index into a per-shard oracle list. Prices are in cents as integers (null when absent).

Size estimate (est.): about 105,000 rows. Without the uuid: roughly 7-9 bytes per row after gzip, about 0.8-1.0 MB total. With the uuid (16 incompressible bytes): about 2.5-2.9 MB total. Hence the sharding: a normal session never loads more than the shards it touches (a typical commander deck touches 25-60 sets; one shard is 1-25 KB gz). Decision to confirm at build time: keep uuids in the shards (images then need no second lookup).

Loading: lazy, per set, cached in IndexedDB (key `pr:<set>`, with the card-data `at` stamp); the existing `cards.json.gz` path and size do not change (the 5.1 MB first load is untouched). `index.json.gz` (est. 300-400 KB gz for 32.6k cards) loads only when a printing picker, collection import or Buy List is opened. Offline: shards already fetched keep working, otherwise the UI falls back to today's cheapest-printing row and says the printing list is unavailable.

The job keeps today's cards.json.gz and prices.json.gz exactly as they are (backward compatible for installed older builds). Prices stay per card name there; per-printing prices live only in the shards.

## 3. Collection: profile v2, no invented printings

Step 1 to 2 in `PROFILE_STEPS` (additive only; `library` and `libPrint` are left untouched so an older app still works and a downgrade loses nothing):

```
profile.v = 2
profile.owned = { "<oracle_id | 'name:<Card Name>'>": [ {p: "set/cn" | null, f: "n"|"f"|"e", q: int, src: "import"|"deck"|"manual"|"legacy"} ] }
```

- Every `library[name] = n` becomes one row `{p: null, f: null, q: n, src: "legacy"}` ("printing unknown"). If `libPrint[name]` exists (a single noted printing), the row is still `p: null`; the note is kept as `hint: "set/cn"` and offered to the player as a one-tap "this copy is (SET) 123?" confirmation. Nothing is promoted to an owned printing without the player or an explicit import line saying so.
- Key: oracle id when the card resolves in the library, else `name:<exact text>` (unresolved names survive, as `lib()` does today).
- Counts: total owned of a card is the sum of its rows; `lib()` keeps returning name to total, computed from `owned` (a read-through shim), so every existing caller (`ownSet`, deck review "owned" tags, `libAdd`) works unchanged. `libAdd/libSet` write to `owned` and also mirror the total into `library` until Phase 09 retires that mirror.
- Matching rule: a deck card is "owned" if the card total is at least needed; it is "owned in this printing" only if a row with that `p` exists; an unknown-printing row satisfies the card, and is shown as "owned, printing not recorded".
- Idempotent and safe: the step runs once (`v < 2`), refuses to run if `owned` already exists, and keeps a backup copy under `profile.backups.v1` for the last migration only (size is a few KB to low hundreds of KB).

## 4. Deck entries and Buy List entries

Deck entry today: `{n, q, ...pid/ps/pr/pn, psc/pcn}`. New optional fields (all additive; absence means "cheapest"):

```
choice: "cheapest" | "theme" | "exact" | "other"
pick:   "set/cn"          // for exact and other
state:  "pending" | "confirmed"
```

- `cheapest`: no printing stored; resolved at display time to the lowest current `usd` among paper printings (not the library row, which may be a day stale).
- `theme`: resolved from the deck's themed set family (section 5); stores the family code, not a printing, so a price change cannot silently swap art.
- `exact`: the player chose a printing (today's `pid`). Frozen.
- `other`: the player chose "something else than cheapest/theme" and accepted a price difference; same storage as exact but labelled so replacements do not re-offer it.
- `pending` vs `confirmed`: a generated or replaced card gets `pending` (the proposal rule: generated decks are proposals until Confirm & Save). Confirm & Save sets `confirmed` on all entries; a card in `pending` never counts as owned-by-printing and never writes a Buy List row.
- Legacy fields `pid/ps/pr/pn/psc/pcn` stay written in parallel (the existing renderers read them) until Phase 09 moves them to the resolver; `shownPrint/pidOf` become the single resolver and read `choice` first, then the legacy fields.

Buy List entry today `{n,q,at,pid,ps,pp}` gains `oid`, `choice`, `pick`, `want: {p, f}`, `ownedQ` (computed, not stored), and `priceAt`. A Buy List row is for a card plus a printing preference: if the player owns the card in an unknown printing, the row is not needed unless the choice is `exact`/`theme` and the player says they want that version (shown as "owned, wrong version?", never added automatically). Buying marks quantities against `owned` rows with `src: "deck"`.

## 5. "On theme" and chips

Today: a printing is on theme if its set code is in the same `UNIVERSES` family as the deck's theme (`universeOf`), which is also how `PRINT.map` picks commander-set printings. This stays the first-order rule and is data-only (the set list is the only input).

Second definition, by universe (owner decision 8, 6 Dec: both definitions, we write our own data): a file `rebuild/deck/data/universes.json` mapping universe to `{sets: [...], characters: {"<oracle_id>": ["<character>"]}, treatments: [...]}` so a printing can be on theme by character (Spider-Man art on a card that is not in a Spider-Man set) or by flavor name (`alt.json` already holds flavor-name to card). Chips name which definition matched (set or universe). Until a universe has data, chips never claim a universe match for it.

Chip computation, per deck entry, from the shard rows of its card, once per render batch:
1. `cheapest` = min usd over printings that are legal in paper and in stock-priced (`usd` not null); ties broken by non-promo.
2. `theme` = min usd over printings whose set is in the deck's family or in the deck's universe (sets, characters, treatments) when data exists.
3. Chip "Theme version over budget" when `theme` exists and `theme_price > cheapest_price + slack` where slack is the larger of 0.50 USD and 25 percent, or when `theme_price` pushes the deck total over the budget cap; chip text shows the price difference, e.g. "Theme version +$3.10". No theme printing exists: no chip (never a negative claim).
4. Chip "Cheapest printing off theme" is shown only on explicit `theme` choice entries that fall back.
Thresholds are config (one object), so they can be tuned without code changes. All of this is display only; it never changes which card is picked (no scoring effect, so the "ask first on results" rule is not triggered).

## 6. Pricing fields and honest labelling

Per printing: `usd`, `usd_foil`, `usd_etched` as integers in cents from Scryfall, which relays TCGplayer market data. Labels in the UI and exports:
- "Market estimate (TCGplayer via Scryfall, 5 Dec)" everywhere a price is shown; never "price" alone, never "costs".
- No retailer pricing (owner decision 9, 6 Dec). Prices update once a day from the card-data job, and the UI says so, e.g. "Market estimate, updated daily (last: 5 Dec)".
- Foil vs nonfoil: the number shown follows the entry's finish `f` (default nonfoil); a printing with only a foil price is labelled "foil only".
- Staleness: the data job stamp `at` is shown; older than 3 days shows "prices may be out of date". A missing price shows "no price", never 0.
- The cheapest/theme comparison uses the same field for both sides, so a chip never compares a market estimate with a listing.
- Price history (`phHtml`) remains per card name until history is stored per printing; its label says "card (cheapest printing)".

## 7. What must stay unchanged for the game side

`src/data/deck-builder.js` reads only `id, name, commander, partner, companion, cards[{n,q}], updatedAt, player` of each entry in `profile.decks`. The rules:
- `cards[]` entries keep `n` and `q` exactly (names, integer quantities). New fields on entries are extra keys only; no key is renamed or removed.
- `owned`, `drafts`, `libPrint`, `library`, `choice/pick/state` are Deck Builder fields the game never reads.
- No migration step touches `decks` except adding optional keys to entries; `freeze-check.sh` already guards `src/`, `tools/`, `tests/`.
- A `pending` entry is still a valid `{n,q}` card; a deck with pending cards stays in `drafts` until saved, so the game never sees unconfirmed content.
- `contract.js` `CONTRACT_V` stays 1: the visible contract (fields the game reads) does not change.

## 8. Test plan

Node checks in `rebuild/deck/tools/tests/suite/v4/` (new file `printing.js`, same style as `contract.js`):
1. Migration 1 to 2: library counts equal summed `owned`; every legacy row has `p:null`; `libPrint` hints retained; running twice is a no-op; a v3 profile is left alone; `decks` deep-equal before and after (game-side guarantee).
2. Contract reader: a deck with `choice/pick/state` fields still parses and the reader's output is identical to the same deck without them.
3. Resolver: cheapest/theme/exact/other on a fixture shard set (3 cards, 4 sets), including no theme printing, tie prices, null prices, foil-only.
4. Chip rule: threshold boundaries (exactly 0.50 and 25 percent), budget-cap trigger, no chip without a theme printing.
5. Size gate in the data job: shard total under a configured limit, row count within 5 percent of the previous run, no duplicate `set/cn`.
6. Labelling: no rendered string contains a bare "price" without "estimate" (regex over the view output on a fixture deck).
UI tests (existing `deck-test` skill, emulated): printing picker shows both options with prices; Confirm & Save turns pending into confirmed; collection import "(SET) 123" lines create printing rows; unknown-printing rows show "printing not recorded"; offline with no shard shows the fallback message. Add the checks to `rebuild/DEVICE_CHECKS.md`.

## 9. Implementation plan (three batches, each shipped only after its suites pass)

**Batch 1: identity and data (no visible change).** Files: `deck/tools/fetch-card-data.mjs` (bulk download, shard writer, size gate), `deck/engine/library.js` (carry `oid`), `deck/engine/contract.js` (`PROFILE_V 2`, step 1 to 2, `owned`), `deck/ui/library.js` (`lib()` read-through shim, `owned` writers), `deck/ui/storage.js` (shard loader and IndexedDB cache), new `deck/tools/tests/suite/v4/printing.js`. Risks: bulk file size and job time (single large download, run time to be measured on first job run); migration bug losing counts (mitigated by the backup and the count-equality test); the shim hiding a caller that mutates `profile.library` directly (grep all writers first).

**Batch 2: choices and resolver (Phase 08).** Files: `ui/base.js` (`shownPrint/pidOf` resolver over `choice`), `ui/deck.js` and `ui/views.js` (entry fields, pending/confirmed, Confirm & Save hook), `ui/cards.js` (printing picker with cheapest/theme/exact/other), `engine/core.js` (`universeOf` reused, thresholds object). Risks: legacy `pid` fields and new `choice` disagreeing (the rule: new wins, both written); generated decks must set `pending` without changing which cards are picked (compare generator output before/after on the benchmark commanders to prove no result change); extra requests when a deck touches many sets (prefetch only visible shards).

**Batch 3: Buy List, chips, honesty (Phase 09).** Files: `ui/views.js` (`addWant`, `buyData`, exports), `ui/storage.js` (price labels, staleness), `ui/events.js`, chip rendering in deck review and replacement, `DEVICE_CHECKS.md`. Risks: Buy List double counting against unknown-printing copies (never auto-add when the card is owned); price comparison mixing finishes; export text for stores must keep plain "N Name" lines (existing format) with the printing as an optional "(SET) CN" suffix.

Owner decided 6 Dec: on theme by set and by universe with our own data (8); daily market estimates only (9). Still open, ours to choose and report: whether uuids ship in the shards (size trade-off in section 2), and the chip thresholds (0.50 USD / 25 percent proposed).
