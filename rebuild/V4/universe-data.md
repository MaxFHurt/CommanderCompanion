# Universe data: "on theme" by universe (V4 Phase 08 data, owner decision 8)

Status: data and lookups built and tested; not wired into the app yet (Phase 04 restrictions, Phase 08 chips do that).
Built 6 Dec 2026 from Scryfall's daily bulk data of that morning. Companion to `printing-design.md` section 5.

## Files

- `deck/data/universes.json` (373 KB, 176 KB gzipped): the mapping. Load lazily, like the printing shards.
- `deck/tools/build-universes.mjs`: rebuilds it. `node tools/build-universes.mjs --report` from `rebuild/deck` (about 25 s plus
  one ~80 MB download, cached in `tools/universes/.cache/`, git-ignored). `--fixtures tools/tests/suite/v4/fixtures` refreshes
  the test fixture.
- `deck/tools/universes/curation.json`: the hand-written part (universe list, sets, drop names, hand-checked printings, each
  with its reason).
- `deck/engine/universes.js`: lookups (`uniIndex`, `printUniverses`, `cardUniverses`, `uniOnTheme`, `typeRuleCheck`, `themePick`).
  Not in `files.json` yet.
- `deck/tools/tests/suite/v4/universes.js` + `fixtures/universe-cards.json`: 29 checks, offline, including directive
  scenarios 4, 5 and 14. `node tools/tests/suite/v4/universes.js`.

## Format

```
{ v: 1, built: "2026-12-06", source: {...}, rules: "...",
  universes: { "<id>": { name, parent?, magic?,
      sets: ["spm", ...],           // every printing of these sets is in the universe
      printings: ["sld/1988", ...], // single printings ("set/collector number", as printing-design.md)
      cards: {"<oracle_id>": "Name"},// cards that belong as cards: first printed in the universe
      flavor: {"sld/675": "Hadoken"},// printings showing a character under another name
      byDay?: [...],                // subset of printings placed only by release day (lower confidence)
      characters?: [...],           // sub-universes: the character names used to pick their cards
      excluded?: [...] } },         // printings in the universe's sets that are not in the universe
  unattributed: ["pf26/13", ...] }  // Universes Beyond printings whose universe is not known
```

Two identities, as in the printing design: a printing is on theme by universe if it shows that universe (Sol Ring with
Spider-Man art); a card belongs to a universe as a card only if it was first printed there (Vulture, Feathered Fiend). A
flavor-named printing never makes the card belong (Zurgo shown as a 40k Ork is still Zurgo).

## How each printing is placed (counts from the 6 Dec build)

1. Sets (13,328): every printing Scryfall tags Universes Beyond (`is:universesbeyond`, 12,669 in paper) in a set listed for the
   universe. A product's other cards are not assumed: Star Trek 450† and Final Fantasy Tokens 37 are not tagged and are left out.
   Dungeons & Dragons (made by Magic, so no tag) takes new cards and reprints with art of their own only.
2. Secret Lair drop names (629): MTGJSON's drop names (e.g. "Marvel's Spider-Man: Heroic Deeds") mapped to universes.
3. By hand (93): printings no rule places, checked by card and flavor names (Monster Hunter, Dune, Hatsune Miku, FF promos...).
4. Same release day (156, listed as `byDay`): an unplaced Secret Lair printing released the same day as one universe's drops only.
5. Promos of a universe's own cards (75): e.g. Peter Parker's media promo.
6. Sub-universes by character: Spider-Man takes Marvel cards whose character is a Spider-Man character (taken from the
   Spider-Man sets' legendary creatures, any "Spider" name, plus Vulture, Hammerhead, Kingpin).

84 Universes Beyond printings stay `unattributed` (mostly Secret Lair bonus cards and store promos with no name or date to go
on); the app must not claim a universe for them. Run `--report` to list them, the `byDay` ones and anything new.

53 universes: Marvel (Spider-Man inside it), Middle-earth, Final Fantasy, Doctor Who, Fallout, Warhammer (40k, Age of Sigmar,
Blood Bowl), Assassin's Creed, Transformers, Jurassic World, Avatar, TMNT, Star Trek, Clue, Dungeons & Dragons, Dune, and every
Secret Lair crossover tagged Universes Beyond (Walking Dead, Street Fighter, Fortnite, Stranger Things, Monster Hunter, ...).

## Choices made (wording/data; report, not results)

- Card membership = first printing (a reprint in a Spider-Man product shows Spider-Man art but the card stays generic).
- Multi-type cards meet the rule of every type they have that carries one (an Artifact Creature must pass the Creature rule),
  so a required restriction is never slipped past by a second type.
- Chip thresholds as printing-design.md proposes (50 cents or 25 percent, or over the budget room); `THEME_SLACK` in one place.

## Open, for the owner (they change results)

1. DECIDED (owner, 6 Dec): the default theme is the narrowest universe the commander belongs to that has a set of its own
   (Spider-Man has Marvel's Spider-Man, so a Spider-Man commander gets Spider-Man, one tap widens to Marvel); otherwise the
   broadest (Captain America gets all of Marvel). General rule, `themeDefault` in engine/universes.js, tests THM-01..04. For reference, Sol Ring: cheapest $1.22 (fdc 286); Spider-Man version $15.74
   (sld 1993), chip "Theme version +$14.52"; Marvel version $1.36 (msc 214), no chip.
2. Does a creature shown as a Spider-Man character under a flavor name satisfy "every creature from Spider-Man"? Built: no.
3. `byDay` printings: count as on theme (current), or only when nothing better exists?

## Known limits

- Non-Universes-Beyond crossovers are not included (Godzilla series, My Little Pony, Post Malone...). Magic's own worlds are
  covered by the set definition.
- `engine/core.js` `UNIVERSES` groups TMNT (tmt, tmc) with Marvel; this data does not (test UNI-06). Phase 04 should replace
  that table with this data rather than fix it twice.
- Data is as of the build day; a new product needs a rebuild and, for Secret Lair, a look at `--report`.
