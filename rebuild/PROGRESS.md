# Card automation progress

Updated with every push (owner's rule, 1 Nov 2026). Newest first. Counts come from `tools/rules-audit.mjs`: the top 1,000 from
`tests/fixtures/top-commander-cards.json.gz`, the whole catalog from the Scryfall Commander-legal list (31,770 cards, split into
4 chunks and run in parallel). New wordings live mainly in `src/engine/effects-b49.js` and `src/engine/keyword-triggers-b49.js`;
tests are in `tests/node/catalog.mjs`. See HANDOFF.md for architecture and release steps.

## Version 1.0.51 live (2 Jan, build 1.0.0-rebuild.180, Deck Builder 282)
- Contents: 7nv7zt 37f19a80 (Compare swaps window, ui/compare.js; Decklist search adds cards), vy5syq 42d5a00 (Power score on My Decks boxes, ui/deckscore.js), x3rmxa d354257 (creature count; .dstat wraps under 500 px after an iPhone SE miss), w7wr7b afaabb7 (Bowmasters not removal, Vandalblast not a wipe; UI-UPX-01 waits for the Apex build), 049nky c7ad1ec7 (batches 105-106, 82 cards; splice, Glorfindel, Command the Stage fixes). Merges: DEV_FILES and ui-test.groups.json keep both sides.
- Tests: first run found UI-UPX-01 (w7wr7b test timing) and iPhone SE db-decklist (x3rmxa); both fixed. Second full run passed: 308 node files, soak 0 problems, browser suites all pass, devices 1854/1854, UI 225/226 (UI-V4-CART-01 passes alone), semantics 65/0, genhealth 0 of 8, health 24/24.

## Version 1.0.50 live (1 Jan, build 1.0.0-rebuild.179, Deck Builder 281)
- Contents: 049nky 64b839db (batches 103-104; LIVE fixes: planeswalkers entering uncast had no loyalty, "counter unless pays {1} for each", equipped-creature attack triggers, Sanctum of the Sun, Spree graveyard modes, Maarika/Depala statics).
- Tests: full run passed: 303 node files, soak 0 problems, browser suites all pass, devices 1854/1854, UI 222/223 (UI-V4-CART-01 passes alone), semantics 64/0, genhealth 0 of 8, health 24/24.
## In version 1.0.51: two card labels corrected (2 Jan, branch claude/project-thread-w7wr7b)
- Owner, 1 Jan: Orcish Bowmasters "not removal"; "vandalblast isn't a board wipe. It only targets artifacts". Deck Builder only: `ROLE_NOT` in deck/engine/reading.js, read last by tags and fnOf, so counts, Health, search, suggestions and upgrades agree. Vandalblast stays removal.
- Quick check: of 32,115 cards only these two read differently; semantics 65/0, accept 39/0, a deck with both counts one removal card and one wipe fewer.
- Other cards with the same cause are listed for the owner, unchanged.
## Next release: two card labels corrected (2 Jan, branch claude/project-thread-w7wr7b)
- Owner, 1 Jan: Orcish Bowmasters "not removal"; "vandalblast isn't a board wipe. It only targets artifacts". Deck Builder only: `ROLE_NOT` in deck/engine/reading.js, read last by tags and fnOf, so counts, Health, search, suggestions and upgrades agree. Vandalblast stays removal.
- Quick check: of 32,115 cards only these two read differently; semantics 65/0, accept 39/0, a deck with both counts one removal card and one wipe fewer.
- Other cards with the same cause are listed for the owner, unchanged.
- UI-UPX-01 compared a mark made before the deck's Apex build with the Upgrades tab after it. The mark follows within half a second, so the test now waits for both, then checks every mark of that deck, not just one. Passes here and on 1.0.50.
## Version 1.0.50 live (1 Jan, build 1.0.0-rebuild.179, Deck Builder 281)
- Contents: 049nky 64b839db (batches 103-104; LIVE fixes: planeswalkers entering uncast had no loyalty, "counter unless pays {1} for each", equipped-creature attack triggers, Sanctum of the Sun, Spree graveyard modes, Maarika/Depala statics).
- Tests: full run passed: 303 node files, soak 0 problems, browser suites all pass, devices 1854/1854, UI 222/223 (UI-V4-CART-01 passes alone), semantics 64/0, genhealth 0 of 8, health 24/24.

## Version 1.0.49 live (1 Jan, build 1.0.0-rebuild.178, Deck Builder 280)
- Contents: 049nky f6690847 (batch 102, 90 cards; LIVE fixes: "Add {G} for each" mana abilities gave one mana, "Ward—{N}, Pay M life", "Dragons you control have indestructible").
- Tests: full run passed: 297 node files, soak 0 problems, browser suites all pass, devices 1854/1854, UI 221/223 (UI-V4-CART-01 and UI-TAP-01 pass alone), semantics 64/0, genhealth 0 of 8, health 24/24.

## Version 1.0.48 live (1 Jan, build 1.0.0-rebuild.177, Deck Builder 279)
- Contents: 049nky e6667168 (batch 101, 107 cards, "Sacrifice two other X" costs paid), e3ce9c 9457854e (plan picture on every Build a deck step, covered strategies folded, commander best-fit summary), wbp237 a1727ef0 (Deadpool card-window wording, UP.swapSac 1 per Aaron 1 Jan "Yes, count them").
- Tests: full run passed: 294 node files, soak 0 problems, browser suites all pass, devices 1854/1854, UI 221/223 (UI-V4-CART-01 and UI-CS-FREE-01 pass alone), semantics 64/0, genhealth 0 of 8, health 24/24.

## Card rules long tail, Phase 14 batch 106, seventh pass (2 Jan, branch claude/project-thread-049nky)

Rows 1681-1920 of the seventh-pass by-hand list (two agents; the third list, rows 1561-1680, was not built and goes
back into a later batch). src/engine/effects-b216B-C.js, tests b421-b422: 32 cards now read automatically, every one's
compiled effects read. B (15): Carom, Soul of Shandalar, Mistform Mask, Clay Champion, Goblin Flectomancer, Goblin
Psychopath, Dismantle, Lava Burst, Break Out, Oath of Ghouls, Elkin Lair, Thijarian Witness, Kianne // Imbraham, Wormfang
Crab, Grime Gorger. C (14 + 3 siblings): Masked Bandits, Spara's Adjudicators, Rakish Revelers, Shattered Seraph,
Glamorous Outlaw ("Exile this card from your hand" land grants), Kor Chant, Kor Dirge, Crime // Punishment, Soul Seizer,
Demonic Hordes, Serum-Core Chimera, Oath of Mages, Oath of Scholars, Flourishing Grapple, Pick Up the Pace, Rona,
Genju of the Spires. Compile comparison with batch 105: no changes outside the batch. Plan facts: 1 card changes its
fact source only; UI-B142-02 passes.
Leads: "target … that's red or white" trailing colour is ignored by requirements.js; "discard" with an empty
cardsBind throws; Mistform Wall's "defender as long as it's a Wall" may never lift; Izzet/League Guildmage need
type-and-mana-value spell filters.

## Card rules long tail, Phase 14 batch 105, seventh pass (2 Jan, branch claude/project-thread-049nky)

The next 360 by-hand cards by popularity (three agents; held on 1 Jan while card work was stopped, reviewed on 2 Jan).
src/engine/effects-b215A-C.js, tests b417-b419: 50 cards now read automatically, every one's compiled effects read.
A (18): Chandra Ablaze, Jace's Mindseeker, Glorfindel Dauntless Rescuer, Boldwyr Intimidator, Moira Brown, Wail of the
Forgotten, Systems Override, Triarch Stalker, Monument to Perfection, Fell Beast's Shriek, Manifold Insights, Fortune's
Favor, Confession Dial, Land Grant, Martyr of Sands, Three Bowls of Porridge … LIVE fixes: "Cowards can't block
Warriors" stopped the Intimidator itself from blocking; Glorfindel's "+1/+1" was dropped; "Splice onto instant or
sorcery" was never offered (Splicer's Skill, Everdream). B (15): Counterlash, Vivien's Stampede, Storm of Forms,
Stangg, Mirror Match, Xander's Pact, Devouring Greed, Vanish into Memory, Crush Underfoot, Nahiri's Warcrafting,
Draconic Intervention, Marath (X can't be 0) … C (15): Command the Stage (LIVE: the new Cadet got the counter meant for
each other Wizard), Path of Mettle, Rhuk, Myth Realized, Unlucky Witness, Brad Boimler, Hulkling, Vengeful Strangler,
Charisma, Ego Drain, Runic Repetition, Melira the Living Cure, Lim-Dûl's Hex, Ancestral Knowledge …
Review: b316 Glorfindel expectation updated (reads since this batch). Compile comparison with batch 104: no changes
outside the batch. Plan facts: 2 batch cards change their fact source only; UI-B142-02 passes.
Leads: "up to one target Spacecraft" offers only crewed ones; "non-Aura enchantment" targets offer Auras; the
b114-permit "cast now" path may cast a "may" spell without asking.

## Card rules long tail, Phase 14 batch 104, seventh pass (1 Jan, branch claude/project-thread-049nky)

The next 360 by-hand cards by popularity (three agents). src/engine/effects-b214A-C.js, tests b414-b416: 50 cards now
read automatically, every one's compiled effects read. A (15): Chandra Fire of Kaladesh, Mizzix Replica Rider, Donal,
Mindleecher, Alchemist's Gambit, Depala, Maarika, Tolsimir Midnight's Light, Willie Lumpkin, Saving Grace, Mythos of
Brokkos, Avacyn's Judgment, Portal Mage … LIVE fixes: Maarika's "indestructible as long as it's your turn" and Depala's
Vehicle bonus were never applied. B (17): Overclocked Electromancer, Aegar, Captain Marvel, Blim, Fumble, The Master,
The Beamtown Bullies, Liege of the Tangle, War Cadence, Chaotic Transformation, Kellan Planar Trailblazer, Rowan …
(excess damage is now tracked per permanent each turn; "Cast this spell only during an opponent's turn" is enforced).
C (18): The Elderspell, Embiggen, Lifeline, Herald of the Forgotten, Sister of Silence, Jailbreak, Boneyard Parley,
Deliver Unto Evil, Scout for Survivors, Tatsunari, Cheering Crowd, Kinzu, Xira …
Review LIVE fix: a planeswalker that entered without being cast had no loyalty counters and died at once: flip-walkers
returning transformed (Jace Vryn's Prodigy, Nissa Vastwood Seer, Liliana Heretical Healer, Chandra Fire of Kaladesh,
Kytheon, Gideon) and reanimated planeswalkers. card-api.js card faces now keep loyalty and defense; moveCard gives an
entering planeswalker its printed loyalty when it has none (b316).
Every catalog line's compiled effects were compared with batch 103: no changes outside the batch. Plan facts: 8 cards
change (6 in the batch; Portal Manipulator, Windshaper Planetar only change their fact source), UI-B142-02 passes.
Leads: the excess-damage tally in triggers.js (Rith) ignores pumps; "noncommander" targets are not filtered (Shield
Broker); "loses all abilities" keeps activated abilities.

## Card rules long tail, Phase 14 batch 103, seventh pass (1 Jan, branch claude/project-thread-049nky)

The next 360 by-hand cards by popularity (three agents). src/engine/effects-b213A-C.js, tests b411-b413: about 60 cards
now read automatically, every one's compiled effects read. A (22): Narset of the Ancient Way, Chandra Chill of Compliance,
Crystalline Giant, Jace Mirror Mage, The Sixth Doctor, Creeping Renaissance, Protection Racket, Feast of the Victorious
Dead, Mob Verdict, Split Decision, Long River Lurker, Killian, Voracious Bibliophile, Yusri, Cone of Cold, Etrata, Vronos,
Cacophony Unleashed, Tanuki Transplanter … LIVE fix: "this creature or equipped creature attacks" never fired for the
equipped creature (Chainflail Centipede, Razorfield Ripper). B (19): Dispelling Exhale, Swallowed by Leviathan,
Rejoin the Fight, Thorin, Círdan, Master of the Wild Hunt, Myojin of Cryptic Dreams, Azor's Gateway, Danse Macabre,
Aurora Awakener … LIVE fix: Sanctum of the Sun made one mana. C (18): God-Pharaoh's Gift, Atemsis, Slimefoot and Squee,
Wrath of the Skies, Saheeli Radiant Creator, Indoraptor, Ghouls' Night Out, Dead Man's Chest, Inside Information, Let's
Play a Game … LIVE fix: Spree spells with a graveyard mode could not be cast with no card in the graveyard.
Review LIVE fix: "Counter target spell unless its controller pays {1} for each …" (Spell Stutter, Rune Snag, Circular
Logic, Rakshasa's Disdain …) worked the cost out before the count, asked {0} and never countered (ops.js, b412).
Review: Serra Avenger and Spider-Man 2099 back to by hand ("can't be cast during your first, second, or third turns"
is never enforced). b147 Under the Skin expectation updated. Every catalog line's compiled effects were compared with
1.0.48: no changes outside the batch. Plan facts: 7 batch cards change, UI-B142-02 passes.
Leads: "Surveil 2, then counter … unless pays" drops the payment clause; casting from the top of the library is not
implemented; Super-Soldier Serum's keywords never applied; restricted mana ("Spend this mana only …") not enforced.

## Card rules long tail, Phase 14 batch 102, seventh pass (1 Jan, branch claude/project-thread-049nky)

The rest of the popular by-hand search cards (A) and the next 240 by-hand cards (B, C). src/engine/effects-b212A-C.js,
tests b408-b410: 90 cards now read automatically, every one's compiled effects read. Searches (66): "a card named …"
planeswalker companions (Vraska's Stoneglare, Tezzeret's Betrayal, Chandra's Outburst, Gideon's Resolve …), "the same
name as …" (Remembrance, Pattern Matcher, Infernal Tutor, Assembly Hall, Mask of the Mimic, Pack Hunt, Bifurcate),
keyword filters (Fang-Druid Summoner, Phantom Carriage, Tallowisp, Mwonvuli Beast Tracker), Night Dealings, Demonic
Bargain, Scouting Trek, Selective Memory, Genesis Device. B (11): Yorion, Gyruda, Blatant Thievery, Call the Spirit
Dragons, Verity Circle, Captain Howler … LIVE fixes: "Ward—{N}, Pay M life" charged only the mana; "Dragons you control
have indestructible" was never applied. C (13): Tamiyo the Moon Sage, Arcbond, Aberrant Return, Oath of Nissa, Chandra
Legacy of Fire, Rot Hulk, Myrkul's Edict, Disorder in the Court … (b139 Night Dealings expectation updated.)
Review LIVE fix: "Add {G} for each …" mana abilities added one mana (Gaea's Cradle, Elvish Archdruid, Priest of
Titania, Cabal Coffers, Everflowing Chalice, Gyre Sage, Serra's Sanctum …): legal.js manaAmountForAbility now counts
"<subject> you control", "<subject> on the battlefield" and "counters on this" (b316). The auto-pay planner still
counts such a source as one mana (it only under-counts); tapping it by hand gives the full amount.
Every catalog line's compiled effects were compared with 1.0.48: no changes outside the batch but 5 gains.
Leads: Worship does nothing; "Ward—Discard a card" is never charged; three-type target lists ("Goblin or Orc or
Pirate") are not filtered; casting from an opponent's graveyard fails in runPlay; teamwork/conspire/harmonize taps emit
no "becomes tapped"; Banon's Pray is not implemented but not flagged.

## Card rules long tail, Phase 14 batch 101, first of the seventh pass (1 Jan, branch claude/project-thread-049nky)

Recount r54 on 1.0.46 (67e08366): 29,844 of 32,309 automatic; 374 gained since r53, 286 lost, almost all of them
library searches that the batch 92 fix sent back to by hand on purpose. Batch 101 = three agents: A the search cards
by popularity, B and C the next 240 by-hand cards. src/engine/effects-b211A-C.js, tests b405-b407: 107 cards now read
automatically, every one's compiled effects and search reading checked. Searches (A, 75): "mana value X or less"
(Green Sun's Zenith, Chord of Calling, Finale of Devastation, Whir of Invention, Wargate, Fiend Artisan, Tezzeret),
"equal to 1 plus the sacrificed …" (Birthing Pod, Prime Speaker Vannifar, Neoform, Eldritch Evolution, Pyre of
Heroes), colour and type filters (Natural Order, Summoner's Pact, Merchant Scroll, Eye of Ugin, Conflux, Krosan
Verge, Gem of Becoming), library and/or graveyard (Elspeth, The First Doctor, Tower Winder), any number of …
(Sarkhan Unbroken, Iname), riders (Gamble, Wishclaw Talisman, Scapeshift, Beseech the Queen). Kept by hand: Magus of
the Order, Yisan, Vivien on the Hunt, The World Tree, Yasharn, Sanctum of All. B (16): Priest of Forgotten Gods,
Sepulchral Primordial, Ugin the Spirit Dragon, Siren Stormtamer, Lithoform Engine, Forge of Heroes, Armored
Skyhunter, Party Thrasher … LIVE fix: "Sacrifice two (three …) other X" costs were never paid. C (15): Atraxa Grand
Unifier, Replenish, Retether, Resurgent Belief, Primevals' Glorious Rebirth, Lathiel, Rottenmouth Viper, Comeuppance …
Review: Conduit of Ruin back to by hand (its cast trigger compiled to no effects; abilities.js); b316 and b382
expectations updated for Wishclaw Talisman and the Sarkhan-style search, which now read.
Review LIVE fix: agent C's Lost Monarch reader also caught plain "Mill three cards, then you may return a creature card
from your graveyard to your hand" and added a Zombie-damage condition (Corpse Churn): the condition is now required.
Every catalog line's compiled effects were compared with 1.0.46: no other changes outside the batch (7 gains, all
searches). Deck Builder plan facts (deck/tools/plan-facts.mjs, table regenerated, UI-B142-02 passes): Gamble keeps
its discard fact and 14 "discard at random" cards now count as discard (only your own discard, not a player's or
each opponent's); Scapeshift keeps its land fact.
Leads: "Put a … counter on" costs may be unpaid (Yisan); b113-cast-from reads false while choices are gathered;
the audit does not check kicked versions; b114Tally.toGraveyard misses resolved instants and sorceries; Nicol Bolas,
Dragon-God's "all loyalty abilities" line is not a gap; multi-target ignores notSource; requirements.js "power X or
less" graveyard filter only reads digits.

## Version 1.0.47 live (1 Jan, build 1.0.0-rebuild.176, Deck Builder 278), hotfix

Aaron 1 Jan 00:26Z: "My maximum chaos deck won't open". Since 1.0.41 any deck led by Deadpool, Trading Card threw while drawn: the Build panel looked up the strategy name "reanimator" in THEMES, but it is a pick. Fix (claude/project-thread-hqwb41 23b0018): names from aimLabel in ui/views.js and ui/deck.js. Shipped alone on quick checks.
- Tests: UI-SWAPCMD-01 (new; fails on 1.0.46), UI-LOAD-01, UI-BUNDLE and Deck Builder quick 13/13 on the stamped build; plan facts kept as 1.0.46.

## Version 1.0.46 live (31 Dec, build 1.0.0-rebuild.175, Deck Builder 277)

Batch on 1.0.45: card batches 99-100 and the games server packing (claude/project-thread-049nky 67e08366), upgrades replace the card a deck can best spare (5solgq e5e26d4), multicolor lands first (io0cop 0c84491d), loading messages and no freeze on open (claude/project-thread-cfbc1x 752e60c8, which holds the two before), owned cards in other decks count as buys (claude/project-thread-pamvs6 d6e9753e), every discard card counts for discard plans (claude/project-thread-p776rh d3beb487). Entries below ("In version 1.0.46").
- Tests: full run on 8ad69740 passed: every node suite (291 files), soak 40 x3 0 problems, Deck Builder UI 217/221 (UI-VALUE-01, CS-FREE-01, B143-01, V4-CART-01 missed under load and pass alone), accept 39/39, semantics 64/0, genhealth 0 of 8, flows_ui 34/34, game/try/saves/twodev/online/offline pass, devices_ui 1854/1854; quick 13/13; health.js 24/24; gate clash pass, S21-a freeze-check fails on main too.

## Online games server bundle under Supabase's 5 MB limit (31 Dec, branch claude/project-thread-049nky)

The games function bundle reached 5.1 MB (the rules engine is 4.7 MB minified) and Supabase refused it: functions it
bundles itself must be under 5 MB. cloud/deploy-games.sh now bundles the rules engine on its own (cloud/games-rules-entry.mjs,
IIFE __ccRules), gzips it into the function (1.77 MB in all), and cloud/games-rules-lazy.mjs unpacks it with
DecompressionStream and starts it on the first request (about 0.3 s once per warm copy). The script stops if the bundle
is 5 MB or more. Checked in Node with a Deno stub: GET …/games/ZZZZ/summary answers 404 "That game code does not exist".
Not yet tried on Supabase's runtime (it needs eval allowed there): check that same address right after deploying.
Also removed a duplicated block of case clauses in effects-b194A.js (dead code esbuild warned about).
## Card rules long tail, Phase 14 batch 100, last of the sixth pass (31 Dec, branch claude/project-thread-049nky)

The last 175 names of /tmp/p14/b92/rest6.txt (lines 2401-2575), two agents. src/engine/effects-b210A-B.js, tests
b403-b404: 50 of the 175 now read automatically, every one's compiled effects read, no misreads. Among them: Barrin's
Spite, Retribution, Song of Blood, Ydwen Efreet, Voodoo Doll, Purgatory, Psychic Theft, Vicious Betrayal, Farrel's
Mantle, Delif's Cube, Clockwork Beast / Avian / Swarm, Veiled Sentry / Serpent, Sworn Defender, Kill-Suit Cultist,
Flaming Gambit, Tidal Flats, Splintering Wind, Thelon's and Tourach's Chant, Vigorous Charge (kicked life gain),
Giant Albatross, Shadowbane, Bone Mask, Rysorian Badger, Suffocation, Reverberation, Reverse Polarity, Quenchable
Fire, Search the City, Aven Soulgazer, Smoke Teller, Break Open, Kruge, Stormscape and Thornscape Battlemage.
New: damage dealt by each source is recorded for the turn (b210B wraps preventDamage and combatDamageAfterPrevention);
"the next time damage would be dealt to target creature, destroy it instead" (b210A, both damage paths).
Leads: validateBlock treats any "can't block" text as can't block; "exile that card" after a death looks only at the
battlefield; "up to two target creature cards from defending player's graveyard" offered battlefield permanents in
the plain reader.

## Card rules long tail, Phase 14 batch 99 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 2041-2400, three agents). src/engine/effects-b209A-C.js, tests
b400-b402: about 50 more cards read automatically, every one's compiled effects read. Now working, for example: Obstinate
Baloth, Gnostro, Spoils of the Vault, Polygraph Orb, Turn the Tables, Captain's Maneuver, Vengeful Archon, Awakener Druid,
Mizzium Transreliquat, Mythos of Vadrok, Brain Pry, Rhystic Scrying, Menacing Ogre, Harmonic Convergence, Beacon of
Destiny, Steam Vines, Kudzu, Serpentine Spike, Volrath's Laboratory, Triassic Egg.
Live fixes by the agents: "If a spell or ability an opponent controls causes you to discard this card, put it onto the
battlefield" never applied (Loxodon Smiter, Wilt-Leaf Liege, Dodecapod, Nullhide Ferox counted automatic); Nullhide
Ferox's "can't cast noncreature spells" enforced; "Collect evidence N" activation costs were never paid (Tenth District
Hero, Forensic Researcher, Cryptex …); "Discard another card named …" (Grandeur) costs were free; "can't be blocked by
artifact creatures" read as unblockable; "token with defender" in a card's text gave the card defender (rules.js).
Review: "target creature with a +1/+1 counter on it" offered any creature (requirements.js; b316); b344's Simic Basilisk
expectation updated; V4/freeze-check.sh now allows tests b4NN.
Leads: "without horsemanship" targets are not filtered; collect-evidence abilities show as usable with too little in the
graveyard (legal.js); "Choose one —" activated abilities count as unread even when every mode compiles.
## Version 1.0.45 live (31 Dec, build 1.0.0-rebuild.174, Deck Builder 276)

Batch on 1.0.44: card batches 89-98 (claude/project-thread-049nky 5de3a8e9; entries below, incl. library searches and "Deck Builder plan facts after the card batches") and old test misses plus v4/health.js follow the app (claude/project-thread-0g3ect cffdb32c). Earlier candidates: with 5solgq f6e69092 UI-USE-01 failed (5solgq, pamvs6, io0cop wait for 1.0.46); f2a0e509 (89-92) failed UI-B142-02 (plan facts lost for ~90 cards; Aaron 14:09Z held the release until fixed); e3611e57 (89-97) failed node b129, b344, b389 (readers too wide in batches 96-97), fixed in 5de3a8e9.
- Tests: full run on 337f25a7 passed: every node suite (286 files), soak 40 x3 0 problems, Deck Builder UI 216/217 (UI-STATS-01, known flaky, passes alone), accept 39/39, semantics 64/0, genhealth 0 of 8, flows_ui 34/34, game/try/saves/twodev/online/offline all pass, devices_ui 1854/1854; quick 13/13; health.js 24/24; gate clash pass, S21-a freeze-check fails on main too (freeze ended).

## Card rules long tail: three test files fixed for release 1.0.45 (31 Dec, branch claude/project-thread-049nky)

The release run found b129, b344 and b389 failing on this branch (my quick-test check read "54/55 passed" as a pass):
b207B's Turntimber Basilisk reader also caught "You may have target creature block it this turn if able" and made the
Basilisk-style source the attacker (Giant Ambush Beetle, Grappling Hook): now only "this creature"; b206A's Cryptoplasm
reader also caught Protean Thaumaturge and gave it Cryptoplasm's upkeep line: Protean keeps its own reader; batch 97's
"target unblocked creature" filter required blocks to be confirmed, so Trap Runner had no target: unblocked now means
attacking with no blocker assigned. b129 24/24, b344 75/75, b389 55/55, b391 63/63, b316 91/91.

## Card rules long tail, Phase 14 batch 98 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 1801-2040, agents A and B). src/engine/effects-b208A-B.js, tests
b397-b398: 37 more cards read automatically, every one's compiled effects read. Now working, for example: Feroz, Cabal
Therapist, Celestial Judgment, Dual Nature, Total War, Induced Amnesia, Séance, Misinformation, Skilled Animator, Unctus's
Retrofitter, Quicksmith Spy, Thrull Wizard, Phantasmagorian, Mana Vortex, Porphyry Nodes, Tezzeret Cruel Machinist, Strax.
Live fixes by the agents: a planeswalker's "0:" ability was not a loyalty ability (usable any time and repeatedly; now
sorcery timing, once a turn: rules.js); "Return this … to its owner's hand:" activation costs were never paid (ops.js,
transactions.js); "target creature attacks or blocks this turn if able" forced only the block (effects-b101.js).
Agent C's scan of cards counted automatic with an unread static line (about 6,600; /tmp/p14/b98/C/unverified.tsv) is held
on branch b208C (29b0ae3d) for Aaron's answer: it reads about 680 cards' lines and sends 720 by hand.
Leads: "You may choose not to untap …" is never offered (34 cards); "Copy target triggered ability you control" also
offers activated abilities; "target Aura card from a graveyard" offers any enchantment. Quick tests: about 250 test files pass.

## Deck Builder plan facts after the card batches (31 Dec, branch claude/project-thread-049nky, not live)

Release 1.0.45 was held on UI-B142-02 (the Mondrak budget build left 2 upgrades worth +2.6). Cause: deck/tools/plan-facts.mjs
rebuilds the plan facts table from the game rules at every build, and card batches 92-97 changed what it reads: (1) land
searches the game now leaves by hand (batch 92's exact library search: Myriad Landscape, Hexhaven Invigorator, Slimefoot's
Survey, Hiveheart Shaman) lost their "a land enters" fact; (2) cards the batches read with their own effect kinds
(b202A-… and later) counted as fully read, so the Deck Builder's own reader no longer filled in their facts (Waylay,
Nettling Nuisance …). Fix in plan-facts.mjs: land searches to the battlefield are read as the plain search they were read as
before, and effect kinds from batch 92 on (b202+) let the Deck Builder's reader fill in. UI-B142-02 passes again. About
35 cards still differ from 1.0.44's table, mostly where the game now reads the card properly (Mind Warp, Tourach's Canticle:
the opponent discards, not you). Possible later improvement (changes results, ask first): let the reader fill in for every
batch's own effect kinds (about 600 cards would gain facts).

## Card rules long tail, Phase 14 batch 97 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 1441-1800, three agents). src/engine/effects-b207A-C.js, tests
b394-b396: about 44 more cards read automatically, every one's compiled effects read. Now working, for example: Cabal
Therapy, Drain Life, Together as One, Diabolic Servitude, Kathril, Sigardian Zealot, Lumbering Battlement, Dance of Many,
Kitsune, Blue Dragon, Cinder Strike and Pyrrhic Strike (blight costs), Aisha, Visions of Dread, Mirror Strike, Snag,
Dwarven Driller, Moonlace, Nascent Metamorph, Keldon Flamesage, Isperia, Borderland Explorer, Diminishing Returns.
Live fixes by the agents: converge on instants and sorceries counted 0 colours as they resolved (amounts-b101.js);
"Flashback—Sacrifice a creature" was never offered; Lumbering Battlement's +2/+2 for each exiled card was never applied
(combat.js); a "{cost}, Discard this card:" line was read as part of the spell (Elemental Masterpiece); Visions of
Dread's flashback discount. Review: "target unblocked creature" and "target blocked creature" offered any creature
(requirements.js, 9 cards; b316). Leads: the audit counts some unread static lines as "unverified" and still marks the
card automatic (Tamiyo's Compleation "loses all abilities", Isu, Dragon's Smile): worth a scan; non-mana flashback costs
other than "sacrifice a creature" are not offered; "artifact or non-Aura enchantment" targets may offer Auras; "gets
+N/+N for each …" lines may be counted read but never applied. Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 96 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 1201-1440, agents A and B) plus agent C on the 27 cards the recount
listed by hand that were not on rest6. src/engine/effects-b206A-C.js, tests b391-b393: about 45 more cards read
automatically, every one's compiled effects read. Now working, for example: Fatal Grudge, Malik, The Borg Queen, Author
of Shadows, Mirror-Style Master, Cryptoplasm, Dimir Doppelganger, Oko Lorwyn Liege, Supper for Spiders, Intimidation Bolt,
Silumgar's Scorn, Piercing Exhale, Marut, Tempt with Immortality, Mister Fantastic, Mythos of Illuna, Nissa Genesis Mage,
Nils, Svella. Live fixes: "Enchanted creature has protection from the chosen color" did nothing (Floating Shield,
Flickering Ward, Pentarch Ward, Ward of Lights, Cho-Manno's Blessing; entry.js); the Marches' "exile cards from your hand"
option was never offered; Lullmage's Domination's discount; a "mana value X" target gone or no longer fitting on
resolution is dropped (b206C); an X instant could be left out of the response list; "Sacrifice a nonland permanent" as an
additional cost matched nothing (Fatal Grudge couldn't be cast); behold-a-Dragon now asks to reveal one. The recount's
"a target with mana value X has no X to check" list was already fixed by earlier batches. b316's Nissa expectation updated
by agent C. Leads: about 44 "costs less to cast if it targets …" cards may overcharge; no general target re-check on
resolution (608.2b); "Copy target triggered ability you control" also offers activated abilities; "target attacking
equipped creature", "target Aura card", Mounts in "Mounts and/or Vehicles" are not filtered. Quick tests: about 250
test files pass.

## Card rules long tail, Phase 14 batch 95 (31 Dec, branch claude/project-thread-049nky, not live)

Whole-catalog recount of 1.0.44 (5337c415): 29,756 of 32,309 automatic, 2,553 by hand. Sixth pass continues
(/tmp/p14/b92/rest6.txt lines 961-1200, two card agents). src/engine/effects-b205A-B.js, tests b389-b390: about 34 more
cards read automatically, every one's compiled effects read. Now working, for example: Spell Queller, Hoarder's Greed,
Isildur's Fateful Strike, Indomitable Creativity, Return to the Ranks, Oskar, Herald of Amity, Dack Fayden Helping Hand,
Ultimecia, True-Name Nemesis (protection from the chosen player: targeting, damage, blocking), Polukranos World Eater,
Stunning Reversal, Zareth San, Tamiyo Upriser Crowned, Kitt Kanto, Wildgrowth Archaic, Gate to the Aether.
Live fixes by the agents: "This creature can't be blocked by more than one creature" was read as unblockable; printed
"must be blocked if able" never applied; "Sacrifice another creature or an artifact" took only a creature; persist and
undying granted by another effect never returned the creature; Oskar's discount; Spell Queller never found a spell.
Review: "can't be blocked by more than one creature" given by another permanent (Familiar Ground, Yuan Shao, Challenger
Troll, Rocksteady, Rope, Wolfrider's Saddle, Alpha Authority, Akawalli's descend) was read as unblockable before this
batch and as nothing after A's fix: rules.js oneBlockerB95r applies it (b316). The Companion line now counts as read
(b205B); companions whose other lines aren't read stay by hand (Lurrus, Zirda, Jegantha, Obosh, Kaheera); Glorfindel's
scry modes compiled to nothing: by hand. b118's True-Name Nemesis expectation updated.
Leads: nothing passes the monarch on combat damage; other "Whenever this creature deals damage" (no "to …") triggers may
never fire; other "exile target spell" wordings may offer no target; restricted mana (Jegantha, Thran Turbine) unenforced.
Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 94 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 721-960, two card agents) plus CASE SOLVING. src/engine/effects-b204A-B.js,
src/engine/cases-b204C.js, tests b386-b388: about 33 more cards read automatically (A 16, B 17), every one's compiled
effects read. Now working, for example: Deep-Cavern Bat, Twisted Fealty, Mordenkainen, Chance for Glory, Puppet Master,
Iron Man Bleeding Edge, Kozilek's Return, Spiders-Man (web-slinging is now a real way to cast), Legolas Master Archer,
Taigam (Instant, sorcery and Dragon spells can't be countered, now enforced), Tawnos the Toymaker, Decode Transmissions.
CASES: a Case now becomes solved at its controller's end step when its "To solve" condition holds (a real trigger, checked
again as it resolves; the mark clears when it changes zones); its "Solved —" lines are stripped while unsolved (overlay.js)
and can't be activated. 9 Cases run automatically (Stashed Skeleton, Shifting Visage, Trampled Garden, Shattered Pact,
Crimson Pulse, Gateway Express, Filched Falcon, Burning Masks, Ransacked Lab); Uneaten Feast, Locked Hothouse, Pilfered
Proof and Gorgon's Kiss stay by hand (their Solved effects aren't read). "Create a token and suspect it" now suspects it.
Live fixes: rules.js validateBlock read "can't be blocked by creatures with power N or less/greater" as unblockable;
madness with {X} never asked X; Legolas's "spell that targets a creature you don't control" fired on every spell.
Review (live): "You may play an additional land on each of your turns" was never applied (Exploration, Oracle of Mul Daya,
Dryad of the Ilysian Grove, Azusa's two, Rites of Flourishing for everyone): rules.js staticExtraLandsB94r (b316);
"Each creature you control deals 1 damage to target creature" dealt it once from the spell: not read generically (b316).
Leads: conditional extra land lines ("As long as you control another Elf"); effects-b49.js land plays from exile still use
the old limit; printed "can't be blocked by …" forms in validateBlock; The Clone Saga chapter III asked by hand but audited
supported; emblems can't have activated abilities (Koth, Ob Nixilis). Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 93 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass continues (/tmp/p14/b92/rest6.txt lines 361-720). src/engine/effects-b203A-C.js, tests b383-b385: about 51 more
cards read automatically (A 17, B 14, C 20), every one's compiled effects read. Now working, for example: Wrenn and Six (its
retrace emblem), Elspeth Knight-Errant (indestructible emblem), Mind Grind, Crypt Rats and Consume Spirit ("Spend only black
mana on X"), Fork, Dromoka's Command, Lazav Dimir Mastermind, Radagast, Basri Ket, Linvala Shield of Sea Gate, Kotis,
Majestic Genesis, Pir's Whim, Hot Pursuit, Cemetery Gatekeeper, Shaun Father of Synths.
Live fixes by the agents: "Remove fifty charge counters" costs were free (Fire Nation Turret; fifteen and twenty too);
"creature card in a graveyard" abilities could not be activated with no creature on the battlefield; Test of Faith gave no
counters for prevented combat damage.
Review (abilities.js): Cases are never solved by the game, so their "Solved —" abilities worked unsolved: the 12 Cases that
counted automatic (Case of the Locked Hothouse, Stashed Skeleton, Gorgon's Kiss …) are by hand until solving is built (b316).
Leads: build Case solving; "can't be sacrificed" (Hithlain Rope) unenforced; casting.js "{N} less if you control three or more";
"fights another target creature you control" doesn't compile generically; counter-added events with only sourceId may miss
"counters are put on" triggers; a copied spell shares its damage source id (Dromoka's Command prevention).
Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 92 (31 Dec, branch claude/project-thread-049nky, not live)

Sixth pass starts: a second look at the most popular cards still by hand (/tmp/p14/b92/rest6.txt = rest5 minus the names
read in batches 82-91; this batch = its first 360, ranks 1,022 to 4,862). src/engine/effects-b202A-C.js, tests b379-b381:
about 41 more cards read automatically (A 15, B 10, C 16), every one's compiled effects read. Now working, for example:
Combustible Gearhulk, Gilded Drake, Ink-Eyes, Fractured Identity, Aminatou, Tevesh Szat, Karlach, Scourge of the Throne,
Palantir of Orthanc, Angel of Destiny, Lux Artillery, Depthshaker Titan, Calix, Norn's Decree, Bandit's Talent, Portent.
Live fixes by the agents: "enters untapped" triggers fired for permanents that entered tapped; a modal spell with a graveyard
mode couldn't be cast with an empty graveyard; an extra combat before the second main counted as the first; "Your opponents
can't gain life" on a permanent was never applied; "target card from a graveyard" abilities could never be activated; a mana
ability ending "Roll a d20" never rolled; Depthshaker's artifact keyword grant and granted melee; Nelly Borca's draw trigger.
LIBRARY SEARCH (review, live bug, src/game/library-search.js + transactions.js, test b382): the plain search read only
"a/an <type> card" and one destination. "Up to two basic land cards, put them onto the battlefield tapped" put the second
land into your hand (Burnished Hart, Blighted Woodland, Myriad Landscape); "a Goblin card", "a creature card with mana value
1 or less" and other filters found any card or any creature; riders after the search were dropped; "any number of" found one
card into your hand (Protean Hulk, Sarkhan, Realmbreaker, Ugin). The search now reads the whole wording or is not used:
every chosen card goes where the card says (Cultivate's split kept), subtype, mana value, power/toughness, artifact creature,
instant-or-sorcery and named-card filters. 22 cards newly right (Stoneforge Mystic, Goblin Matron, Squadron Hawk ...),
about 70 misread ones back to by hand (Birthing Pod, Wishclaw Talisman, Krosan Verge, Tezzeret the Seeker, the any-number
ones ...; list in the b202S commit). b139 and b252 expectations updated (Night Dealings, Skyship Weatherlight by hand).
Leads: Ancient Bronze Dragon's targets are chosen before its d20; Structural Collapse-style double picks; crew bonus
"crews as though its power were 2 greater" not applied; "Activate only X and only Y" with one unreadable part.
Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 91 (31 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-90)

Last cards of the fifth pass (/tmp/p14/rest5.txt lines 3121-3249, two agents). src/engine/effects-b201A-B.js, tests b377-b378:
about 30 more cards read automatically (A 17, B 13), every one's compiled effects read.
Now working, for example: Hidden Stag, Nimbus Champion, Ogre Geargrabber, Runed Arch, Flash Conscription, Sealed Fate,
Wand of Ith, Phantasmal Sphere, Oracle's Attendants, Veiled Apparition, Elite Spellbinder and Zero, Dread Wight,
Kjeldoran Guard, Minamo's Meddling.
Live fixes: the Hidden and Opal "if this permanent is an enchantment, it becomes a creature" triggers animated the land or
spell that set them off instead of themselves (agent A). Review (requirements.js): "target face-down creature" offered every
creature (Nosy Goblin, Skirk Alarmist); "target card from defending player's graveyard" offered every graveyard, yours too
(Graven Abomination, Hive of the Eye Tyrant). Tests in b316.
Leads: Hidden/Opal/Veiled creatures stay enchantments while animated (the real cards stop being enchantments); a resolving
instant or sorcery may not see its multikicker count; flow.js reads landwalk from printed text only (granted landwalk);
"target nonattacking, nonblocking creature" unfiltered; the generic delay note says "at the next main phase" for other events.
Quick tests: about 250 test files pass.

## Card rules long tail, Phase 14 batch 90 (31 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-89)

Fifth pass continues (/tmp/p14/rest5.txt lines 2761-3120, ranks 24,838 to 29,901). src/engine/effects-b200A-C.js,
tests b374-b376: about 66 more cards read automatically (A 17, B 22, C 27), every one's compiled effects read, no misreads.
Now working, for example: Shield Dancer and Soltari Guerrillas, Unstable Shapeshifter, Naya Soulbeast, Mist of Stagnation,
Genju of the Falls and Fens, Cursed Courtier, Builder's Bane, Brilliant Spectrum, Cyclone, T'Pring, Hakim, Waylay, Mind Warp,
Lightning Surge, Petra Sphinx, Vexing Arcanix, Icy Prison, Rogue Skycaptain, Samite Blessing.
Live fixes found by the agents: "You may cast … as though they had flash" under a trigger never gave flash (Blur of Heroism,
Rattlechains, Singer of Swift Rivers); Deflecting Palm prevented combat damage but dealt none back (combat.js);
"Activate only if you attacked this turn" now enforced for Repeating Barrage (b209 expectation updated); Brilliant Spectrum's
discard offers the cards about to be drawn (b150 expectation updated); Impelled Giant's tap cost is charged.
Leads: The Lady of Otaria's optional "tap three Dwarves" cost is not offered (src/game/alt-costs.js); Structural Collapse
lets one artifact land pay for both sacrifices; Deadly Complication "target suspected creature" offers nothing (suspected read
as a type); combat-path damage shields skip "for each damage prevented" counters; "Activate only X and only Y" with one
unreadable part enforces neither part in game (activationOnlyB64R); an instant's own "kicked with" check may read false
while it resolves (effects-b191B.js). Quick tests: about 250 test files pass (A, B, C).

## Card rules long tail, Phase 14 batch 89 (31 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-88)

Fifth pass continues (/tmp/p14/rest5.txt lines 2401-2760, ranks 20,524 to 24,829). src/engine/effects-b199A-C.js,
tests b371-b373: about 90 more cards read automatically (A 45, B 26, C 20), every one's compiled effects read.
Now working, for example: Razia, Spirit en-Kor and Nomads en-Kor damage redirects, Serene Sunset, Prismatic Boon, Kaboom!,
Cabal Conditioning, Render Inert, Mabel, Razia's Purification, Divert, Extirpate, Hypnox, Joust, Embolden, Balefang,
Cursed and Wicked Roles (Spiteful Hexmage, Eriette's Whisper), Aether Rift, Vizkopa Confessor, Tariff, Worldpurge, Harsh Justice.
Review fix (live bug): "Gain control of target … until the end of your next turn" (and other durations longer than this turn)
was read as gaining control for good (Stilt-Man, Squidnapper, Wyll); effects.js now leaves such lines to their own readers.
Test b316 "control durations". Quick tests: about 250 test files pass (A, B, C).
## In version 1.0.46 — Loading messages, and no freeze on the first open (31 Dec, branch claude/project-thread-cfbc1x, not live)

Owner, 31 Dec: "some lag when opening decks for the first time today and reloading upgrades. A little is probably unavoidable but it acts like
the app crashed. Pop up loading messages when loading."
- Cause 1: a deck opened just after the app started read all 30,000 cards in one go, inside the tap. Now the upgrade list waits until the cards are read a few
  milliseconds at a time (ui/library.js recsHold, fitAhead); the deck itself is on screen at once.
- Cause 2: the finished upgrade list was put together in one go (engine strengthPaths). It is now done a row at a time (strengthPathsG); same rows, same numbers.
- The card readings kept in the browser were thrown away with every new version. They now stay until the engine itself changes (self.ENG from tools/build.sh).
- A saved upgrade list never matched again if the deck got its empty held-picks list after it was made (recsKey).
- Loading box at the bottom of the screen (ui/base.js loadPop): "Opening <deck>" or "Working out upgrades" and the step under way. It takes no tap.
  Regenerate shows its message before the work starts.
- With ?dev=1 the background worker missed three engine files (payoffs, packs, textswap) and failed; the live bundle was not affected.
- Longest freeze, Chromium slowed 4x: first open 36.3 s to 0.7 s; Regenerate 4.1 s to 1.3 s; a card changed by hand 6.1 s to 1.0 s; settings 3.9 s to 0.8 s. Score, power
  and upgrades identical on three states of one deck. Not measured on a real iPhone or iPad.
- Checks: UI-LOAD-01 new; UI-LAG-01, UI-ASYNC-01, UI-READS-01, UI-DEV, UI-BUNDLE and 11 upgrade screen tests pass. Full run still to do with the batch.

## In version 1.0.46 — Multicolor lands for decks that need several colors at once (31 Dec, branch claude/project-thread-io0cop, not live)

Owner, 31 Dec, on a Peter Parker deck: "I will want lands in lots of each color once. The deck should want multicolored mana way more than basic lands."
- engine/generator.js keyActions(c) reads the action a commander repeats and its price (a cost it gives other cards like web-slinging {G}{W}{U}, an
  alternative cost, a payment on a trigger, an activated ability); multiNeed(d) 0-1: that action needs two or more colors, or a third of the spells do.
- multiLand: a land that makes two or more colors without help. basicsKept: basics the deck's own fetches look for (6 for 2-3 colors, 5 for 4-5, more with more searchers).
- Used by manaBase (new decks), landFixPlans ("Add multicolor lands" first), fixSwaps lands and ramp, rampPicks, healthfill, baseScore (UP.multiR) and
  Upgrades (one row per spare basic, multiLandSwaps; UP.multiMin 0.1 power instead of 0.5). UP.multiC 0 = as before.
- Same spells, 2,500 practice games, stuck without a color: Peter Parker $ deck 7.4% to 3.9%, no price limit 7.0% to 7.6% (even); Locust God 4.1 to 1.4 and 3.0 to 1.1;
  Rin and Seri 2.7 to 1.5 and 3.9 to 3.2; Jodah 12.7 to 3.9 and 12.4 to 4.6. (Locust God and later: before off-color fetches were counted.)
- Health heading: "4 problems to fix, and your game plan to look at." (the game plan step was missing from the count: "4 problems", "Step 1 of 5").
- Checks: v4/multic.js 9/9, planup 13/0 (it allows the land rows' own floor), worstcut 7/0, carduse pass, genhealth 0 of 4 unhealthy, tuneall benchmark unchanged, UI-MULTIC-01 new,
  and 13 related screen tests. Full run still to do with the batch.
- Mana target, not changed (question from the owner: is 50 normal?): 15 ramp is what Peter Parker's players run (EDHREC play rates x 1.15), not the price of the legends. About
  3,960 real 3-color decks: 36 lands and 14 ramp on average, 48% at 50 or more. Counting web-slung legends at 3 mana would lower the land target to 32; players run 34, so don't.

## In version 1.0.46 — Upgrades replace the worst card, not the weakest (31 Dec, branch claude/project-thread-5solgq, not live)

Owner, 31 Dec: "Upgrades shouldn't replace the lowest powered card. It should replace the worst card with power, gameplan, and health considered."
Then: "Deck health should change priority based on if it fixes a health issue or just slightly makes it better ... a slight health gain
shouldn't outweigh a good ramp spell replacing a poor one."
- engine/strength.js cutWorth: every spell gets 45% power (its place in the deck), 40% game plan, 15% health; a card the practice games never
  use drops further. The Upgrades builds (strBuild with worth), Money to spend, the card window, the player's Health fixes and "cards to
  take out" lists take the worst first. Rows say why the card goes.
- Health leads only when the swap mends a problem: a job Health calls too many (okay or bad) goes first, worst card first, unless the card
  coming in does that job or overfills its own (cutFixes, cutTier 0.5). Being one short or within 15% no longer counts as short.
- The upgrade builds could never take out surplus removal, draw or ramp before (the deck's own counts were the floor); now they can,
  down to where Health stops complaining. An off-plan card for a job the deck is short of may take a surplus card's slot (planSwapOk).
- Fixed on the way: locked cards could be given up by the upgrade builds.
- Unchanged: new decks, the power scale's reference builds, and cuts for an incoming land. UP.worst 0 = as before.
- Measured, four stock decks: similar row counts and gains (Wakanda 14 rows to 13); surplus sample decks trade 7-8 surplus cards first.
  Against what players of the stock decks really cut (bench.js, top 5 agreement): tune .00 to -.10, test .15 to .11, slightly lower.
- The page itself never plays practice games for this (CUT_PLAY; UI-USE-01 caught it with the tests' S.syncRecs mode): picks made on
  the page go without that reading until the background core's arrive.
- Quick checks: v4/worstcut.js (new) 7/7 on 4 decks, planup 13/13, improve 23/23, carduse passes, 19 UI tests incl. UI-WORST-01 (new);
  UI-B94, B97 and CUTROLE now expect the new order. health.js 4/24 as on 1.0.43. No full run.
## Next batch: owned cards that are in another deck (31 Dec, not released)
- Owner: "Owned cards in a deck need to not be advertised to a player like they are available for use". Any owned card counted as free
  to use in every deck. Now each copy belongs to one deck; a card counts as owned for a deck only when a copy is its own or in no
  deck. Otherwise it has its price, counts in budgets and the Buy List export, and says "Yours is in <deck>". Covers Upgrades,
  Health fixes, money to spend, the card window, Card search, the Buy List, Versions, builds from your cards and Decks you can build.
- Tests: UI-INUSE-01 new, COL-31 to 35 new, UI-CS-OWN-01 and UI-B112-01 updated; 18 related screen tests pass. Full run not done.
  v4/architect.js ARH-01 fails the same way without this change.
## In version 1.0.46 — every card that discards counts for a discard plan (branch claude/project-thread-p776rh, 31 Dec 2026, on 1.0.44)

Aaron, 31 Dec, declining idea lootdraw: "This still allows players to get through more cards and they draw. Leave it and count any card that
discards towards discard game plans." Looting stays card draw. discards(c) (engine/strats.js) reads who a card makes discard: 215 more cards
count for Discard your own cards (looters worded "up to two", connive, Blood tokens, wheels, lands), 77 more for Hand disruption (each player
or opponent loses "... or discards a card", ward—discard). Hand disruption counts those at 0.7, so Thoughtseize still comes first; EDHREC's discard,
self-discard, looting and madness themes read them too (AIM_PART). Ward—Discard no longer counts as discarding your own cards (13 cards). Not
counted: cards that only discard themselves (cycling has its own plan).
Decks finished before and after: four with a discard mechanic picked changed by 5 to 12 cards and hold about as many discard cards; Gonti with
the whole Hand disruption plan and the decks without a discard plan did not change.
Quick check: accept 39/39, semantics 61/2 (same two as before), v4/strats.js, Apex upgrade bench identical, UI STRAT-01, SUM-01, PACK-01 and
PLANPICK-01 pass. No full run, generator bench or devices_ui (batch run).
What's new: "Every card that discards now counts toward your discard plans, for your own hand or your opponents'."

## Version 1.0.44 live (31 Dec, build 1.0.0-rebuild.173, Deck Builder 275), hotfix

Aaron 31 Dec 04:42Z: regenerating picks on iPhone showed a page cut off at Filters. Cause: in Safari's engine the Build panel kept its old height when a section inside it opened, and .app clipped everything below. Fix (claude/project-thread-1b5lqx 8ab8adc3): 4 CSS lines in deck/index.html phone-only media blocks; check script deck/tools/tests/suite/webkit-panel.py (WebKitGTK: cut-off 853 px on 1.0.43, 0 after). Shipped alone on quick checks.
- Tests: Deck Builder quick 13/13 on the stamped build; WebKitGTK panel check by the fix thread (phone upright and sideways 0 px cut off, iPad portrait unchanged).
## Next release — old test misses and the deck health tool brought up to date (31 Dec, branch claude/project-thread-0g3ect, tests and tools only)

No app file changed; on 1.0.43 (7e0b728c). Every one was the test or the tool, not the app:
- flows_ui "Commander Companion header": the title names the screen since the visual rebuild (ui/views.js), so a seat's Deck Builder button shows My Decks. The test now
  checks the logo and that title. 34/34.
- semantics "Selvala …": a repeating draw for every player keeps the draw job (owner, 28 Nov). "Looting is filtering": looting is still read as filtering, but the rules
  reading adds the draw job (UP.v2r draw+). The test now states both. 64/0.
- v4/health.js read 4 of 24 because it counted "too many" as a problem, which Aaron left as a warning (28 Dec, UP.hOver 0). It and genhealth.js now share one reading of the
  Health tab (v4/healthread.js); too many is listed as "over". 24 of 24 healthy; a deck stripped of draw and lands still reads as a problem.
- Open (idea lootdraw, Aaron's choice): 181 cards count as card draw for looting alone. Left out in a trial, 11 of 13 built decks changed, scores moved -3 to +2, none fell
  short on draw.
- Not run: full suites. V4/freeze-check.sh (S21-a) still fails: it guards a freeze that ended 6 Dec; not touched.

## Version 1.0.43 live (31 Dec, build 1.0.0-rebuild.172, Deck Builder 274)

Midnight ET batch on 1.0.42: card batches 81-88 (claude/project-thread-049nky 7ac0e671; entries below, incl. attack taxes), pasted decks start on the plans their own cards show (claude/project-thread-e3ce9c c7966777), and the counters strategy reads cards that add to any counter (claude/project-thread-p776rh d67cce6e; entry "Next release — Doubling Season counts as a counters card" below).
- Pasted deck plans: ui/gameplan.js ownPlans/setOwnPlans, d.aimOwn; themeDefaults leaves such decks alone. Decks you already have, precons and shared links are unchanged. Lists under 15 nonland cards, or with no clear plan, start on the popular themes as before. Also fixed: the upgrade question after a paste could leave out the popular plans while they were still loading. Test UI-OWNPLAN-01. Nothing about scores or the generator changed.
- Tests: full run on the candidate passed: Deck Builder UI 217/217, accept 39/39, semantics 61/2 (old), genhealth 0 of 8 unhealthy, every node suite (258 files) passes, soak 40 x3 0 problems, game_ui 42/42, flows_ui 33/34 (old), try 20/20, saves 49/49, twodev 72/72, online 45/45, offline 5/5, devices_ui 1854/1854; quick 13/13. Gate: clash pass; S21-a (freeze-check) fails on main too. Old tool v4/health.js 4/24 (1.0.42 reads 5/24): Anje budget now has 15 draw cards against its target of 10, the same warning as Anje apex/mid; no deck without Sol Ring.

## Card rules long tail, Phase 14 batch 88 (30-31 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-87)

Fifth pass continues (/tmp/p14/rest5.txt lines 2161-2400, ranks 17,847 to 20,492) plus ATTACK TAXES. src/engine/effects-b198A-C.js,
tests b368-b370: about 80 more cards read automatically, every one's compiled effects read.
ATTACK TAXES (new, live bug): "Creatures can't attack you unless their controller pays …" was never charged although the audit
counted 17 such cards automatic. Declaring attackers (or blockers) against a tax now asks "Pay {N}?" in the usual choice window;
Don't pay keeps only untaxed creatures; Norn's Annex takes mana or life; the bot pays or holds back. Now working: Ghostly Prison,
Propaganda, Windborn Muse, Baird, Archon of Absolution, Sphere of Safety, Collective Restraint, Norn's Annex, Koskun Falls, Elephant
Grass, Dáin, Onakke Oathkeeper, Archangel of Tithes, Brainwash, Cowed by Wisdom, Oppressive Rays, Whipgrass Entangler, Sivitri,
Forbidding Spirit, War Tax, Summon: Yojimbo. Brainwash-style Auras had banned the attack outright; Archangel of Tithes could never block.
Other cards: Vraska the Cutting Glare, Combine Guildmage, Seven of Nine, Saproling Burst, Psychic Rebuttal, Unleash the Inferno,
Boonweaver Giant, U.S.S. Farragut, Leshrac's Sigil, Brain in a Jar, and 20 madness creatures whose "Madness {cost}" line now counts.
Other LIVE FIXES (agents): "Return target spell to its owner's hand" offered no target; playing a land from exile threw an error;
"Attacking creatures you control have X" was never applied (Windbrisk Raptor, Blade Historian, Bow of Nylea, Berserkers' Onslaught);
any permanent entering with Combine Guildmage out threw "Invalid regular expression".
Leads: "Whenever one or more creatures die" never fires; "if X, A. B." holds back only A; Isu the Abominable counted automatic but
its top-of-library permission is unapplied; Oppressive Rays doesn't tax mana abilities; a goaded creature is still preselected when
taxed; the audit overcounts unread "can't …" statics.

## Card rules long tail, Phase 14 batch 87 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-86)

Fifth pass continues (/tmp/p14/rest5.txt lines 1801-2160, ranks 14,421 to 17,846). src/engine/effects-b197A-C.js, tests b365-b367:
about 60 more cards read automatically, every one's compiled effects read (Liliana the Necromancer, Retrieve, Pull from the Deep,
Keldon Firebombers, Blast of Genius, Disaster Radius, Thrive, Death's Oasis, Moonlight Bargain, Standardize, Dovin Grand Arbiter,
Isareth the Awakener, Crop Sigil, Lagrella, Cloudkill, Torch the Tower, the Advocates …).
LIVE FIXES. Review: effects.js isIndestructible treated any card whose text mentions "indestructible" as indestructible (about 230
cards: Selfless Spirit, Winota, Bronzehide Lion, conditional "as long as" lines always on); it now uses combat's cardHasKeyword.
Agents: protection from a creature type was never enforced (Baneslayer Angel, Elite Inquisitor, Yawgmoth, Katilda; entry.js);
"costs {1} less for each creature in your party" counted every creature; "When enchanted creature is dealt damage, destroy it"
destroyed the source (fixed for Cracked Skull); a line granting toxic counted as the creature's own toxic.
Leads: ATTACK TAXES ARE NOT IMPLEMENTED (Ghostly Prison, Propaganda, Sphere of Safety, Windborn Muse, Baird … about 20 cards counted
automatic); mana abilities' riders dropped (Shaun & Rebecca); conditionalSelf matches only the full card name (legends' short
names); "assign combat damage as though it weren't blocked" unimplemented (Thorn Elemental); "loses all abilities" keeps activated
abilities; Rohirrim Chargers and Inniaz take 40 s+ in analysis.

## Card rules long tail, Phase 14 batch 86 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-85)

Fifth pass continues (/tmp/p14/rest5.txt lines 1441-1800, ranks 11,495 to 14,414). src/engine/effects-b196A-C.js, tests b362-b364:
about 75 more cards read automatically, every one's compiled effects read (Cataclysm, Contagion, Choice of Damnations, Chandra Heart
of Fire, Helm of Obedience, Tempting Wurm, Quiet Speculation, Peer Pressure, Reverse the Sands, Fated Clash, Tyrant of Discord,
Infernal Offering, Epiphany at the Drownyard, Laboratory Drudge, Llanowar Greenwidow, Homer the Hermit, Ellie Brick Master …).
LIVE FIXES (agents): tokens made with the decayed keyword could block and were never sacrificed; Tide Shaper's "+1/+1 as long as
an opponent controls an Island" never applied; Chandra Heart of Fire's −9 went down the mana path; Consuming Blob's own power and
toughness were not applied.
Leads: a loyalty ability containing "Add" is treated as a mana ability (rules.js isManaAbilityLine; only Chandra carved out);
other "as long as an opponent controls …" statics may be unapplied; "you may X" lines can count automatic yet ask by hand
(ops.js effectRunsByItself); a planeswalker losing its last loyalty to an effect may stay; Sneak is not implemented (several cards).

## Card rules long tail, Phase 14 batch 85 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-84)

Fifth pass continues (/tmp/p14/rest5.txt lines 1081-1440, ranks 8,914 to 11,493). src/engine/effects-b195A-C.js, tests b359-b361:
about 68 more cards read automatically, every one's compiled effects read (Phyrexian Dreadnought, Scrambleverse, Niv-Mizzet Reborn,
Second Sunrise, Capital Punishment, Tempt with Reflections, Kiora Master of the Depths, Pox, Magister of Worth, Counterpoint,
Reinterpret, Sail into the West, Cruel Reality, Draco, Saheeli's Directive, Tyrant's Choice, Archnemesis, Aziza …).
LIVE FIXES (agents): "Remove three counters from among creatures you control" and "Sacrifice up to three permanents" costs were
free; Archnemesis made the attacker lose the life; Zurgo and Ojutai's "hexproof as long as it entered this turn" was never applied
and its combat trigger fired once per Dragon.
Leads: other "one or more <type> you control deal combat damage" triggers may fire once per creature; restricted mana ("Spend this
mana only to …") is not enforced; "target noncommander creature" can pick a commander (1 card); "Partner with" has no enters search;
gifts on permanent spells may never be given; Geyadrone Dihada's protection unenforced; Whiskervale Forerunner hangs the audit.

## Card rules long tail, Phase 14 batch 84 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-83)

Fifth pass continues (/tmp/p14/rest5.txt lines 721-1080, ranks 6,333 to 8,913). src/engine/effects-b194A-C.js, tests b356-b358:
about 57 more cards read automatically, every one's compiled effects read (Vendilion Clique, Detention Sphere, Temporal Extortion,
Thrilling Encore, Intellect Devourer, Lich's Relic, Gix's Command, Nissa Steward of Elements, Lord Xander, Kheru Spellsnatcher,
Backdraft Hellkite, Shiko and Narset, Breeches the Blastmaker, Vivien on the Hunt, Mirrorshell Crab, Aether Spike …).
LIVE FIXES. Review: plural targets with "you control" offered nothing ("Put a +1/+1 counter on each of up to two target creatures
you control", "up to two target lands you control"; about 75 cards; requirements.js matchesPermanentScope). Agents: "Sacrifice N
<Type> tokens" costs were never paid (Falkenrath Forebear, Tawnos Solemn Survivor); sacrificed-as-cost permanents and fallen Auras
were not "put into a graveyard from the battlefield this turn"; "If a player would begin an extra turn, that player skips it" was
never applied (Ugin's Nexus); "target artifact spell" looked on the battlefield; granted annihilator and myriad unread; Strive-style
"for each target beyond the first" costs needed the word Strive.
Leads: Narset of the Ancient Way's +1 gains no life; Azula's cast-exiled static unimplemented; "becomes the target" triggers on
countered creatures may not fire; coin "lost" test is true when no coin was flipped (effects.js); the audit counts unverified statics
(Nalia, Yurlok) and only front faces (Unstable Glyphbridge); Transmutation Font's token cost unpaid; Stranglehold's extra-turn skip.

## Card rules long tail, Phase 14 batch 83 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81-82)

Fifth pass continues (/tmp/p14/rest5.txt lines 361-720, ranks 3,863 to 6,300). src/engine/effects-b193A-C.js, tests b353-b355:
about 83 more cards read automatically, every one's compiled effects read (Replenish, Exhume, Open the Vaults, Compulsive Research,
Birthing Ritual, Scavenger's Talent, Vraska Golgari Queen, Ob Nixilis Reignited, Kaito Cunning Infiltrator, Sylvan Offering,
Smallpox, Cataclysmic Gearhulk, Reflector Mage, Heartless Act, Magma Opus, Prismari Charm, Akroma Vision of Ixidor, Norin the Wary,
Wheel and Deal, Sadistic Shell Game, Killing Wave, Rush of Dread, Mirrorform, Horde of Notions, Reconstruct History …).
LIVE FIXES. Review: "Other Goblins you control get +1/+1" and about 120 other lords that name the type without the word "creatures"
(Goblin Trashmaster, Imperious Perfect, Tomb Tyrant, Pack Leader, Lord of the Accursed, Magda …) gave nothing (combat.js
continuousPtBonus; plurals read as Elves → Elf, Mice → Mouse). Agents: an emblem ability that names a target was refused (rules.js);
Deep-Sea Kraken's suspend trigger never ticked; Norin could come back as the wrong card.
Leads: noncombat damage ignores lifelink (Sorin, Vengeful Bloodlord's lifelink grant unapplied); Cases' "To solve" not tracked;
suspended cards' other printed triggers ignored in exile; "Exile this … Return it at the beginning of the next end step" can return
the event card instead (fixed for Norin only); Hithlain Rope's "can't be sacrificed" unenforced; "target Dinosaur you control"
offered nothing in one test; Maddening Hex takes ~45 s in analyzeDefinitionSupport (old); "and have hexproof/haste" parts of
type lords (Devil Dinosaur, Gallia) not checked.

## Card rules long tail, Phase 14 batch 82 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43 with 81)

FIFTH PASS, from the top again: the most popular cards still by hand (list /tmp/p14/rest5.txt = audit r51's by-hand cards minus those
read in batches 74-81; a fresh audit was killed twice by container restarts). src/engine/effects-b192A-C.js, tests b350-b352: about
106 more cards read automatically, every one's compiled effects read (Return of the Wildspeaker, Genesis Wave, Past in Flames,
Settle the Wreckage, Reveillark, Spellstutter Sprite, Teferi Hero of Dominaria, Mimic Vat, Court of Ambition, Thief of Sanity,
Professor Onyx, Ral Crackling Wit, Eerie Ultimatum, Patriarch's Bidding, Krark the Thumbless, Jodah the Unifier, World at War …).
LIVE FIXES. Review: "When you next cast an instant or sorcery spell this turn, copy it" never ended and copied a spell turns later
(triggers.js dueDelayedTriggers: sameTurn spell-cast watchers end with their turn); Breena's life check had been put on every "Whenever a player attacks one of your opponents" trigger (Ellie, Combat Calligrapher). Agents: "You may cast … spells as though they
had flash" did nothing (Leyline of Anticipation, Vedalken Orrery, Yeva); lands entering with counters got none (Gemstone Mine,
Vivid lands); "… enters with an additional +1/+1 counter" did nothing (Metallic Mimic, Renata, Giada); "cost {1} less for each …"
always took off 1 (Animar, Hamza, Mizzix, Magnus …); firebending was not implemented (~26 cards); a copied permanent spell vanished
instead of becoming a token; "put into a graveyard this way" ignored milled/discarded cards; spell-cast triggers ignored "during your
turn" and "from your hand/graveyard"; "Creature tokens you control have haste" never applied; Odric counted as having every keyword
it names; "artifact or creature" activated targets refused with no artifact; "No more than one creature can attack" unenforced;
Sagas with a named "Search your library" chapter went by hand.
Leads: "Target Aura or Equipment you control" offers only Equipment; creatures put onto the battlefield from a graveyard skip
"enters with N counters"; Master Biomancer, Kalain, Dearly Departed not covered by the entry-counter fix; Hinata and The Kenriths'
Royal Funeral still a flat 1 off; Aluren's flash unread; extra combat from the first main phase loses the main phase between
(Aggravated Assault); emblem ids can collide; copy-of tokens have no mana value; "Do this only once each turn" used up on decline;
"When … dies, you may exile that card" compiles as a battlefield exile (fixed for Mimic Vat only).

## Card rules long tail, Phase 14 batch 81 (30 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.43, batches 70-80 are live in 1.0.42)

The last 147 ranked cards of the fourth-pass list (ranks after 30,691; src/engine/effects-b191A-C.js, tests b347-b349): about 77 more
cards read automatically, every one's compiled effects read (the Invasion Battlemages, the Surging Ripple cards, Haunting Echoes,
Sowing Salt, Thought Hemorrhage, Quash, Living Destiny, Opal Acrolith, Wiitigo, Moratorium Stone, Scour, Heroism, Fettergeist …).
New: which kicker was paid (transactions.js kickedWith / kickCount), Ripple, "reveal a creature card" as a cost, "Activate only if this
creature is blocked/blocking …" parts in activation-b64r.js.
LIVE FIXES. Review: cardHasKeyword read the keyword word anywhere in the rules text, so reminder text and "… with flying" phrases
granted it: every Reach creature flew (Giant Spider: "can block creatures with flying"), as did Dragon Egg, Hornet Nest, Moonblade
Shinobi and about 850 other card/keyword pairs (checked on all creature cards: no printed keyword lost). Now reminder text and
"with/without …" phrases are dropped first, and an animation's own keywords ("becomes a 4/4 creature with flying") are read from the effect. "Each (other) creature you control with a +1/+1 counter on it has X" (Ainok Bond-Kin, Abzan
Falconer, Hagra Constrictor … 20 cards) was never applied; it is now. Agents: flashback "Pay N life" was never paid (Deep Analysis);
"Whenever enchanted/equipped creature attacks or blocks" never fired on a block; "Sacrifice a <colour> creature" costs were never paid
(Homarid Spawning Bed, Thelonite Monk); "<Colour> creatures don't untap" never applied (Wrath of Marit Lage); card.blockedTurn was
never set; Surging Flame's Ripple did nothing.
Leads: the other Opals keep the Enchantment type when they become creatures; game.combatState stays set after combat; "target
face-down creature" and "nonattacking, nonblocking creature" are not filtered; mechanics.js still calls Ripple manual; Magnetic
Mountain can reuse the Thelon's Curse reader. The fourth-pass by-hand list is finished; the next pass needs a fresh audit.
## Next release — Doubling Season counts as a counters card (branch claude/project-thread-p776rh, 30 Dec 2026, on 1.0.42)

Idea doublecounters, approved by Aaron on the status page 30 Dec 20:27Z. The +1/+1 counters strategy (THEMES.counters, engine/core.js) also
reads cards that add to counters of any kind: 16 more, among them Doubling Season, Vorinclex, Pir, Winding Constrictor and Lae'zel. With
those as commander, Vorinclex, Lae'zel, Pir and Doc Samson are now read as counters decks (they read as aggro, Warriors, nothing, Doctors).
Seven finished decks compared: with counters picked, Ghalta (13 cards) and Felothar (8) changed and now play Doubling Season; Captain America
and Leonardo did not change, nor did three decks without the pick. All 99 cards, no health gap. Upgrade bench (Apex), semantics and accept
read the same as 1.0.42. Aaron, 31 Dec: "How about ozolith?": both Ozoliths already counted; two cards worded alike did not and now do
(Me, the Immortal keeps its counters; Nikara, Lair Scavenger draws when a creature with counters leaves), four decks rebuilt unchanged. No generator bench, devices_ui or full suite (batch run).
What's new: "Doubling Season, Vorinclex and other cards that add more of any counter now count for the +1/+1 counters strategy."

## Version 1.0.42 live (30 Dec, build 1.0.0-rebuild.171, Deck Builder 273)

Midnight ET batch (Aaron 29 Dec 03:01Z: batches, one test run each). On 1.0.41: card batches 70-80 (claude/project-thread-049nky 2d246fd;
audit of 70-73 = 28,473 automatic, 74-80 about 510 more by quick checks) with their live rules fixes (entries below), and suggested cuts
follow a card's job first, then power (claude/project-thread-5solgq 4f15a8c). plan-facts.js kept at main's table.
Tests (30 Dec): full suites all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 213/216 (UI-B97-01, B103-01,
B122-01 pass alone); try_ui 20/20; offline 5/5; saves 49/49; twodev 72/72; devices_ui 1854/1854; soak 0 problems; quick 13/13. Gate gameplay
S21-a (freeze-check) and v4/health.js (5/24, no deck without Sol Ring) read the same on live 1.0.41: old tools, not this batch.
- Online games server redeployed from 1.0.42 (Aaron's yes, 30 Dec 05:56Z): function version 7; live server answers (unknown code → 404 message).

## Card rules long tail, Phase 14 batch 80 (29-30 Dec, branch claude/project-thread-049nky, not live; queued with 70-79)

Ranks 26,845-30,691 (src/engine/effects-b190A-C.js, tests b344-b346): about 85 more cards read automatically, every one's compiled
effects read (Time and Tide, Lobotomy, Shimian Specter, Stangg, Hedron Alignment, Kheru Lich Lord, Energy Vortex, Seraph, Krovikan
Vampire, Psychic Allergy, Taunt, Dread Charge, Emberwilde Djinn, Pillar Tombs of Aku, Fold into Aether, Urza's Miter, Revenant
Patriarch, Cankerous Thirst, Wild Might, Rhystic Shield, Midnight Ritual, Parallax Nexus, the "Beam me up" cards …). New: "Beam me up"
cast from the graveyard (casting.js; Final Frontier and Federation Resupply were counted automatic but never offered it), choices made
as a spell resolves (ops.js gatherB190A), "unless any player pays", Taunt's forced attacks (rules.js).
LIVE FIXES. Review: "You control enchanted creature/permanent" (Control Magic, Mind Control, Treachery, Persuasion, Confiscate,
Enslave, Volition Reins … 38 Auras) never changed control: combat.js auraControlB80 now gives the Aura's controller what it
enchants and restoreControlWhile (mode 'aura-b80') gives it back when the Aura leaves, moves or changes controller. Audit r51 read
(batches 70-73: 28,473 automatic, 281 gained, 10 intended by-hand moves): "any number of target … with different controllers /
controlled by different players" offered nothing (Cloud's Limit Break, Chaos Mutation, Lagrella, Protector of the Wastes):
requirements.js now matches the rest and keeps one per controller. Agents: "If {C}/{W} was spent to cast this spell" was never true
for a resolving instant or sorcery (colours come with the stack object now); "until your next turn" keyword grants never ended;
Guerrilla Tactics did its discard trigger when cast; "a spell or ability an opponent controls causes you to discard" fired on any
discard (Metrognome, Quagnoth, Spiritual Focus …; now only discards a resolving opponent's effect causes). Old "stays by hand"
expectations now read and target-checked: b131, b206, b283.
Leads: "target … with a +1/+1 counter on it" not filtered (Simic Basilisk by hand); "nonwhite creature card from your hand" offers
nothing; "Exile that token when SELF leaves the battlefield" alone compiles to an immediate exile; a card's own name inside a token
name was rewritten (fixed for Stangg only); Wellgabber Apothecary "tapped Merfolk or Kithkin"; Boggart Loggers "Treefolk or Forest".

## Card rules long tail, Phase 14 batch 79 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-78)

Ranks 23,200-26,844 (src/engine/effects-b189A-C.js, tests b341-b343): about 85 more cards read automatically, every one's compiled
effects read (Rules of Acquisition, The End, Rocket Launcher, Historian's Wisdom, Reins of the Vinesteed, Nature's Wrath, Hellhole
Flailer, Mannichi the Fevered Dream, Nebuchadnezzar, Unnatural Hunger, Omen of Fire, Burning of Xinye, Eye of Singularity, Circle of
Confinement, Scent of Brine, Brine Seer, Ashnod's Cylix, Necromentia, Rohgahh of Kher Keep, Odds // Ends, Lightning Reflexes, Parapet,
Pestilent Haze, Primordial Ooze …). Shared hooks: casting.js cost reduction (The End), flow.js "sacrifice it at the beginning of the
next cleanup step" and "since your most recent turn began", triggers.js trigger matches (Venom, Eye of Singularity, Circle of
Confinement; Reins of the Vinesteed triggers while the Aura is still on the battlefield), attachments.js "for each blood counter"
granted ability, combat.js Historian's Wisdom bonus. Review fix: "gains hexproof from blue and from black" gave the second colour as a
bare keyword "from black" with no hexproof (compileEffectText wrapper now keeps the head word, or sends the card by hand). b131 fails
2/67 on the batch 78 tip too (older "stays by hand" expectations), not from this batch. Quick tests (q79A/B) pass.

## Card rules long tail, Phase 14 batch 78 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-77)

Ranks 19,875-23,199 (src/engine/effects-b188A-C.js, tests b338-b340): about 84 more cards read automatically, every one's compiled
effects read (Extinction, Balancing Act, Global Ruin, Denying Wind, Supreme Inquisitor, Psychic Intrusion, Mind Sludge, Teferi Master
of Time, Shai-Hulud, Chief Magistrate of Mercadia, Fortunate Few, Bend or Break, Twist Allegiance, Cursed Rack …). Live fixes from
the agents: "This spell has flash as long as …" counted as always having flash (Crashing Tide, Graveyard Shift, Supernatural Rescue,
Mutual Destruction); Illusion Spinners' "hexproof as long as it's untapped" was never applied; casting another player's card from
exile with permission was refused (Gonti-style cards). Review found no misreads. Leads: b181B-brain leaves permitted cards in the
other player's exile, where they likely can't be cast; graveyard "if paid" asks (gatherB182C) may hit the replay problem Rootwater
Thief had; the test harness t.give(i, 'Forest', 'library') returns the same card each time.

## Card rules long tail, Phase 14 batch 77 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-76)

Ranks 16,813-19,874 (src/engine/effects-b187A-C.js, tests b335-b337): about 65 more cards read automatically, every one's compiled
effects read (All Suns' Dawn, Pieces of the Puzzle, True Polymorph, Spelljack, Agonizing Remorse, Riddle of Lightning, Divine
Gambit, Treacherous Urge, Restore Balance, Magus of the Balance, Sarkhan the Mad, Tezzeret the Schemer, Obscura and Riveteers
Confluence …). Live fixes from the agents: an "Add" inside a quoted token ability made the whole ability a mana ability, so it gave
mana instead of making the token (Tezzeret the Schemer +1, Freyalise +2, Spawning Bed …; Liliana of the Dark Realms, Commodore Guff,
Svella and Kibo go back to by hand); "where X is the number of artifacts you control" limited the target to your own creatures;
"Activate only if …" was never checked for abilities used from a graveyard or hand (Skarrgan Firebird). Review, live: "Choose a
color. Target creature gains protection from the chosen color" granted a keyword that protected from nothing (Brave the Elements,
Akroma's Blessing, Benevolent Blessing, Cho-Manno's Blessing, Flickering Ward …); the colour is now picked and applied, and Floating
Shield (colour chosen as it entered) goes by hand. Leads: damage a creature deals through a spell ignores deathtouch and lifelink;
legal.js still shows graveyard abilities whose "Activate only if" fails; graveyard targets ignore a colour unless a type word is in
the scope; an effect "Choose a color." fails with no permanent on the battlefield.

## Card rules long tail, Phase 14 batch 76 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-75)

Ranks 13,972-16,812 (src/engine/effects-b186A-C.js, tests b332-b334): about 60 more cards read automatically, every one's compiled
effects read (Blightning, Do or Die, Steam Augury, Ill-Gotten Gains, Recall, Mirrorweave, Zndrsplt's Judgment, Blight Herder,
Ulamog's Nullifier, Thranduil's Decree, Demonfire, Doom Foretold, Echo Mage, Orzhov Charm …). Live fixes from the agents: Brass
Herald's "+1/+1" was never applied; Serpent of the Pass's cost reduction counted no Lessons; Nyxathid's −1/−1 per card now applies;
Defossilize's explore lost its counter; Demonfire could never be countered. Review, live: a conditional "this spell can't be
countered" (Banefire at any X, Exquisite Firecraft, Dragonlord's Prerogative) made the spell uncounterable always; now only when
it holds (Dragonlord's Prerogative's condition is not checked, so it can be countered); "creatures you control of the chosen type
get +N/+N" was never applied (Icon of Ancestry, Vanquisher's Banner, Patchwork Banner, Morophon, Adaptive Automaton, Obelisk of
Urd, Door of Destinies' per-counter bonus … 16 cards), now in combat.js. Nissa, Genesis Mage back to by hand: "and up
to two target lands" was swallowed into the creature target. Leads: "When enchanted creature is dealt damage, destroy it" (Cracked
Skull) binds the damage source; the keywords those chosen-type anthems also grant (Chronicle of Victory, Oko's emblem) are
not applied; Tazri, Beacon of Unity offers no changelings.

## Card rules long tail, Phase 14 batch 75 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-74)

Ranks 11,602-13,963 (src/engine/effects-b185A-C.js, tests b329-b331): about 60 more cards read automatically, every one's compiled
effects read (Amareth, Ashcloud Phoenix, Catastrophe, Hinder, Jadelight Ranger, Oko the Ringleader, Phantom Steed, Torsten,
Tolarian Contempt, Gluttonous Hellkite, Rout, Ghitu Fire, Saproling Symbiosis …). New from the agents: "cast it as though it had
flash if you pay {N} more" is its own way to cast (casting.js 'flash-paid'), Rona's discard-two graveyard cast, granted training,
"During your turn … has indestructible", "Horses you control have haste", "Other Soldiers you control have …", keyword counters
on entry. Review, live: a loyalty ability that adds mana (Chandra, Torch of Defiance +1) was treated as a mana ability, so it could
be used again and again for free with no loyalty change (Xenagos, The Aetherspark … about 20 planeswalkers; ops.js now pays the loyalty
first); "N target cards from a single graveyard" (Kaya, Orzhov Usurper +1, Pestilent Cauldron) offered nothing and now asks which
graveyard, then the cards; Whirlwind Technique could airbend one creature twice. Leads:
"target Planet you control" scope offers nothing; other granted triggered keywords (annihilator, mentor) are probably unapplied.

## Card rules long tail, Phase 14 batch 74 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-73)

Ranks 9,534-11,601 (src/engine/effects-b184A-C.js, tests b326-b328): 74 more cards read automatically, every one's compiled effects
read (Death Cloud, Reality Smasher, Phyrexian Negator, Flux, Breakthrough, Jadelight Spelunker, Oildeep Gearhulk, Saheeli the
Gifted, Ashiok Nightmare Weaver, Step Between Worlds, Martyr's Bond, Mishra's Command …). Live fixes from the agents: "Sacrifice
<short name>:" costs were never paid (Syr Ginger, Arek, Hajar, Boromir … about 22 cards); a sacrificed creature's power is its power
as it was sacrificed; "Activate only once" is enforced; statics counted automatic but never applied now work (Heavenly Blademaster's
anthem, Alrund's +1/+1, Dakkon's starting loyalty, Djeru-style). Review, live: Auras and Equipment with "gets +N/+N for each …"
gave a flat +N/+N (Blackblade Reforged, Cranial Plating, Ethereal Armor, Lashwrithe … about 55 cards); attachments.js now counts it,
and the ~15 whose count the game cannot read (Gleam of Authority, Strata Scythe, "other …", "attached to it") are by hand. Leads:
"Other <Type>s you control have haste" (no word "creatures") is not applied; a Saga put onto the battlefield gets no lore counter
until your main phase; the audit may not check back faces; "collect evidence" costs are never offered; abilities.js line "creatures
you control have / gain …" marks any such static supported.

## Card rules long tail, Phase 14 batch 73 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-72)

Ranks 7,539-9,533 (src/engine/effects-b183A-C.js, tests b323-b325): 75 more cards read automatically, every one's compiled effects
read (Invoke Despair, Primal Surge, Smokestack, Tangle Wire, Desecration Demon, Duneblast, Once Upon a Time, Sage of Hours, Door to
Nothingness, Tasigur, Liliana the Last Hope, Garruk Apex Predator …). Foretold cards with {X} only in the foretell cost now ask for X
(ops.js). Review, live misreads fixed: "Counter target spell unless its controller pays {N} for each …" countered with no payment
offered (Rune Snag, Spell Stutter, Countervailing Winds, Ixidor's Will … 11 cards); "target Vehicle you control" offered nothing
(Guidelight Matrix); "Until your next end step, you may play those cards" ended this turn even when cast on an opponent's turn
(Riveteers Charm). Back to by hand: "up to one target X and up to one target Y" read as one target (Kiora Master of the Depths,
Restoration Specialist, Pull from the Deep, Crop Sigil, Shreds of Sanity, Retrieve). Leads: Geyadrone Dihada's protection from
corruption-counter permanents is counted but not enforced; cast-from-top statics (Future Sight, Vizier of the Menagerie) to verify;
moveCard gives a planeswalker put onto the battlefield no loyalty.

## Card rules long tail, Phase 14 batch 72 (29 Dec, branch claude/project-thread-049nky, not live; queued with 70-71)

Ranks 5,457-7,527 (src/engine/effects-b182A-C.js, tests b320-b322): 72 more cards read automatically, every one's compiled effects
read (Cruel Ultimatum, Mass Manipulation, Storm King's Thunder, Paradoxical Outcome, Memory Jar, Archangel Avacyn, Nicol Bolas
Planeswalker, Venser the Sojourner, Telling Time, Klauth's Will …). Also: Tiered spells read like Spree with one mode; emblems with
triggers; a legendary instant or sorcery now needs a legendary creature or planeswalker to cast (was not checked); Owlbear Cub's
"eight or more lands" and Djeru and Hazoret's hand-size vigilance/haste now apply (were counted automatic but skipped); Chandra, Spark
Hunter's Vehicle pick (offered nothing). Review: Vivien, Monsters' Advocate −2 searched at once instead of on your next creature spell
(live; now by hand). Open: activated abilities that mention "search your library" are counted automatic as a plain search even with
extra clauses; "target Vehicle you control" scopes offer nothing; condition-first "As long as …" grants may be skipped. Quick check:
35 test files pass.

## Card rules long tail, Phase 14 batches 70-71 (29 Dec, branch claude/project-thread-049nky, not live; queued for 1.0.42)

Card work restarted (Aaron 29 Dec 06:09Z: "Start working on cards too"). Fourth pass over the by-hand list by popularity (ranks
982-5,455), three agents a batch (src/engine/effects-b180A-C.js, effects-b181A-C.js, tests b313-b315 and b317-b319; review tests
b316). Quick check only (Aaron 29 Dec: batches again): each batch's own cards (mini audit, every newly automatic card's compiled
effects read) and 39 test files; the full run waits for the nightly release. Count: about 124 newly automatic (batch 70: 67, batch
71: 57), 3 back to by hand (below); the whole-catalog audit is still to run.
Live misreads and free costs fixed (all in 1.0.41): "Remove N counters from this" costs were free (Umezawa's Jitte); "Exile this
artifact", "Tap N untapped X you control", "Sacrifice another X" and "Sacrifice a modified creature" costs were never paid; loyalty
"−X" was not a loyalty ability (Ugin, Chandra); lands with "If you control two or more other lands, this land enters tapped" always
entered tapped; "any number of target cards from your graveyard" offered no target; graveyard targets "with power N or less" offered
any power; "the greatest power among …" always read your own creatures (Szat's Will now reads the exiled cards; Shadowgrange
Archfiend, Discerning Taste and Skanos Dragonheart back to by hand); "other creatures you control" counted the card itself (Bighorner
Rancher, Flourishing Hunter). 19 cards take over 40 seconds each in the card checker (Karmic Justice, Shelob; also on 22 Dec code,
not in games), so audits run long.
## Waiting for the next batch (1.0.42)
- Aaron, 29 Dec: "Suggestions for removal should consider a cards role." In the card window a card's job now decides before power (engine/mana.js cutTier, bestCuts): same job first; then a job Health says there is too much of, or a card with no job and no part in the plan; then other spare cards. A card doing a job the deck still needs is never offered. Only the first group with cards in it is shown, with the reason on each. When the deck is short of the incoming card's own job, cuts come from outside that job. Ramp counts together with lands, as in Health (jobNeeded, jobTooMany).
- The same "still needed" rule (cutLosesJob) holds in Upgrades with its alternatives, Money to spend (it reads the Upgrades rows), the Health and Fix swaps, and the cards to pull for lands. Upgrades already kept jobs at their target: its rows are the same as before on the 3 sample decks. 24 generated test decks are identical.
- Tests: new UI-CUTROLE-01; UI-B89, B94, B97, B100, B101, B138, CW, SWAP, AGREE, TWO, SPEND, LANDFIX, FIXCAR-01 and UI-BUNDLE, planup 13/13, improve 23/23, carduse pass. No full run.
- Card window, putting a card in a full deck (ui/cards.js wantHtml): spare lands are ranked by the power change their chip shows, like every other card. They were ranked by the plain deck score, so for Jet Medallion in Wakanda Forever Path of Ancestry (+0.35) and Evolving Wilds (+0.41) came ahead of Fleecemane Lion (+0.72).
- UI-B97-01 (open since 1.0.38) compared the window with the plain deck score, which no swap shows any more; for Stroke of Midnight the window was right (Palace Jailer -0.08 power, Hatut Zeraze Strike Force -0.34). It now checks all three cuts against the shown number, and the spare land case.
- Not changed: when the card going IN is a land, cuts stay ranked by the practice games' deck score (landRank, shared with the Mana fix), so their power chips can read out of order. Ranking them by power was tried on 3 decks and dropped: the Mana fix went from 3 swaps to none on Doom Prevails and Wakanda Forever (3 to 5 on Lathril), because barGainFn reuses the old practice games when a land replaces a land and so misses the mana gain. The first cut alone differed for 7 of 15 lands, and there the power order was slightly better each time (0.03 to 0.12 deck score over 2,000 games).
- Tests (quick check only): UI-B89, B94, B97, B100, B133, B138, CW, SWAP, POP-01 and UI-BUNDLE pass.

## Version 1.0.41 live (29 Dec, build 1.0.0-rebuild.170, Deck Builder 272)

Owner, 29 Dec: "Fix all 88", "Yes, show me before and after first" (Deadpool in the Deck Builder), "Push everything live together".

**The 88 cards that skipped "As this enters …"** (src/engine/entry.js reads the line, src/game/as-enters.js asks and carries it out):
- Every one asks its choice before anything else sees it enter: reveal lands, chosen card and land types, names, numbers, directions, war or peace, copies, sizes, sacrifices, discards, exiles, dice and coins. What was chosen shows on the card.
- General rules fixed with them: protection also stops blocks and damage, not only targeting; cards that name one card (Meddling Mage, Pithing Needle) are enforced; "Lands you control are Plains" works; Traveler's Cloak knows nonbasic land types; kicker "and/or" asks for each cost.
- Not built: Arachne's Web-slinging alternative cost (an optional line).

**Build a Deck in steps** (branch e3ce9c; owner, 28 Dec: "Pick a main deck plan from a buffet of options and modify it by turning on mechanics"; "I want this to still have all the same controls"):
- 36 whole plans (deck/engine/packs.js), payoffs, tokens, kinds of chaos and ways to win (payoffs.js), the four steps (ui/planflow.js), the same steps in the Game plan window. Main or Support per plan (d.aimMain), how it wins (d.win). Every old control is still there. Old decks keep their picks until Use this plan is tapped.
- Measured, $250, 15 commanders, 45 decks: whole plan against a single pick +1.8 power on average; with payoffs +0.1 (-5.5 Kenrith to +5.3 Mondrak).

**Deadpool's exchange in the Deck Builder** (deck/engine/textswap.js, UP.swap):
- Cards that copy him, blink him, bring him back, or keep copies beside him count as his strategy; the card window says why. He no longer reads as a life gain commander.
- Before and after, same scale: the owner's plans $100 score 86 to 88, power 74.0 to 76.6; $250 score 90 to 90, power 80.8 to 81.1; most popular plans $100 score 87 to 88, power 78.7 to 78.3; without play data $100 score 74 to 69, power 54.7 to 52.1. Other commanders: two built, identical cards. Tool: tools/tests/suite/v4/swap.js.

- Tests: new b312 165/165 (every one of the 88 played); all 209 node suites pass; soak 40 x3 and soak with the 88 cards mixed in 40 x3, 0 problems; Deck Builder check.sh all live: engine checks as before (semantics 61/2 is old), screens 213/215 (UI-UPX-01 and UI-TAP-01 pass on rerun; UI-TAP-01 failed one rerun by 5 px on a phone first); new STRAT-14; game browser suites pass (mats_ui and online_ui each failed one check, all pass on rerun; flows_ui 33/34, old), saves_ui 49/49, twodev_ui 72/72. **Not finished:** devices_ui (every screen on 8 phone and iPad sizes), stopped at the owner's word, 29 Dec: "Stop testing everything and start holding fixes to be released in batches again it was actually faster and we got more done." Real iPhone and iPad not tested.
- Online games server redeployed from 1.0.41 (function version 6); on the live server Temple of the Dragon Queen asks for its color as it enters; test games removed.

## Version 1.0.40 live (29 Dec, build 1.0.0-rebuild.169, Deck Builder 271)

Owner, 28 Dec: "Deadpool itself as a card does not interact properly during the game. And it is impossible to test that."

- Confirmed on 1.0.39 by playing him: no question was asked, nothing was exchanged, his controller still lost 3 life a turn, and the card counted as automatic.
- **Built:** as Deadpool enters (cast, reanimated, copied, returned) his controller may choose any other creature, any player's, hexproof or not, and the two exchange rules text for as long as each stays on the battlefield. Names, types, printed size and counters stay; a size written in the text (Maro) goes with it; "as this enters" lines he gains are asked; copies copy the printed card; a creature that dies uses the text it had. Rules: 701.10, 612, 613 layer 3.
- The board marks both with ⇄ and the card window shows the text they have now.
- **Try a card** (Play Game → Free Play): pick any cards, say where each starts, play them against the practice bot. Deadpool is there the first time. Not recorded in the profile; asks before replacing an unfinished game.
- **False "automatic":** "As … enters" lines nothing carries out now count as by hand in the support check and the audits. 88 cards were hidden by it; each was played and did nothing. The game itself does not tell the player yet. Owner decides before any is built.
- Deck Builder (report only, nothing changed): it has no notion of the exchange. The bot takes the opponents' biggest creature, whatever its text.
- Tests: new b311 47/47 and try_ui 20/20; all 203 node suites pass, soak 40 x3 with 0 problems; browser suites all pass except flows_ui 33/34 ("Deck Builder opens with the Commander Companion header", old, fails since 1.0.2); devices_ui 1560/1560 (now with Free Play and Try a card); Deck Builder quick 13/13. Not run: engine benches and the full Deck Builder screens (no Deck Builder code changed; plan-facts.js gives every card the same facts as before). Real iPhone and iPad not tested.
- DONE 29 Dec (owner: "Just stop all games to update"): the online play-over-time rules server (Supabase function `games`) was redeployed from 1.0.40 with `sh cloud/deploy-games.sh` (function version 5, was 4 from 7 Nov). A two-player test game on the live server swapped Deadpool and Serra Angel; test games removed. Releases do not deploy it: rerun the script when engine changes should reach online games.

## Version 1.0.39 live (28 Dec, build 1.0.0-rebuild.168, Deck Builder 270)
- Aaron, 28 Dec: Maximum Chaos "still shows 2 different prices on phone and ipad" ($333 and $327).
- Cause: each device read prices at its own times (the day's file, chosen printings once every 24 hours, a card's window when opened) and kept them to itself. Reproduced on 1.0.38 with part of the deck: $40.90 and $50.15 for the same cards.
- Fix: the prices of the cards in decks and buy lists are in the save, S.profile.px, each with when it was read; the newest reading is the price on every device (ui/storage.js priceShare). It is no edit: deck times, Undo and the "Updated from your other device" message ignore it. When the page opens, the other devices' prices come in before this one's go up.
- Every deck shows a deck code and when it last synced (More…, Version history): the same code on two devices is the same cards and printings (deckCode).
- Tests: twodev_ui 94/94 (new: one-price), saves_ui 49/49, accounts 70/70, offline 5/5, update 4/4, devices_ui Deck Builder part 490/490. Screens 208/213: UI-STATS-01, UI-B103-01, UI-B122-01 and UI-READS-01 failed in the full run and passed when rerun; UI-B97-01 fails the same way on 1.0.38 (OPEN: for Stroke of Midnight the card window leads with Palace Jailer, 0.33, over Hatut Zeraze Strike Force, 0.34). Not run: engine benches and game suites (no engine or game code changed). Real iPhone and iPad not tested.

## Version 1.0.38 live (28 Dec, build 1.0.0-rebuild.167, Deck Builder 269)
- Aaron, 28 Dec: "Budget needs to be adjustable later in the upgrades page so a player can say they have 50 dollars to spend or whatever the amount is and you show them what they can get." The spend slider was folded away under the pages; it is now always on top of the upgrades with a box for any amount (#upset-amt, d.upSet.spend), separate from the budget the deck was built with.
- The plan (ui/upgrades.js spendPlanOf) picks at most one card per upgrade, from its Budget, Mid, Apex or owned card, for the most power together within the money; before, only Apex cards were tried. It lists every card, price, total and what is left. Swaps made since the amount was set come off it (d.upSet.paid, written by doSwap; spentOf). Another amount no longer makes the upgrade list again (RECS_SKIP). The power after the plan is worked out after the page is drawn.
- Tests: check.sh screens live 210/213: UI-B103-01 and UI-B122-01 passed when rerun; UI-B97-01 fails the same way on 1.0.37 (two cards 0.01 apart shown in the other order). New UI-SPEND-01 (typed amounts, cheaper levels, money left after a swap and its Undo). devices_ui 1476/1476, saves_ui 49/49, twodev_ui 64/64, offline 5/5. Not run: engine benches and game suites (no engine or game code changed).

## Version 1.0.37 live (28 Dec, build 1.0.0-rebuild.166, Deck Builder 268)
- Aaron, 28 Dec: "I don't want new decks mana capped. Just clearly warned". A Commander deck of 90 cards or more whose mana check reads Okay or Bad for too much shows a warning above its tabs, on every tab but Health, new decks included (ui/health.js manaWarnHtml): how many over, Trim it, Ignore. UP.hOver stays 0.
- Card use never flags a card that gives back what it exiles (claude/project-thread-5w2t3x 6ddabf6b; Aaron on The Darkness Crystal), and such cards count as reanimation (claude/project-thread-e3ce9c d1de37cb, EXILE_BACK).
- Tests: check.sh all live: apex benches as on 1.0.36, accept 39/0 both ways, planup 13/0, carduse all pass, genhealth 0 of 8 unhealthy, semantics 61/2 (known), cisweep 0, edge 0. Screens 210/212: UI-UPX-01 and UI-TAP-01 failed in the full run and passed when rerun. New UI-MANAWARN-01 (a just-built, unsaved deck included). devices_ui 1476/1476, offline 5/5, quick 13/13. Not run: the game suites, saves_ui, twodev_ui (no game or save code changed).

## Version 1.0.36 live (28 Dec, build 1.0.0-rebuild.165, Deck Builder 267)
- Aaron, 28 Dec: "Health should indicate how close we are to a target not be a one way judge. If we have too many it should also call it out. Ramp should be counted with lands for a decks land generation amount." deckHealth reads every job both ways (jobOver, jobRoom); in Commander lands and ramp are one row (manaRead); fixes trade the surplus for what is short (fixSwaps "…Down", surplusWants). Builds are unchanged by it: UP.hOver 0 (Aaron, 28 Dec 20:50Z: "I don't want new decks mana capped. Just clearly warned"), buildHealth keeps the old reading for them.
- Aaron, 28 Dec: "show the cards themselves in a carousel that works with arrows like upgrades. Offer 7 options on the main page and the 8th slot should be more ... a full page gallery"; "Each page should contain 4 cards". ui/upgrades.js fixOptions, fxCarousel, openHealthGuide (full page), guideGains.
- Aaron, 28 Dec: "In deck health we should show cards that apply to that category on its page." ui/health.js hpHave: counted as the check counts, so the numbers agree.
- Main plan count (claude/project-thread-e3ce9c): Health warns when the plan's own cards are short; Aaron picked "Only warn in Health", so builds don't fill it (UP.planFill 0). Cards that copy abilities count in a Clones / copies deck (ca1fbc92).
- Card use (claude/project-thread-5w2t3x): cards the practice games never use, or that shut off the plan, with on-plan swaps and Keep it; Aaron picked "Yes, swap them out" for new decks (UP.hUse 1).
- Settings and the game setup screens use the whole screen on a sideways phone (claude/project-thread-1e28rz 0559fe7c).
- Tests: check.sh all live: every bench as on 1.0.33, accept 39/0 both ways, planup 13/0, carduse all pass, genhealth 0 of 8 unhealthy (mana over target set aside), semantics 61/2 (known), cisweep 0, edge 0. Screens 209/211: UI-B144-02 passes alone (known order problem), UI-B81-01 followed the old Ramp row and was corrected; the fix menu's Ignore now closes it. With UP.hOver 0 and UP.hUse 0, 12 decks of 6 commanders came out card for card as on 1.0.33. New UI-TWO-01, UI-FIXCAR-01, UI-HAVE-01, UI-USE-01. devices_ui 1474/1476: the two were carousel cards on a page not turned to, which the check now skips; that phone rerun, 68/68. offline 5/5, update 4/4, smoke 6/6. Not run here: the game suites (0559fe7c ran them on its own branch), saves_ui and twodev_ui.

## Version 1.0.35 live (28 Dec, build 1.0.0-rebuild.164, Deck Builder 266)
- Aaron, 28 Dec: "The profile page still blocks portrait mode". 1.0.9 had lifted the rotate screen on the home screen only. Now every menu screen and its dialogs lay out upright (one column, bottom keys always in view); the game and the Table Tracker keep the rotate screen, their boards are drawn wide. Both manifests say orientation any.
- Aaron, 28 Dec: "Most of the features in this page are also hidden in iPhone due to wasted screen space". Sideways phone: Back beside a smaller plate, no separator, thinner frames, full height. Achievements and Game History moved from Your profile to Profile tools, in two columns. The upload badge no longer covers the picture.
- Also: Settings and Help opened from the upright home screen had huge text in tiny panels; "No preferred deck" was cut off in Table Defaults.
- Tests: devices_ui on 8 phone and iPad profiles, all passing (new: 14 upright screens and dialogs per device, and a check that every profile tool shows without scrolling; first run: tools under 36 px on both iPhone SEs, fixed, and the Upgrades power strip missing on five profiles while four runs shared the machine; those profiles rerun clean). Browser suites pass (game, bot, mats, net, online, accounts, offline, update, pair, challenge, tracker, saves, twodev, align) except the known flows_ui header check. Quick 13/13, UI-BUNDLE. Not run: the 207 Deck Builder screen tests (only its manifest and version changed since 1.0.34). Emulated, not a real iPhone or iPad.

## Version 1.0.34 live (28 Dec, build 1.0.0-rebuild.163, Deck Builder 265)
- Aaron, 28 Dec: "Save synching is still not working right either". Their Deadpool deck read "Not saved yet" on the iPad for over 90 minutes.
- Cause 1: the open unsaved build was kept only in cc.deckDraft on its own device and never went online; the app did not say so. Now every saved copy lists all unsaved builds in profile.drafts (storedProfile), each device keeps its own open one (settleDrafts), and saving or discarding one counts on every device (profile.draftsGone). A build made on an older release goes up when the page opens.
- Cause 2: an edit made while a sync came in joined only the decks (mergeProfile), so the other device's Collection, buy lists and unsaved builds were dropped. It now joins the whole save the way the online save does (src/app/sync-merge.js).
- Aaron, 28 Dec, of an unsaved deck: "i cant export until i save". Its bar now has More… (Rename, Export list, Discard) in place of Discard.
- Also: opening a shared deck parks the open build instead of dropping it; the bar says Not in My Decks yet; a failed save is shown on phones (notes in the bar are hidden there).
- Tests: twodev_ui 86/86 with one device on 1.0.32 (new: open, discarded, saved and edited, offline, pre-update and old-release builds, export), saves_ui 49/49, accounts 70/70, offline 5/5, update 4/4, quick 13/13. Screens 205/207: UI-TAP-01 and UI-V4-SETS-01 failed in the full run and passed when rerun. devices_ui, Deck Builder part: 489/490, the one (theme buttons 36 px, iPad Pro 11 landscape) passed when rerun. The export menu was added after the full screen run and checked with 8 screen tests, quick and twodev. Not run: engine benches and game suites (no engine or game code changed). Real iPhone and iPad not tested.

## Version 1.0.33 live (28 Dec, build 1.0.0-rebuild.162, Deck Builder 264)
- Aaron, 28 Dec, with three screenshots of his Deadpool deck: "Heres a bunch of conflicting info for you lol". Lands read 35 / 35 Great beside "Missing lands is the bigger problem"; at 36 lands the mana check was smooth, at 35 rough.
- Cause: the Mana check failed when practice games ran out of lands by turn 5 in over 20% of them. One land moves that by about 2 points, the shuffles of 300 games by up to 5 (4 precons, 12 seeds), and it ignored the ramp the land target counts. Now Lands alone judges the number of lands and Mana, shown as Colors, reads colourStuck only (deckHealth, engine/mana.js); a near miss (up to 13.8%) is Good. manaStarved: under the land target only, so the card window and the fixes say the same. A generated deck's own mana step (healthfill.js manaGap) still reads both.
- Fixes give up cards outside the deck's plan first (engine/strength.js planCard, keepsPlan, offPlanFirst): every Health fix, a land put in for a spell, the pull lists. The generator is unchanged.
- One price a card: the card window mixed the day's price file with the printings' newer prices ($0.27 and $0.28). The newer one now counts everywhere (ui/storage.js newerPrices); a dearer printing says so; a change under 10 cents reads Steady.
- Screen text says color everywhere (it mixed colour and color).
- Card readings (claude/project-thread-e3ce9c c4f92e67): aimFeed covers cards that come back when they die, copies, recursion, self-mill, token fodder, leaves-the-battlefield payoffs, cards that hit every opponent, and plans tied to an EDHREC page read a card's own text too (Pain 101, Aberrant Return, Along the Crooked Way). foreignTribe no longer flags Spider-Verse, Along the Crooked Way and Warg Rider; APEX_REF_V 3. Spider-Verse serves the copy plans, not Chaos.
- Tests: check.sh all live: apex benches (test and holdout) as on 1.0.31, mid and budget not compared; accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8 unhealthy, semantics 61/2 (known leftover). Screens 206/207: UI-V4-SETS-01 failed in the full run and passed alone (same on earlier builds). New UI-AGREE-01. devices_ui 762/762, offline 5/5, update 4/4, quick 13/13. Not run: saves_ui, twodev_ui, the game suites (no game code changed).

## Version 1.0.32 live (28 Dec, build 1.0.0-rebuild.161, Deck Builder 263)
- Aaron, 28 Dec: "We need to have unlimited gameplan options. I need to add copies to my Deadpool deck but can't". The five-plan limit (AIM_PICK_MAX) is gone from the Game plan window, Build a Deck, the Build panel and the emerging-plan prompt; an Apex search keeps every picked plan (it cut them to three). Searching copy or copies finds Clones / copies and Copy your spells. Picks in Build a Deck show their place (1, 2, 3 …).
- The order still sets the weight: aimAt (engine/library.js) reads the old weight tables, and past their end each further plan counts 15% less, never under half the last weight. stratFloor: up to five plans hold their share as before; more split it, at least three cards each where the colours have them, and a card leaves only when each plan it serves has more than its share.
- Tried at $250: Deadpool with 6, 8 and 12 plans, Atraxa with 8, Muldrotha with 7. Each deck has 99 cards, 0 off-colour or illegal, no health warnings, all 3 core staples; ramp, draw, removal and wipes at or over target. Deadpool's power: 66 with 5 plans, 65, 65 and 67 with 6, 8 and 12. The late plans get few cards (chaos 2 with 8 or 12 plans).
- Tests: check.sh all live: all benches as on 1.0.31, accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8 unhealthy, semantics 61/2 (known leftover). Screens 204/206, devices_ui 762/762, offline 5/5, update 4/4.
  The first screen run is void: check.sh found the 1.0.31 test server still on port 8765 and tested that build. check.sh now checks the build it is served.
- OPEN: UI-V4-SETS-01 passes its own steps alone (its old five-cap check is updated) but in the full order the drop-down's fifth plan did not go in; it failed in the 1.0.31 run too; cause not found. UI-B144-02 fails after UI-B143-01 + UI-SAVE-01 in one browser: the deck is the same, but it is built again (8 s) instead of opened from the one built ahead; passes alone and after either one.

## Version 1.0.31 live (28 Dec, build 1.0.0-rebuild.160, Deck Builder 262)
- Aaron, 28 Dec, on Trading Post in his Deadpool deck: "This card is clearly a misread. It's perfect for reanimater". The card window only credited the plan's own cards, so an outlet that discards the creature you want back, or sacrifices one again and again, counted for nothing. feeds() / aimFeed (engine/strats.js) read both jobs in any card's text (about 430 sacrifice and 900 discard outlets); evalFit counts them for reanimator, graveyard, sacrifice, aristocrats, fling and self-discard plans, picked or from a theme page, and says why. "Does" names the outlets. Trading Post: Playable, not a natural fit -> Great fit.
- A card that serves two or more plans the player picked no longer loses points because few players of that commander run it.
- Scores and generated decks are read as before (matchAim is unchanged). One list follows the card window's rating: an Apex Game Changer row stays only when the card is a Good fit, so Gamble or Lion's Eye Diamond can now stay in a deck they feed.
- The full screen run silently left out 23 tests that were never added to ui-test.groups.json. 22 are in now; ui-par.mjs fails when a test is in no group. UI-POWER-01 stays out: it checks a power scale 1.0.27 replaced.
- Tests: check.sh all live: all benches as on 1.0.30, accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8 unhealthy, semantics 61/2 (known leftover). Screens: 183 passed, 23 failed; 22 of those came after the old UI-SAVE-01, which left the page broken for the rest of its group (corrected in 1.0.30). With the corrected test all of them pass; UI-V4-SETS-01 also passes on the rerun. UI-B144-02 failed once in that rerun, while other jobs were running, and passes alone. strats known cards 26/26 outlets, devices_ui 762/762, offline 5/5, update 4/4.

## Version 1.0.30 live (28 Dec, build 1.0.0-rebuild.159, Deck Builder 261)
- Aaron, 28 Dec: "Fix them asap" (the two open Generate bugs).
- Two near-equal cards differ by what was opened before (UI-B143-01): the reference build kept per commander and plan (engine/score.js apexRef, saved in the browser by apexFor) read what its key left out: the cards a deck had ruled out (also the ones a build sets aside for a moment), its aiming filters, theme lock and planning price level. UI-PLAN-03 left a build without Lotus Petal, Fellwar Stone and Thought Vessel behind, and later decks were polished against it. The reference build no longer reads them (the owner's rule: the Apex build is the Apex build whatever the player chooses); APEX_REF_V leaves the wrong saved copies behind. So a deck with ruled-out cards, filters or a theme lock can read a slightly different power than before.
- Same fault, found on the way: for an owned-only deck the background core did not know the collection and made an almost empty reference build. wkState sends the owned cards, and they are in the key (apex.js ownSig).
- "put on IDBObjectStore could not be cloned": the 'cards' store kept the engine's readings on each card; a commander's reading (_s2) holds functions. A card download that finished while Generate was open threw inside idb()'s callback: the data was not saved and the update never ended until the app was reopened. No deck data was touched (it has its own store). Cards are now stored and loaded without any reading (cleanRows; old readings could also outlive an app update), and idb() rejects instead of hanging.
- Tests: new UI-REF-01 and UI-SAVE-01 both fail on 1.0.29; the 20-test order that failed passes. check.sh all live: accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8, genstrong typicality 0.427, core 0.76, semantics 61/2 (known leftover); UI 165/183, the 18 (17 tests and the page-error check) all after UI-SAVE-01, which left a made-up reading on a card; test corrected, those and the page-error check rerun in that order: all pass. devices_ui 762/762, offline 5/5, update 4/4, saves 49/49, twodev 36/36, quick 13/13. The game suites were not run: only version stamps changed there.

## Version 1.0.29 live (28 Dec, build 1.0.0-rebuild.158, Deck Builder 260)
- Game plan of any deck (e3ce9c; Aaron, 28 Dec: "We need to have gameplan selections as part of deck building ... I can't select all the categories", "We need to cover all like ideas not just categories for Deadpool"). Causes: a deck you have took its commander's three most popular EDHREC themes, the add list hid itself at five picks and on locked decks, and the readers missed new wordings (1 reanimator card found of about 10 in the pasted deck, now 9). Now: Change game plan is always there (ui/gameplan.js) with search, counts of the deck's own cards per plan and an order; about 70 more plans in 13 groups (engine/strats.js PICKS, strat-cards.js from EDHREC theme pages). Map: INDEX.md "Game plan of a deck you have".
- Decks nobody picked plans for build the same: 6 benchmark decks identical to 1.0.28. Seven commanders with several new picks at $250: 99 cards each, 0 off-colour or illegal, no health warnings. Edgar Markov did not finish within the 110 s test limit, so he is unchecked.
- Tests: check.sh all live: accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8 unhealthy, genstrong typicality 0.427, core 0.76, semantics 61/2 (known leftover), UI 180/181; strats known cards 40/40; devices_ui 762/762, offline 5/5, update 4/4, quick 13/13. The game suites were not run: only version stamps changed there.
- OPEN, older than this build: UI-B143-01 fails when 19 other tests run before it in one browser (new test order), and passes alone. Don & Leo built in the background and on the page then differ by two near-equal cards (Idol of Oblivion and Talisman of Progress against Guidelight Pathmaker and Herald's Horn). 1.0.28 gives the same two pairs in the same order, so something on the page depends on what was opened before. Cause not found; none of UI-READS-01..GEN-THEME-01, ALT-01..B81-03 or B85-01..B93-01 sets it off by itself as a group.

## Version 1.0.28 live (28 Dec, build 1.0.0-rebuild.157, Deck Builder 259)
- Generated decks start healthy (usm9w5; owner 28 Dec: "Don't just patch this and limp along. Fix it"): the budget spend and the strength finish ran after the health finish and undid it. Every swap now keeps the health checks passing (healthHolds) and genHealthG / jobsFill (engine/healthfill.js, UP.hFill) fills what is short within the budget. 432 decks (48 commanders, no budget / $100 / $250, 3 theme levels): 214 with a warning -> 0, power +0.3 to +0.8 on average (12 of 144 all-on-theme decks lose 3 to 9); 250 more over $25-$500, presets, brackets, owned cards, set limits, no play data: 0, but only-owned builds from a small collection can still miss lands in their colours.
- Tests: check.sh all live: accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, genhealth 0 of 8 unhealthy (new, v4/genhealth.js), genstrong typicality 0.427, core 0.76, UI 180/181 (UI-BUNDLE: the new file was missing from index.html DEV_FILES; fixed and rerun). Quick 13/13, devices_ui 762/762, offline 5/5, update 4/4. In the app itself: Peter Parker, Creatures on theme, $94 budget: $92.77, every check Great.

## Version 1.0.27 live (28 Dec, build 1.0.0-rebuild.156, Deck Builder 258)
- Aaron, 28 Dec: "Once a deck is built it needs a health tab. Move all deck health items to this tab and guide the player through fixing the deck like a help section." New deck tab Health (deck/ui/health.js): the checks, then one problem at a time with what is wrong, why it matters and its fixes, cheapest first and within the deck's budget. Fixes that would break another check are left out. The health line, health fixes, empty slots and "Check my deck" moved there from Build stats and Upgrades.
- Aaron, 28 Dec: "Not everything below perfect should be poor health. There should be different health statuses like bad, okay, good, great." Each check and the deck get one of the four (hpLevel in ui/health.js); a deck is as healthy as its weakest check. Only Okay and Bad are problems with a step in the guide; a little under a target is Good and left to Upgrades. Power already loses points for each of these, so there is no second penalty.
- Power reads as a percentage between the weakest and the strongest version of the deck; upgrades are worked out from the cards in the deck now, each one on plan (7j37kf 3387eca3, UI-NOW-01).
- Aaron, 28 Dec, asked that the cards of deleted decks stay in the library, become free and are reused before new copies are added (pamvs6 93f7e7a8, UI-CS-FREE-01).
- Tests: full run on the combined build: check.sh all live accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, benches and genstrong as on 1.0.26, UI 179/181; devices_ui 762/762; offline 5/5, update 4/4, online, saves 49/49 and twodev 36/36.
  The 2: UI-B197-02 opened a check that now reads Good (test updated); UI-B103-01 was a real fault, a deck over its land target was no longer offered swaps for its extra lands (fixed in strengthPaths0 fill() and planSwapOk, 2f0da2df). After that fix the engine checks and the 106 UI tests that use upgrades were run again: all pass. Known leftovers: flows_ui 33/34, semantics 61/2.

## Version 1.0.26 live (27 Dec, build 1.0.0-rebuild.155, Deck Builder 257)
- Owner: "Still reading 0's". Power's lowest point was a cheap deck with a tuned Budget manabase, so real decks short on lands and
  wipes read at or under it and stopped at 0. It is now basic lands + the weakest on-plan cards (strFloorCards), shown as power 5
  (POW_LOW), and the number keeps falling with the score below that (powerAt). The same deck no longer reads two ways depending on
  what was measured first (strengthRef key), and a second look at the same cards is no longer shown as a loss ("76 -6").
- Owner: "The app also no longer shows budget and mid options for upgrades." Since the 12 Dec upgrade settings each row showed only its
  best pick. Every row now has a strip with its Budget, Mid and Apex card (name, price, power gain); a tap shows that level in full on
  every page. Rows whose cheaper levels had no pick of their own get the best cheaper card that still helps (UP.lvMin, UP.lvK, `lv`).
  Apply all is Budget, Mid and Apex again. Tests: UI-TIER-01, UI-B132-01 rewritten, PU-12, PU-13 new.
- Owner: "the app is lagging" (claude/project-thread-cfbc1x): the builds a deck is measured against, the upgrade picks and the swap
  checks are made on the background cores (strRefAt, strRefPack, refsWait, picksSoon, scoreCheckSoon), so the page keeps answering
  taps; evalFor(d, true) is null while they are made. Test UI-LAG-01 (same score, power and list either way).
- **Tests**: Deck Builder full run (check.sh all live): accept 39/0 both ways, planup 13/0, scheck bad 0, cisweep 0, edge 0, UI 173/179;
  the 6 fixed and rerun with their group (60/62, then the last 2: UI-SLOTS-01 and UI-V4-GOAL-01 were tests disturbing each other).
  A swap no longer changes another row's Apex card for a cheaper level's option (barRecheck). devices_ui 704/704, offline 5/5,
  update 4/4, mats 32/32, online 45/45. Known leftovers: flows_ui 33/34, semantics 61/2.

## Version 1.0.25 live (27 Dec, build 1.0.0-rebuild.154, Deck Builder 256)

On 1.0.24: Generate from a commander results no longer cut off, sets/universes in one drop-down (claude/project-thread-eswod6 2b8c6e0);
Build a Deck loads its own commander's EDHREC data when another deck's was in memory (0g3ect 46c60e9, idea ordertests; UI-V4-SUM-01,
UI-V4-BASIC-01, UI-CW-02, UI-B135-01 no longer known failures). UI only. plan-facts.js kept at the live table.
Tests: full suites all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 178/178; offline 5/5; saves 49/49;
twodev 36/36; devices_ui 704/704; gate 7/0; health 24/24, 0 without Sol Ring; quick 13/13.

## Version 1.0.24 live (27 Dec, build 1.0.0-rebuild.153, Deck Builder 255)

Combo steps refresh automatically (claude/project-thread-kdbr77 b8d6038, idea approved by Aaron on the status page): read from
Deck-Companion's card-data branch, kept a week, bundled deck/data/combo-steps as backup (404 until Deck-Companion PR 63 merges).
Tests: full suites all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 177/177; offline_ui 5/5; saves 49/49;
twodev 36/36; devices_ui 704/704; gate 7/0; health 24/24, 0 without Sol Ring; quick 13/13.

## Combo steps refresh every week (27 Dec, claude/project-thread-kdbr77, on 1.0.23; not released yet)

Owner approved the idea "Refresh combo steps automatically" (26 Dec). Deck-Companion's weekly card-data job makes combo-steps/<0-63>.json
from the same Commander Spellbook download as combos.json.gz (its PR 63). `deck/ui/combos.js` cbLoad reads those: kept in the browser a
week or until a newer combo list, else an older kept copy, else `deck/data/combo-steps/`, now the backup. tools/build-combos.mjs and
build-combo-steps.mjs are the same files in both repositories. No score or pick changed. Tests UI-COMBO-03, UI-COMBO-04 (new).
## Deck Builder tests that failed for reasons of their own (27 Dec, claude/project-thread-0g3ect, on 1.0.23, not live yet)

Idea ordertests, approved by Aaron 26 Dec. App problem found by UI-V4-BASIC-01: Build a Deck opened while the play data on hand was another
deck's (a deck open behind it, or Back from a commander looked at) showed no EDHREC count, plan data or too-narrow warning until the next
tap; openGenerate (ui/deck.js) now reads its own commander's and redraws. Tests out of date since 1.0.19: UI-B135-01/01b held power-scale rows to
the old "players keep the precon card" rule; UI-CW-02 expected "This upgrade's swap" for a made-up pair that lowers power (it now also opens a
real upgrade row). UI-V4-SUM-01 passed on 1.0.23 but could lose the same race for the play data; it now waits for it. No picks or scores change. Tests: the two
orders that used to fail now pass (39/39 and 30/30), and 14 Build a Deck tests pass. Left to the release: full suite, devices_ui.

## Version 1.0.23 live (27 Dec, build 1.0.0-rebuild.152, Deck Builder 254)

On 1.0.22: version history tab (claude/project-thread-6e0tsn 63e116f, via c8jjtl), deck values at today's prices (udtvyo 7a8cbc2), Stay on theme
four-level slider in Generate and the Build panel (c8jjtl 9db931a), two devices keep up (5wgm6w cb75fc8), card picture first (gqr4zc 97d6f84).
Merge: storage.js openHistory dropped (history.js replaces it), stampDecks kept; history note no longer says unsaved decks have no versions.
plan-facts.js kept at the live table. Aaron 27 Dec 05:32Z: "Send all updates that are ready live until told otherwise" (replaces the slots).
Tests (27 Dec): full suites all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 177/177; saves_ui 49/49;
twodev_ui 36/36; devices_ui 704/704; gate 7/0 gameplay (freeze-check now allows the save-fix files); health 24/24, 0 without Sol Ring; quick 13/13.

## Card window: picture first (27 Dec, claude/project-thread-gqr4zc, on 1.0.22, not live yet)

Owner 27 Dec, with an iPhone screenshot: "Why doesn't this just show the card?" The picture sat below the deck buttons and the printings,
so on a phone it was off screen for every card in a deck. Now the picture is first and large (`.cardview` in ui/cards.js openCard): actions,
printings and details under it on an upright phone, beside it on wider screens. Cheaper options rows no longer cut the name or wrap "Swap in";
two explanation lines removed. UI only. Tests: 25 card-window UI tests pass (UI-TAP-01 failed in the grouped run, passes alone);
v4/versions-ui.mjs is out of date (looks for the Versions tab). Left to the release: full suite, devices_ui, What's new note.

## Version 1.0.22 live (27 Dec, build 1.0.0-rebuild.151, Deck Builder 253)

Generated deck page layout (claude/project-thread-tzquhi 5a05d89) on 1.0.21. Aaron 27 Dec 03:55-03:58Z: "This pages organization is a mess",
"Hurry and push the hotfix asap": shipped on short checks; full suites on the live version after.
Short checks: UI-V4-APEX-01, GOAL-01, BUNDLE, TAP-01, NAV-01, saves_ui 49/49, quick 13/13 (+ tzquhi devices on 3 profiles). Full suites after
release on live 1.0.22: all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 176/176; devices_ui 704/704.

## Hotfix: generated deck page (27 Dec, claude/project-thread-tzquhi, on 1.0.21, not live yet)

Owner 27 Dec, with an iPad screenshot: "This pages organization is a mess", "utilize the screen fully", "push the hotfix asap". The Apex
search report sat in the button bar above the deck, squeezed into a narrow column with "(kept)" printed over the name (worse on a phone).
Now a folded "Strategies compared" line on the Decklist (ui/apex.js apexHtml), next to Player/folder and "Does it match your plan?"; the
over-budget note is out of the bar too; search and the drop-downs share a row and the cards run in 2-3 columns on wide screens. UI only.

## Version 1.0.21 live (27 Dec, build 1.0.0-rebuild.150, Deck Builder 252)

Deck saves never lost (claude/project-thread-5wgm6w 1afe015) on 1.0.20. Aaron 26 Dec 23:50Z: "I am not waiting 75 minutes. Fix the save
problem and get it live": shipped on short checks (saves, sync, accounts, offline, update, quick); full suites run on the live version after.
Short checks on 1.0.21: saves_ui 49/49, accounts_ui 70/70, online_ui 45/45, offline_ui 5/5, update_ui 4/4, quick 13/13. Way back: main 4799f19
(1.0.20) reads decks saved by 1.0.21 (save thread checked); 1.0.20 keeps only 12 unsaved decks, 1.0.21 keeps 40.
Full suites after release (27 Dec 01:40Z, on live 1.0.21): all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2);
UI 176/176; saves_ui 49/49; devices_ui 704/704; health 24/24, 0 without Sol Ring.
## Next release — deck values follow today's prices (branch claude/project-thread-udtvyo, 26 Dec 2026, on 1.0.20)

Aaron 26 Dec: "deck values are wrong". A card with a chosen printing (every precon and pasted list with set codes) kept the price of the
day the printing was set, for good; the commander counted at its cheapest printing; Confirm & Save valued the deck at cheapest printings,
so it disagreed with the deck header. Now ui/storage.js pinPrices reads those printings' prices once a day (Scryfall, 75 a request, kept in
the browser's card database, never written into the deck) and engine/library.js entryPrice / deckPrice value every screen. Budgets still use
the cheapest printing (unchanged). Test UI-VALUE-01. IM-13 (v4/improve.js) also fails on 1.0.20.
## Deck Builder: Stay on theme slider back in Build a Deck (27 Dec, branch claude/project-thread-c8jjtl, not live yet)

Owner 26 Dec: "I also still want some sliders in the generator. Not all toggles. Like for keeping cards on theme." The two
theme switches became one four-stop slider (Best build, Creatures on theme, Mostly on theme, All on theme) in Basic and Advanced,
and the same slider replaces the two switches on a deck's Build panel. Best build is level 1, what the old switch's off stored, so
builds at the bottom stop are unchanged; Lean on theme has no stop of its own: it moves no card in an Apex build. Measured on 5 test commanders (cards changed / strong cards lost
per deck): Lean 0/0, Creatures 4.8/1.0, Mostly 9.8/2.0, All 26.8/11.0. The other switches stay switches: their in-between
steps build the same deck. No card count change. Tests: 14 targeted UI tests pass.
## Queued for the next version: Version history tab (26 Dec, claude/project-thread-6e0tsn)

Owner, 26 Dec: "I don't see version history. That should be its own tab next to deck list, card search, build stats etc". It was only
under a deck's More… menu. Now a deck tab (deck/ui/history.js); More… > Version history opens the same tab. How versions are kept is unchanged.

## Version 1.0.20 live (26 Dec, build 1.0.0-rebuild.149, Deck Builder 251)

Taps on build options stay put (claude/project-thread-0g3ect bd92ddb) on 1.0.19, shipped when tested (Aaron 26 Dec 16:08Z: "If everything is tested. Push it live"): changing a build option no longer
reloads the window or moves the screen. Deck Builder screens only.
Also card search (claude/project-thread-y6oqrk 4459fd1): shows the decks a card is in; saving or closing a finished deck asks to add its cards
to the Collection; "I don't own this card" toggle. Full suites rerun 26 Dec 16:10Z on the combined build (taps, card search with per-deck counting afcb0d7, strategies p776rh,
mana-symbol fix 8fec9b7): all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); UI 175/176 (UI-V4-GOAL-01 passes alone);
mats_ui 31/32 once, 32/32 alone; devices_ui 704/704; gate 7/0; health 24/24, 0 without Sol Ring; quick 13/13.
Tests (26 Dec): full suites all pass apart from long-standing leftovers (flows_ui 33/34, semantics 61/2); Deck Builder UI 173/174
(UI-V4-GOAL-01 passes alone); devices_ui 704/704; gate 7/0 gameplay; health 24/24, 0 without Sol Ring; quick 13/13.

## Next release — Card search shows your decks; decks can join the Collection (branch claude/project-thread-y6oqrk, 26 Dec 2026, on 1.0.20)

Owner, 26 Dec: "If I search for a card that I own it should show what decks it's featured in"; "Unsaved or unfinished decks shouldn't add
their cards, and when saving or closing a deck it should ask the player if they want to add to or update the library or not"; "The 'I don't own
this card' should become a toggle". Under each Card search result: copies owned and the decks it is in; the card window links to those decks.
Saving or closing a finished deck asks before its cards join the Collection; each card is asked about once per deck, a no is remembered, Buy List
cards are left out. "I don't have this card" is now the toggle I don't own this card, with Find a replacement when it is on. Also fixed: owned
marks were stale after Undo or a restored backup. No engine change. Tests: UI-CS-OWN-01, v4/collection.js 18/18, related screens.
UI-TAP-01 fails now and then on a busy machine (a 14 px shift on the phone), the same on 1.0.20.
Then (owner, 26 Dec 14:51Z: "count a copy in a deck as an individual copy ... Saving a deck that already exists should not add itself as
multiple copies"): d.libIn records the copies of each deck the Collection counts. A card in two decks is two copies; the same deck, its
duplicates and saved versions, and the same list saved again add nothing twice; copies added by hand are used first. The Collection's Add
deck button follows the same rule. v4/collection.js 23/23, UI-CS-OWN-01.
Not run here: the full suite and devices_ui (release). v4/review-ui.mjs fails the same way on 1.0.20 (it looks for the old Review tab).

## In 1.0.20 — every strategy, by category (branch claude/project-thread-p776rh, 26 Dec 2026)

Owner, 26 Dec: "the strategy section is missing some key features. Enter the battlefield is not there ... life drain seperate from life
gain ... no option for +1/+1"; "chaos doesn't help a player choose. It needs categories, like hand disruption or the like". Cause: the
window listed only the commander's ten most built EDHREC themes and what its text suggests. Now All strategies lists 90 in 12 categories,
each with what it does (engine/strats.js), also in Or start from a theme, a deck's Add a mechanic and the mechanics list; Chaos and other
jargon read in plain words. Decks that pick none of the new ones build the same cards (4 commanders, same list before and after).
A picked strategy the commander's players do not build used to bring about one card; it now holds 16 (8 for each further pick, a quarter
of the pool when few cards of those colors fit): stratFloor, UP.stratMin.
When Stay on theme, Only these sets, Only cards I own or a bracket shuts a picked strategy out, the window says so under the
chips and offers to loosen that rule (stratShutHtml); the rule itself is never broken.
Tests on the merge with 1.0.20 (r8oow6): screen suite 173 of 176; UI-V4-GOAL-01 passes alone; UI-V4-STRAT-01 found the shut-out
pick, fixed, passes after UI-TAP-01 too; UI-TAP-01 fails on lean-more by 14 px, the same on the old code. semantics 61/63, the same
two on 1.0.20. accept, edge, planup, v4/strats.js pass. After the fix only STRAT, TAP, GOAL and SUM were rerun. Still to run at release:
devices_ui and the generator benches.
What's new: "Every strategy is now in Build a Deck, sorted by what it does. Enter the battlefield, Lifegain and Life drain each
have their own choice, and the deck is built around the one you pick."

## Next release — taps stay put (branch claude/project-thread-0g3ect, 26 Dec 2026)

Owner, 26 Dec: "Any time I click a deck building item to modify the build it reloads the page. We need to fix that so it doesn't reload
and move the screen". Cause: every tap wrote the whole window again, so its scrolling part started at the top (on a phone 19 of 23
Advanced controls and 9 of 10 Basic ones jumped) and the pictures were made again. Now ui/redraw.js changes only what differs and keeps
the tapped control where it was. New test UI-TAP-01. Deck Builder screen suite: 178 passed, 3 failed
(UI-V4-SUM-01, UI-CW-02, UI-B135-01); the same 3 fail the same way on live 1.0.19 (9aa2780). Still to run at release: devices_ui. No engine change: decks, scores and picks are the same.
Left over and fixed the same day: a mana symbol whose picture can't load was put back, failed again and shrank on every redraw, so the page
moved by a line (14 px, UI-TAP-01 on lean-more). The stand-in symbol now takes the picture's room and is retried after a minute (ui/base.js SYM_BAD, .pip.msf).

## Build 148 = Version 1.0.19 — 25 Dec 2026 (Deck Builder 1.0.19, build 250)

Owner, 24 Dec: "it tell me my deck score is 0, but i used the app to upgrade the precon this started as"; "Ronins arsenal is insanely
powerful in a 5 color +1/+1 focused deck and it says it's worse than the others"; "The card I'm suggesting as upgrades should fit the decks
plan"; "It's okay to say a deck is optimized and at some point there has to be a best version of a deck"; "Cards shouldn't ever be suggested
as upgrades if they make a deck worse". Causes: power 0 was the generated Budget build, so nearly every real deck sat below it (about 180
real decks of 13 commanders mostly read 0, even a new Turtle Apex deck); and since 12 Dec the deck page's settings gave this commander's play rate no weight
(UPSET_DEF pop 0, no control on screen), so generic strong cards beat plan cards.
- Power scale: 0 = the weakest cheap deck of the plan (strFloorCards), 100 = Apex. Real decks now read mostly 45-85.
- Picks: UP.upPop 4 (score reading UP.refPop 0.35), precon bias removed from fit (strPre), cards that trigger on what the commander does
  (paysCmd) and that count your colors (colourFit) fit; planSwapOk: a plan card leaves only for a plan card; strKept: cards the app added,
  played commander payoffs and top staples are never cuts; a swap needs 0.5 power (upMin); reasons say plan and play rate, not a strength number.
- Nothing left to offer: "This deck is optimized for its plan". The card pop-up no longer says "Best swap" on a card that lowers power.
- New Apex decks are finished by the values their power is read with (UP.finRef): 97-100 power on 3 commanders, Mid 87-95. A few low-play
  staples changed in new decks; Sol Ring, Arcane Signet and the strongest staples stay.
- Agreement@5 with what players kept and added, as the deck page shows the list (tune / test / tune2): -.153 / -.059 / .055 -> .002 / .155 / .185.
- Generation summary (xy15k1; owner, 25 Dec: "this goes into tonight's update if it's done"): a box above Generate this deck shows the plan, how it
  wins, mechanic fit, key cards to swap, price, power, speed and tradeoffs; finished decks get "Does it match your plan?"; the deck builds
  while you choose (engine/goal.js, ui/plansum.js; UI-V4-GOAL-01, SUM-01).
- A total budget holds through the strength finish (xy15k1: a $100 Krenko deck came out at $1,660 while the message said $97.89; UI-BUDFIN-01).
- The deck built ahead while Generate is open waits for the commander's card strength, so pressing Build no longer starts over (UI-B144-02).
- An alternative the player chose keeps its row however it ranks (UI-ALT-01, planup PU-11).
- Card types, creature types and keywords asked for on the Build panel, and signature cards, count as part of the plan (askedFor; UI-V4-LEAN-01).
- Tests on the final build with the summary (3db9e961): Deck Builder UI 173/0, accept 39/0 both ways, planup 11/0, scheck bad 0, cisweep 0, edge 0,
  engine gate 62/0, quick 13/0, devices_ui 704/704, offline 5/5, update 4/4, online 45/45, mats 32/32, flows_ui 33/34 (known header check).
- Tests (full run on c3735c84, then the changed parts again): Deck Builder accept 39/0 both ways, planup 11/0, scheck bad 0, cisweep 0, edge
  throws 0, semantics 61/2 (as before); every Deck Builder screen id passes after reruns (one group was stopped when a failed UI-B144-02 hung it;
  UI-B140-02, B142-02, B195-01, BLEND-01 updated to the new list); all node suites, soak 40 x3 0 problems; align_check 0 misaligned, game_ui 42/42,
  flows_ui 33/34 (known: Deck Builder header), bot 16/16, mats 32/32, net 30/30, online 45/45, accounts 70/70, offline 5/5, update 4/4, pair 5/5,
  challenge 13/13, tracker 41/41 and 44/44; devices_ui 704/704; v4reg engine gate 62/0.

## Upgrade pages, loading jokes, stuck updates (24 Dec, claude/project-thread-nthyga, on 1.0.18; live in 1.0.19)

Owner, 24 Dec: "what happened to upgrades being recommended in scrollable left to right pages? Why did we go back to list format? The idea
is to make this a simpler ui and reduce vertical scrolling"; "While upgrades are loading ... make it say something funny". The 12 Dec
upgrade settings (07db8a61) had switched the old sheets off. Now one swap per page (View: List keeps every row); budget, sort and filters,
upgrades made and excluded cards are folded, the game plan sits under the upgrades. No pick or score changed. Updates: a release that took
over a minute to install was given up on by the open page, and a cut-short install began again from nothing; now it resumes and ends in a
"New version ready" button. Tests: 92 Deck Builder ids that touch the Upgrades tab (UI-B127-01 changed from "one list" to pages; UI-STATS-01
failed once, list view lost its "Upgrades left" line, fixed, passes), new UI-PAGES-01, tests/update_ui.py 4/4, offline_ui 5/5, gameplay gate
7/0, v4reg ui 61/1 (S23p-home expects the rotate screen 1.0.9 removed). Not run: the engine gate (no engine change) and devices_ui.

## Version 1.0.18 live (24 Dec, build 1.0.0-rebuild.147, Deck Builder 249)

Build stats diagrams redrawn (claude/project-thread-kdbr77 2268586) on 1.0.17, midnight ET release: repeating plays as a circle,
one-way effects as one arrow, why each combo works; fixes a combo tap lost on redraw. No score, pick or generator changes.

## Circles and arrows for the Build stats diagrams (23 Dec, claude/project-thread-kdbr77, on 1.0.17; not released yet)

Owner, 23 Dec: "The diagram is weak. Show the full circle diagram ... Any reanimate or recast should show a circle. Direct interactions
should be one straight arrow". `deck/ui/combos.js`: ringHtml draws the repeating steps round a ring, each with its cause and effect
(cbSplit reads them from the step); combos say why they work (cbWhy: the rules line of each card that does the job). chainRing makes
recast (web-slinging and ninjutsu too), blink, reanimation and self-returning sacrifice chains circles; the rest are cause, one arrow,
effect. No score or pick changed. Also fixed (in 1.0.17 too): a tap that opened a combo was lost when the page redrew at that moment
(step files arriving on a slow connection); it is now remembered on the click itself. The quoted
rules line is the one that does the job (OTHERS_RE, FILL_RE). Test UI-COMBO-03. UI-STATS-01 is timing-sensitive (its 20 s wait for the
background score can run out); it failed the same way on live 1.0.17.

## Version 1.0.17 live (23 Dec, build 1.0.0-rebuild.146, Deck Builder 248)

Combo and card interaction diagrams on the Deck Builder's Build stats tab (claude/project-thread-kdbr77 be5e3fd2) on 1.0.16, midnight
ET release. No score, pick or generator changes. deck/data/combo-steps (64 files) stays out of precache.json.

## Combo and interaction diagrams on Build stats (22 Dec, claude/project-thread-kdbr77, on 1.0.16; not released yet)

Owner, 22 Dec: put combos in and explain "how it works on the stats page", "in a diagram style visual". New `deck/ui/combos.js`: Your
combos (cards, what must be true first, numbered steps with the repeating part as a loop, the result; winning combos one card away)
and How your cards work together (the planOf chains drawn as enablers -> event -> payoffs; replaces the text Game plan read-out in
ui/deck.js). Steps: `deck/data/combo-steps/` (64 files, one fetched per combo shown; kept out of precache.json by tools/stamp.mjs),
made by `deck/tools/build-combo-steps.mjs` from Commander Spellbook; rerun it now and then so newer combos have steps (without them
the diagram shows the cards and result only). No score or pick changed. Test UI-COMBO-03.

## Version 1.0.16 live (22 Dec, build 1.0.0-rebuild.145, Deck Builder 247)

Deck Builder "fewer sliders, combos always in" (claude/project-thread-c8jjtl 8f4362b) and card batches 55-69, the last card work (claude/project-thread-049nky 6df4d9d, **28,202 automatic**) on 1.0.15, midnight ET release.
Tests (cloud, on 9e1ee85; 6df4d9d changes docs only): node suites all pass (b266-b310 new), soak 3x40 0 problems, browser suites all
pass except flows_ui 33/34 (as since 1.0.2), devices_ui 704/704, Deck Builder UI 167/168 (UI-B103-01 passes alone); rerun with c8jjtl merged: UI 166/168 (UI-B103-01, UI-ASYNC-01 pass alone), mats_ui 31/32 (32/32 alone), devices_ui 704/704, semantics 61/2 as
before, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.

## Deck Builder: fewer sliders, combos always in (22 Dec, branch claude/project-thread-c8jjtl, not live yet)

Owner 22 Dec: drop sliders that repeat others or set what every player wants; players can't turn combos off. Generate window:
the combo switch is gone (Focused and Max always look for a winning combo within budget, sets and bracket; Casual = Bracket 2,
no infinite combos), "Use my cards first" is always on, the Advanced budget slider and Unlimited switch became the Basic budget
chips plus an amount box. Upgrades: the "Most to pay for one card" slider is gone (an older cap shows as a chip to clear).
Build panel "Low curve" is now "Faster deck". No card count change. Tests: 17 targeted UI tests pass (BASIC-01, ARCH-01..06,
SHAPE-01, GEN-INIT-01, COMBO-02, LEFT-01, UPSET-01, LEAN-01, THEME-02, SET-01).

## Version 1.0.15 live (22 Dec, build 1.0.0-rebuild.144, Deck Builder 246)

Card batches 48-54 (claude/project-thread-049nky 1baf75e, **27,881 automatic**) on 1.0.14, midnight ET release. Tests (cloud): node
suites all pass (b245-b265 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (as since 1.0.2), devices_ui
704/704, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.

## Version 1.0.14 live (21 Dec, build 1.0.0-rebuild.143, Deck Builder 245)

Deck Builder Basic / Advanced mode (claude/project-thread-c8jjtl 40a5f24) and card batches 42-47 (claude/project-thread-049nky 5623bbd, **27,585 automatic**) on 1.0.13, midnight ET release. Tests (cloud): node
suites all pass (b227-b244 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (as since 1.0.2), devices_ui 704/704,
gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring. tests/devices_ui.py now keeps at most 6 route.fetch calls in flight: with
~250 module files per page, the burst overflowed http.server's listen backlog and a page load (iPad pass) stalled past the goto timeout.
Full run with batch 45 (Deck Builder part included): UI 167/1 (UI-B103-01, passes alone), semantics 61/2 as before; mechanics was
100/102 once while that run shared the machine, then 102/102 in 6 reruns alone.

## Version 1.0.13 live (20 Dec, build 1.0.0-rebuild.142, Deck Builder 244)

Card batches 25-41 (claude/project-thread-049nky 758c249, **27,314 automatic**) on 1.0.12, shipped as soon as tested (Aaron 19 Dec). Tests (cloud): node suites all
pass (b176-b226 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (as since 1.0.2), devices_ui 704/704, gameplay
gate 7/0; generated decks 24/24 healthy with Sol Ring.

## Version 1.0.12 live (18 Dec, build 1.0.0-rebuild.141, Deck Builder 243)

Card batches 19-24 (claude/project-thread-049nky 0c98987, **26,421 automatic**, picked by popularity) on 1.0.11, midnight ET
release. Tests (cloud): node suites all pass (b158-b175 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34
(as since 1.0.2), devices_ui 704/704, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.

## Card rules long tail, Phase 14 batches 55-69 (21 Dec, branch claude/project-thread-049nky, not live; card work then stopped)

Third pass over the by-hand list by popularity, three agents a batch (src/engine/effects-b165A-C.js … effects-b179A-C.js, tests
b266-b310; two of batch 55-56's agent commits say "Phase 15" by mistake). Aaron (21 Dec 16:39Z): "stop on card reworks": batch 69 is the
last. Count: batch 55 alone 27,881 → 27,883 (audit r47, all 22 gained read, 21 moved to by hand on purpose); whole catalog after batches
55-69 (audit r49): **27,881 → 28,202 automatic** (402 newly automatic, every one's compiled effects read; about 80 moved to by hand on purpose: "Activate only" and self-flash lines the game cannot check, mixed subtype targets). New: the Teamwork family, redirect shields, "Activate only if …" restrictions
(src/engine/activation-b64r.js), "Lands don't untap" / skip-untap statics, and more.
Older readings fixed (live in 1.0.15): "Activate only if …" sentences the game could not read were not enforced (Idol of Oblivion,
Tectonic Edge, the Verges, Kelpie Guide, about 150 cards; 37 unreadable ones now by hand); "target non-Angel creature" offered nothing
(Restoration Angel, Junji, about 70 cards); "Sacrifice this Aura/Equipment", "Sacrifice a basic land" and "Remove X counters" costs were
free; "Discard a card at random" costs let the player choose; granted landwalk was ignored; "as though it had flash" lines gave the card
flash (Radagast, Elsha); activated or triggered "gains flying until end of turn" lines made the keyword permanent (Stream Hopper);
"target blocking creature" offered any creature; "protection from X and from Y" lost the second colour; "target Goblin or Orc" and
"and/or" dig picks (Kaalia) offered nothing or the wrong cards; a token "with menace and gain 2 life" read the life gain as a keyword and
dropped it. Tests: b118 227/227; full node suites pass.

## Card rules long tail, Phase 14 batches 48-54 (21 Dec, branch claude/project-thread-049nky, not live)

Popularity batches 30-36 (second pass, finished: every by-hand card has now been tried twice), three agents a batch
(src/engine/effects-b158A-C.js … effects-b164A-C.js, tests b245-b265). Whole catalog: **27,585 → 27,881 automatic** (305 newly
automatic, every one's compiled effects read; 9 sent back). New: Thirst for Knowledge and the "discard unless" family, Venerated
Loxodon / convoke records, Tempted by the Oriq, King Solomon's Frogs, Prized Amalgam, Ruhan of the Fomori, Rakdos the Defiler, Tempt
with Glory, Weird Harvest, Warcry Phoenix, Browbeat, Thought-Knot Seer and the "choose a card from it and exile it" family, Lost in Space
and "owner's choice of top or bottom", Argothian Wurm, Malicious Malfunction, Sundering Stroke, Worf, Urza's Guilt, Season of the Witch,
Vex, Hellfire, Swift Silence, Rally the Horde, Corrosion, Wei Assassins and more.
Older readings fixed (several were live): "target Forest/Mountain/Gate" abilities offered no land (Arbor Elf, Peak Eruption, Cryoclasm,
Active Volcano); "… and all other permanents with the same name" hit only the target (Maelstrom Pulse, Sever the Bloodline, Deputy of
Detention, Banishment, Echoing Return, Wake of Destruction); "target … you own" and "from an opponent's graveyard" offered other
players' cards; "with toughness N or less" targets were unlimited; "exile up to one target card from a graveyard" could not be declined;
a failed "If …" before "put it on top of its owner's library" was ignored. Sent back (the target swallowed "and all/each …", or a colour
word was checked against a land): Legions to Ashes, Chandra Bold Pyromancer, Orzhov Charm, Essence Reliquary, Eaten by Spiders,
Silence the Believers, Nissa's Defeat, Soul Nova, Moratorium Stone. Tests: b118 194/194; full node suites pass.

## Card rules long tail, Phase 14 batch 47 (21 Dec, branch claude/project-thread-049nky, not live)

Popularity batch 29 (second pass), three agents (src/engine/effects-b157A/B/C.js, tests b242-b244). Whole catalog: **27,508 → 27,585
automatic** (79 newly automatic, every one's compiled effects read; 2 sent back). New: "Choose one or both" spells (Grim Discovery,
Vandalize, Artful Takedown, Deafening Clarion, Saheeli's Artistry and about 30 more), Gravestorm (Bitter Ordeal, Follow the Bodies),
Nicol Bolas the Deceiver, Soulfire Grand Master, Flamehold Grappler, See the Unwritten, Reckless Crew, Labyrinth Raptor, Ghired Conclave
Exile, Helm of Kaldra, Izoni, Bookwurm, Face Yourself, Storm of Memories, Soul Transfer and more. Older readings fixed: when two chosen
modes each had a target they shared one answer (Kolaghan's Command hit one object with both); "return up to one target … card from your
graveyard" could not be declined; cost reductions "if you control a permanent with mana value 4 or greater" counted any permanent.
Sent back: Tombstone Career Criminal, Wondrous Revival ("target Villain/Hero card": those creature types are missing from the frozen
creature-type list, so any card was offered). Tests: b118 171/171.

## Card rules long tail, Phase 14 batch 46 (20 Dec, branch claude/project-thread-049nky, not live)

Popularity batch 28 (second pass), three agents (src/engine/effects-b156A/B/C.js, tests b239-b241). Whole catalog: **27,470 → 27,508
automatic** (38 newly automatic, every one's compiled effects read; none sent back). New: Aegis Angel, Kyodai Soul of Kamigawa, Vexing
Devil, Longhorn Firebeast, Luminate Primordial, Wasitora Nekoru Queen, Niv-Mizzet Guildpact, Nahiri Heir of the Ancients, Jhoira
Weatherlight Corsair, Shiko Paragon of the Way, Mana Breach, Nacatl War-Pride, Pyxis of Pandemonium, Jinxed Choker, Sentry Bot, Druidic
Satchel, Goldwardens' Gambit and more. Older reading fixed: "create a token that's a copy of another target attacking creature and that's
tapped and attacking" (Flamerush Rider) made a plain, untapped copy. River Song stays by hand ("draw from the bottom" is not applied).
Tests: b118 167/167.

## Card rules long tail, Phase 14 batch 45 (20 Dec, branch claude/project-thread-049nky, not live)

Popularity batch 27 (second pass), three agents (src/engine/effects-b155A/B/C.js, tests b236-b238). Whole catalog: **27,426 → 27,470
automatic** (46 newly automatic, every one's compiled effects read; 2 older cards sent back). New: Aether Syphon, Saheeli Filigree
Master, Power Sink, Reprocess, Storm Force of Nature, Crackling Spellslinger, Maralen of the Mornsong, Mornsong Aria, Vesuvan Drifter,
Deceiver of Form, Dimir Charm, Convert to Slime, Azog Moria's Ruin, Squee's Revenge, Ginger Queen of Sweets, Zahur Glory's Past and the
other Max speed creatures, and more. Engine: "the next instant or sorcery spell has storm", Max speed triggers fire only at speed 4,
"become a copy until end of turn", foretell from hand, "players can't draw cards", emblem cost reductions. Older readings fixed: "Counter
target spell unless its controller pays {N}" (Mana Leak and others) never asked the spell's controller and always countered; "Destroy
up to one target artifact, up to one target creature, and …" (Boom Box, Urgent Necropsy) was one target with a merged scope. Sent back:
Reconstruct History, Rise from the Wreck (returned only one card). Tests: b118 166/166.

## Card rules long tail, Phase 14 batches 42-44 (20 Dec, branch claude/project-thread-049nky, not live)

Popularity batches 24-26, second pass over the by-hand cards, three agents each (src/engine/effects-b152A/B/C.js …
effects-b154A/B/C.js, tests b227-b235). Whole catalog: **27,314 → 27,426 automatic** (113 newly automatic, every one's compiled effects
read; 1 sent back). New: Aether Vial, Dreadhorde Arcanist, Alesha Who Smiles at Death, Chainer Dementia Master, Vraska the Unseen,
Sarkhan the Masterless, Glamdring, Gonti Canny Acquisitor, Desertion, Witch-king Bringer of Ruin, Liliana Untouched by Death, Kalamax,
The Twelfth Doctor, Magmatic Hellkite, Confiscation Coup, Savor the Moment, Matter Reshaper, Mask of the Schemer, Black Panther and more.
Engine: "Whenever you copy a spell" event, extra turns that skip the untap step, "attach any number of Equipment", energy payments
("unless you pay {E}{E}" pays energy, not mana). Older readings fixed: graveyard targets with a creature type ("target Pirate creature
card") offered any creature card; a one-card look "If it's a creature card with mana value 3 or less" dropped the limit (Kellan Daring
Traveler). Sent back: Nissa, Steward of Elements (+1 limit by loyalty). Tests: b118 166/166.

## Card rules long tail, Phase 14 batches 37-41 (20 Dec, branch claude/project-thread-049nky, not live)

Popularity batches 19-23: batches 37-38 finished the first pass over every by-hand card; batches 39-41 are the second pass (cards sent
back by earlier reviews first, then by rank), three agents each (src/engine/effects-b147A/B/C.js … effects-b151A/B/C.js, tests
b212-b226). Whole catalog: **27,053 → 27,314 automatic** (278 newly automatic, every one's compiled effects read; 2 older cards sent
back, about 30 older readings fixed). New: The Scarab God, Jace the Mind Sculptor, Winota, Court of Ardenvale, Brimaz, Ajani Strength
of the Pride, Wrenn and Seven, Tezzeret the Seeker, Deadly Tempest, Decimate, Banefire, Apex of Power, Mind's Desire, Dire Fleet
Daredevil, Gisa Glorious Resurrector, Valakut Exploration, Strixhaven Stadium, Doubling Cube, Raging Ravine and the other creature
lands, Radiance (Cleansing Beam, Brightflame), Words of Wilding and Worship, and more. Engine: "one or more creatures you control deal
combat damage to a player" now triggers once per player (Professional Face-Breaker, Tadeas and about 30 more fired per creature);
abilities with {X}{X} charge X per symbol; batch card lists for "put them onto the battlefield". Older readings fixed: "that player
discards" in triggers asked the controller to pick from the wrong hand (Abyssal Specter, Okiba-Gang Shinobi and about 20 more);
"copy of … It gains haste" gave haste to the original (Molten Duplication, Gray and Adira); "N damage to target player and each
creature that player controls" hit only the player (Chandra, Flame's Fury). Sent back: Moonring Mirror, Once Upon a Time. Tests:
b118 159/159.

## Card rules long tail, Phase 14 batches 32-36 (19 Dec, branch claude/project-thread-049nky, not live)

Popularity batches 14-18: the next 1,500 most popular by-hand cards, three agents each (src/engine/effects-b142A/B/C.js …
effects-b146A/B/C.js, tests b197-b211). Whole catalog: **26,818 → 27,053 automatic** (255 newly automatic, every one's compiled effects
read; 20 older misreads sent back, 17 older misreads fixed). New: Nicol Bolas God-Pharaoh, Azor the Lawbringer, Raph & Leo, Vraska Regal
Gorgon, Tezzeret Master of Metal, Memoricide, Cranial Extraction, Slaughter Games, Counterbore, Devour Flesh, Aether Tradewinds, Hubris,
Plow Under, Sudden Disappearance, Kinship (Wolf-Skull Shaman and ten more), Spectacle (Rafter Demon, Rix Maadi Reveler), Hazezon Tamar,
Defiler of Souls, Firespout, Hecatomb and more. Fixes to cards that were already automatic: "N damage to target A and M damage to B"
dropped the second damage (now read as two: Chandra's Outrage, Lunge, Cunning Strike, Hungry Flames, Unleash Shell, Burn the Accursed
and more; the rest, such as Searing Blaze, Forge Devil and Chandra's Fury, are by hand); "the number of differently named lands" counted 0
(Strange new worlds cards, All-Fates Scroll, Pah-Wraith); Crown of Empires always stole the creature; Heliophial and Shrine of Burning
Rage count the counters the source had when sacrificed. Sent back to by hand also: Moonring Mirror (returned the cards it had just
exiled), Once Upon a Time (its free cast is a casting option). Tests: b118 154/154.

## Card rules long tail, Phase 14 batch 31 (19 Dec, branch claude/project-thread-049nky, not live)

Popularity batch 13: the next 300 most popular by-hand cards, three agents (src/engine/effects-b141A/B/C.js, tests b194-b196). Whole
catalog: **26,773 → 26,818 automatic** (53 newly automatic, every one's compiled effects read; 8 back to by hand). New: Greenbelt
Rampager, Spiny Starfish, Visions of Duplicity, Trade Route Envoy, Raphael Most Attitude, Electric Seaweed, Getaway Barrel, Crimson Honor
Guard, Moment of Glory, Skullcage, Frostweb Spider, Heat Stroke, Insist, Nissa's Revelation, Devouring Tendrils, Prophesied End and more.
Fixes to cards that were already automatic: "double the number of +1/+1 counters on it" after an attack trigger now doubles the attacking
creature, not the source (Fractal Harness, Seismic Tutelage, Byrke); "until your next main phase" made during your own turn waits for
your postcombat main phase (Mana Drain); "At the beginning of each player's end step" now fires. Sent back to by hand (8): Radiance
(Brightflame, Cleansing Beam, Wojek Embermage) and "each other creature with the same name" (Homing Lightning, Izzet Staticaster) hit only
the target; amounts counting the counters on a spell's target (Study the Classics, Parting Thoughts, Flay Essence) counted the spell's
own; "Destroy target blocking creature at end of combat" (Silent Assassin) destroyed at once. Tests: b118 145/145.

## Card rules long tail, Phase 14 batches 27-30 (19 Dec, branch claude/project-thread-049nky, not live)

Popularity batches 9-12: the next 1,200 most popular by-hand cards (median EDHREC rank of the new cards about 14,400), three agents each
(src/engine/effects-b137A/B/C.js … effects-b140A/B/C.js). Whole catalog: **26,566 → 26,773 automatic** (237 newly automatic, every one's
compiled effects read; 30 older misreads sent back). New: Parallax Wave, Delver of Secrets, Kalitas, Figure of Destiny, Surgical Extraction,
Prismatic Ending, Jace Ingenious Mind-Mage, Displacement Wave, Spell Crumple, Unravel, Skull Storm, Chandra Flame's Catalyst, Black Panther,
Siege Dragon, Trade the Helm, Switcheroo, Phthisis, Massacre, Kytheon, Garruk Relentless, Moment of Truth, Twilight Shepherd and more.
Fixes to cards that were already automatic: copy tokens now keep their ", except …" riders (Kiki-Jiki and Twinflame haste, Helm of the Host
nonlegendary, Saheeli Rai and Molten Duplication artifact; any other rider goes to by hand); "if defending player / your opponents control no X"
was read as "control an X" (Kezzerdrix, Fear of the Dark); a failed "If you do" no longer schedules its delayed effect; Namor's attack
trigger checks the life totals; "Sacrifice this creature: … its power" uses the power it had when sacrificed (Rootwire Amalgam); "Whenever
you roll N or higher" no longer means exactly N. Sent back to by hand (30): a condition swallowed into a target's scope (Rending Vines,
Wretched Banquet, Winnow, Ghastly Demise, Mythos of Nethroi, Titan's Presence, Unified Strike, Tsabo's Assassin, Vizier of Deferment) and copy
tokens with riders we can't apply (Mishra, Endless Evil, Heat Shimmer, Kindle the Inner Flame, Electroduplicate, Urza Prince of Kroog …).
Tests b182-b193, b118 "batch 27/28 review", catalog "batches 27-30 review".

## Card rules long tail, Phase 14 batch 26 (19 Dec, branch claude/project-thread-049nky, not live)

Eighth popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 10,200 to 11,500), three agents
(src/engine/effects-b136A.js, -b136B.js, -b136C.js). Whole catalog: **26,503 → 26,566 automatic** (65 newly automatic, every one's
compiled effects read; 2 older misreads sent back). New: Tooth and Nail, Seasoned Pyromancer, Lavinia of the Tenth, Tolsimir, Sarulf,
Tariel, Korvold Gleeful Glutton, Greasefang, Kadena's Silencer, Rally the Ancestors, Treasure Keeper, Mogg Infestation, Besmirch,
Barren Glory, Captain America Team Leader and more. Fixes: "for each other creature you control" counted the creature itself (Goldnight
Redeemer, Muxus, Eagle of the Great Shelf, Sigil of Valor, Speakeasy Server, Aragorn and Arwen); three-colour tokens kept the colours in
the type line (Hazezon, Sand Scout); entwined Tooth and Nail can now put the creatures it searched for onto the battlefield (ops.js,
requirements.js plusSearchBind). Sent back to by hand: Bestial Menace and Somberwald Beastmaster (three different tokens read as one).
Tests b179-b181, b118 "batch 26 review", catalog round 49 (Tooth and Nail).

## Card rules long tail, Phase 14 batch 25 (18 Dec, branch claude/project-thread-049nky, not live)

Seventh popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 8,900 to 10,200), three agents
(src/engine/effects-b135A.js, -b135B.js, -b135C.js). Whole catalog: **26,421 → 26,503 automatic** (82 newly automatic, every one's
compiled effects read). New: Emrakul the World Anew, Extinction Event, Hour of Devastation, Kaza, Rasaad yn Bashir, Hoard-Smelter Dragon,
Sentinel Tower, Pharika, Ajani Unyielding, The Nipton Lottery, Summary Dismissal, Release to the Wind, Spreading Plague, Reiver Demon,
Garna, Shadow of the Grave, No Witnesses, Wisecrack, Crater's Claws, the Void cards (Tragic Trajectory, Plasma Bolt, Alpharael, Voidforged
Titan …) and more. Fixes to cards that were already automatic: "enters with your choice of a flying counter or a first strike counter"
(Helica Glider, Denry Klin, Grimdancer, Boot Nipper …) never got a counter: it is now asked as it enters; "They can't be regenerated" after
a destroy-all (Wrath of God, Damnation, Jokulhaups …) was ignored; a creature with an activated "can't be blocked" ability was always
unblockable (Gingerbrute); "Whenever an instant or sorcery spell is cast during your turn" fired on any turn. Tests b176-b178, b118
"batch 25 review", catalog round 5.

## Card rules long tail, Phase 14 batch 24 (18 Dec, branch claude/project-thread-049nky, not live)

Sixth popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 7,760 to 9,000), three agents
(src/engine/effects-b134A.js, -b134B.js, -b134C.js). Whole catalog: **26,341 → 26,421 automatic** (86 newly automatic, every one's
compiled effects read; 6 older cards sent back, below). New: Goblin Guide, Phlage, Kiora Sovereign of the Deep, Collective Defiance,
Commander's Insight, Sorin the Mirthless, Modify Memory, Echoing Truth, Coalition Victory, Mass Polymorph, Subjugate the Hobbits, Nine-Fingers
Keene, Scrying Sheets, Salvation Swan, Razorfield Ripper, Subira, Angel's Trumpet, Memory Worm, Luxurious Locomotive, Adrestia, Ill-Timed
Explosion, Mind Funeral, the parley cards (Storm Fleet Negotiator, Phabine), the God-Eternals' "third from the top", the "You See …" /
"Battle Menu" named modes and more. Fixes to cards that were already automatic: "Allies you control" lords matched no creature (Ally);
a hone counter now adds +1/+0; attaching with nothing chosen no longer fails. Sent back (they did the wrong thing): "target A and target
B" read as one target (Decimate, Boom // Bust, Plague Spores, Volcanic Offering, Reign of Chaos, Necron Deathmark). Dáin Ironfoot's Axe
and Plagon's ETB count stay by hand. Tests b173-b175, b118 "batch 24 review".

## Card rules long tail, Phase 14 batch 23 (18 Dec, branch claude/project-thread-049nky, not live)

Fifth popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 6,520 to 7,750), three agents
(src/engine/effects-b133A.js, -b133B.js, -b133C.js). Whole catalog: **26,286 → 26,341 automatic** (69 newly automatic, every one's
compiled effects read; 14 older cards sent back, below). New: Assemble the Entmoot, Irencrag Feat, Pitiless Carnage, Niv-Mizzet Ghost
Counsel, Coalstoke Gearhulk, Kaito Shizuki, Ajani Unrelenting, Magnetic Theft, Furnace Reins, Celestial Mantle, Cyclone Summoner,
Haldir, Tanazir Quandrix, Demonlord Belzenlok, Kinscaer Sentry, Mu Yanling Wind Rider, Lita, Carnage, Intellectual Offering, Planar
Chaos, Excise the Imperfect, Release to Memory, Grizzlegom, Brawn, Asmira, the Wistfulness / Vibrance / Emptiness / Catharsis cycle and
more. Fixes to cards that were already automatic: about 20 Equipment that "create a token, then attach this Equipment to it" attached to
themselves (Ancestral Blade, Goblin Morningstar, Hero's Blade, Cryptic Coat, Barbed Spike, Midnight Angel Armor); "it" after a spell's or
ability's only target was the source instead of that target (Stall Out, Rapier Wit, Mark of Mutiny, Divine Smite, Silver Bolt, Gore
Vassal, Burn from Within, Provoke the Trolls, Orcish Captain); "Otherwise" now uses the first answer instead of checking again after the
first branch ran; "Exile target opponent's graveyard" exiles that player's graveyard. Sent back (they did the wrong thing): "becomes a copy"
read as nothing (Fleeting Reflection, True Polymorph, Identity Thief, Tilonalli's Skinshifter, The Flood of Mars, Volrath); granted
"keywords" that were other instructions (Coercive Recruiter, Canopy Dragon, Disciple of Kangee, Quicksilver Elemental, Excavator); Blood
Spatter Analysis, Throw from the Saddle, Hemlock Vial. Tests b170-b172, b118 "batch 23 review", b115 and b162 updated.

## Card rules long tail, Phase 14 batch 22 (17 Dec, branch claude/project-thread-049nky, not live)

Fourth popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 5,170 to 6,520), three agents
(src/engine/effects-b132A.js, -b132B.js, -b132C.js). Whole catalog: **26,238 → 26,286 automatic** (62 newly automatic, every one's
compiled effects read; Sea Gate Restoration back; 15 older cards sent back, below). New: Oblivion Stone, Campfire, Glen Elendra's Answer,
Staff of Eden, Kari Zev, Pact Weapon, Strength-Testing Hammer, Through the Forest Gate, Day of Black Sun, Storm of Souls, Cosmic Hunger,
Valkyrie's Call, Najeela, Varchild, Rakdos the Showstopper, Sab-Sunen, Blinkmoth Urn, Mind into Matter, Nylea's Intervention, Elven
Farsight, Halsin, Aurelia, Resolute Archangel, Balthor, Gold Rush, Builder's Talent, Fblthp and more. Fixes to cards that were already
automatic: "becomes an artifact creature with base power and toughness N/N" (Tezzeret Agent of Bolas, Mimic, Dire Mimic, I Am Iron Man,
Iron Man, Suit Up, Relic's Roar, Mind Transfer Protocol) and "with power and toughness each equal to its mana value" (Karn Silver Golem,
Sydri, Toymaker, Karn's Touch) made a 0/0 creature with nonsense keywords: they now set the power and toughness. "Draw cards equal to
the number of … plus one" reads the plus one. Sent back (they did the wrong thing): two targets sharing one choice (Ral Zarek, Knockout
Maneuver, Signature Slam, Diaochan, Cracked Earth Technique, Dai Li Agents); "target opponent … that player / they" read as nobody
(Stinging Vitriol, Keeper of the Flame); "deals damage equal to its power to target creature" hit itself (Wing Puncture, Huatli's −3);
"if it had counters on it" checked the new target (Blowfly Infestation); animate wordings with "equal to this creature's power" or "for as
long as" (Woodcaller Automaton, Veiled Sentry, Skilled Animator, Unctus's Retrofitter); Borrowed Knowledge (amount not understood).
Tests b167-b169, b118 "batch 22 review".

## Card rules long tail, Phase 14 batch 21 (17 Dec, branch claude/project-thread-049nky, not live)

Third popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 3,950 to 5,170), three agents
(src/engine/effects-b131A.js, -b131B.js, -b131C.js). Whole catalog: **26,203 → 26,238 automatic** (+48 newly automatic, every one's
compiled effects read; 13 older cards sent back, below). New: Remand, Standstill, Collected Company and other "mana value N or less" digs
(Recruitment Officer, Storm the Festival, United Battlefront, Gavony Dawnguard, Muxus), Tymna the Weaver, Necrodominance, Akroan Horse,
The Tarrasque, Jolene, Wand of Orcus, Soul of Windgrace, Cavalier of Thorns, Mana Echoes, Highway Robbery, Wakka, Finneas, Szarel and
Jenova, Felisa, Arwen, Slinn Voda, Old Rutstein, March of the Canonized, Tersa Lightshatter, Bounty Board, the Toph / earthbend X cards,
Tinybones, Jaws of Defeat, Phyrexian Rebirth, Canoptek Scarab Swarm, Scavenged Brawler, Clown Car, Molten Psyche, Nogi, Liliana's
Contract, Cloud, Tail Swipe. Fixes to cards that were already automatic: "Exile target player's graveyard" was read as a permanent
target and failed as it resolved (Bojuka Bog, Tormod's Crypt, Nihil Spellbomb, Rakdos Charm, Jund Charm, Ravenous Trap and about 20
more): it now exiles the chosen player's graveyard; "Tap it" in an activated ability taps the source (Soul of Windgrace). Sent back (13, they did nothing or only half): Forge of Heroes ("+1/+1 counter if a creature, loyalty counter if a planeswalker" kept only
the first half), and 12 cards whose amount was not understood and resolved as 0 (Dream Salvage, War Report, Sea Gate Restoration,
Prophet of the Scarab, Within Range, Recurring Insight, Search Warrant, Mr. Foxglove, Angrath, Deadly Tempest, Study the Classics,
Moonshae Pixie). Juniper Order Ranger and X-23 now put both counters. Tests b164-b166, b118 "batch 21 review", b131 updated.

## Card rules long tail, Phase 14 batch 20 (17 Dec, branch claude/project-thread-049nky, not live)

Second popularity batch: the next 300 most popular by-hand cards (EDHREC ranks about 2,650 to 3,940), dealt to three agents
(src/engine/effects-b130A.js, -b130B.js, -b130C.js). Whole catalog: **26,141 → 26,203 automatic** (+62 newly automatic, every one's
compiled effects read; 2 sent back: Shapeshifter, whose lone "choose a number" feeds its power and toughness, and Thieving Skydiver,
whose kicker X is not the cast X; none lost). New: "second/third time this turn" (Ashling, Belladonna Took, Vito, Saint Traft and Rem
Karolus), Tasha's Hideous Laughter, Clone Legion, Counterbalance, Kaalia of the Vast, Kenrith, Celestine and Moseo (life gained this
turn), Rionya, Ovika, Manaform Hellkite, Ramos, Maester Seymour, The Goose Mother, Lord of the Nazgul, Increasing Devotion, Witch's Oven,
Demon of Fate's Design, Expel the Interlopers, Splash Portal, Turtle Van, Kozilek's Unsealing, Surge of Salvation, Oblation, Doran
Besieged by Time, Kratos, Self-Destruct, Moon-Circuit Hacker, Abzan Beastmaster, Ugin's Insight, named tokens with their own rules
(Weapons Manufacturing, Mole Man, Ajani Resolute, Kwia, Everquill Phoenix, New Planet cards), and "enters"/"becomes monstrous" triggers
that read the cast X (Arboreal Alliance, Dune Drifter, Kinetic Ooze, Hydra Broodmaster). Engine: tokens that leave the battlefield now
fire their own leave/dies triggers (triggers.js); a permanent remembers the X it was cast with (ops.js castX); a sacrificed creature's
power/toughness are kept for "the sacrificed creature's" wordings. Fixes to older cards: "If it's an artifact creature, it also gains …"
after a target now means the target (Built to Smash, Built to Last, Topple the Statue, Chani, Angelic Intervention, Blacksmith's Skill,
Griffin Canyon). Tests b161-b163, b118 "batch 20 review", b138 updated (a permanent's own entry reads its cast X).

## Card rules long tail, Phase 14 batch 19 (17 Dec, branch claude/project-thread-049nky, not live)

First batch picked by popularity (owner, 16 Dec): the 300 most popular by-hand cards by EDHREC rank, dealt to three agents
(src/engine/effects-b129A.js, -b129B.js, -b129C.js). Whole catalog: **26,088 → 26,141 automatic** (+53 newly automatic, every one's
compiled effects read; none sent back, none lost; 37 of them rank in the top 2,500). New: Arcane Lighthouse, Portal to Phyrexia,
Sheoldred's Edict, Steel Hellkite, Skyclave Apparition and Severance Priest (token for the exiled card's owner), Liberator, Defense of
the Heart, Alexios, Endurance, Bonehoard Dracosaur, Delayed Blast Fireball, Eldrazi Monument, Miirym, Meren of Clan Nel Toth, Temur
Battle Rage, It That Betrays, Tergrid and The Reaper, Stitch Together, Phelia, Unstoppable Slasher, Consuming Aberration, Twenty-Toed
Toad, Replicating Ring, Massacre Girl Known Killer, Blood Money, Vaultborn Tyrant, Battle Angels of Tyr, Taunt from the Rampart,
Warping Wail, Teferi's Puzzle Box, Sudden Spoiling and Vedalken Humiliator, Ancient Gold Dragon, Sword of Light and Shadow, Sword of
War and Peace, Swarmyard Massacre, Orthion, Animist's Awakening, Alandra, Ultimate Magic: Holy, Ancient Cellarspawn, Roiling Vortex,
Cosmos Elixir, Black Waltz No. 3, Canopy Gargantuan, Lifeblood Hydra, Deadbridge Chant, the Triumph cycle and Thickest in the Thicket.
Fixes on the way: "sacrifices a nontoken permanent" triggers never fired; "discards a permanent card" fired on instants and sorceries;
"mana spent was less than its mana value" was always false in cast triggers; a reminder-only line stopped "Choose one" from reading.
Tests b158-b160.

## Version 1.0.11 live (17 Dec, build 1.0.0-rebuild.140, Deck Builder 242)

Card batch 18 (claude/project-thread-049nky 16ad586, **26,088 automatic**) on 1.0.10, midnight ET release. Tests (cloud): node
suites all pass (b155-b157 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (as since 1.0.2); align_check
had one iPad card-detail title miss in the full run that did not repeat in two reruns (0 misaligned); devices_ui 704/704, gameplay
gate 7/0; generated decks 24/24 healthy with Sol Ring.
## Version 1.0.10 live (16 Dec, build 1.0.0-rebuild.139, Deck Builder 241)

Card batches 16-17 (claude/project-thread-049nky b0d5777, **26,019 automatic**) on 1.0.9, midnight ET release (owner 15 Dec).
Tests (cloud): node suites all pass (b149-b154 new), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (as since
1.0.2), devices_ui 704/704, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.
## Card rules long tail, Phase 14 batch 18 (16-17 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b128A.js, -b128B.js, -b128C.js). Whole catalog: **26,019 → 26,088 automatic** (+69
newly automatic, every one's compiled effects read; none sent back, none lost). New: reveal-until-a-card readers (Hermit Druid, Sacred
Guide, Treasure Hunt, Fathom Trawl, U.S.S. Voyager, Nissa, Leyline Tamer and Resurgent Animist, Goblin Charbelcher, Erratic Explosion,
Balustrade Spy, Undercity Informer, Mirko Vosk), the Polymorph family (Polymorph, Transmogrify, Proteus Staff, Blessed Reincarnation),
coin flips (Goblin Traprunner, Two-Headed Giant), counters to the top of the library or exile (Memory Lapse, Lapse of Certainty, Faerie
Trickery), "this turn" watchers (Massacre Girl, Glimpse of Nature, Rite of Harmony, Searing Blood, Graceful Reprieve, Adarkar Valkyrie,
Vizkopa and Duskmantle Guildmage, Battle Cry, Ondu Rising, Basri), God-Eternal Rhonas, Thundermaw Hellkite, Worldfire, Awaken the
Erstwhile, Mercy Killing, Arjun and Mindmoil. Fixes to cards that were already automatic: Exhaust abilities could be activated again
and again (Pacesetter Paragon, Greasewrench Goblin and about 27 more): now once per object (ops.js); "each other creature" after a
target now leaves out the target (Phalanx Tactics) and on a permanent leaves out the source (Zhang He, Kodama of the South Tree).
Tests b155-b157, b118 "batch 18 review", b129 exhaust check.

## Card rules long tail, Phase 14 batch 17 (15 Dec, live in 1.0.10)

Three agents in parallel (src/engine/effects-b127A.js, -b127B.js, -b127C.js). Whole catalog: **25,965 → 26,019 automatic** (+54
newly automatic, every one's compiled effects read; none sent back, none lost). New: damage prevention shields (Endure, Safe Passage,
Kitsune Palliator, Samite Censer-Bearer, Luminesce, Radiant Kavu, Al-abara's Carpet, Barbed Wire, Lithomancer's Focus, Kry Shield,
Leap of Faith, Godtoucher, Ethersworn Shieldmage), "until end of combat" (Jade Statue, Murk Dwellers), Disarm, Strip Bare, Treefolk
Mystic, Counterintelligence, Grip of Desolation, Rag Man, Ethereal Ambush, Eater of Days, Cerebral Vortex, Viashino Heretic, Heed the
Mists, Sacred Rites, Pyretic Charge, Ertai's Trickery, Meglonoth, Surrak, Imodane, One with the Kami, Tameshi, Kusari-Gama, Bomb Squad,
cumulative upkeep payoffs (Thought Lash, Heart of Bogardan, Balduvian Fallen), "a player loses the game" (Sengir) and Fblthp,
Impossibly Lost. Fixes to cards that were already automatic: "Whenever … attacks and isn't blocked" fired as attackers were declared,
blocked or not (Guiltfeeder, Ophidian, Mindstab Thrull and about 30 more): it now fires once blockers are declared; "target creature
and target land" / "target artifact and target enchantment" destroyed only one (Fumarole, Spiteful Blow, Stomp and Howl); "X damage
to target player or planeswalker and each creature that player … controls" skipped the creatures (Flame Wave, Lavalanche, Bonfire of
the Damned, Chandra Nalaar, Chandra, Pyrogenius). Tests b152-b154.

## Card rules long tail, Phase 14 batch 16 (15 Dec, live in 1.0.10)

Three agents in parallel (src/engine/effects-b126A.js, -b126B.js, -b126C.js). Whole catalog: **25,871 → 25,965 automatic** (+94
newly automatic, every one's compiled effects read; one misread fixed, none sent back). New: Prowl (Stinkdrinker Bandit, Latchkey
Faerie, Earwig Squad, Notorious Throng), Freerunning (Merciless Harlequin, Brotherhood Ambushers, Achilles Davenport), Impending (the
four Overlords; not a creature while it has time counters), Converge (Painful Truths, Unified Front, Sweep the Skies, Arcane Omens,
Roilmage's Trick), "deals N damage instead if …" riders (Galvanic Blast, Brimstone Volley, Cackling Flames, Fiery Impulse, Unholy
Heat, Burning Hands, Firecannon Blast), base power until end of turn (Singing Tree, Symmetry Sage, Crater Elemental), Tephraderm,
Ghyrson Starn, Sonic the Hedgehog, Vengeful Pharaoh, Zellix, Mage Slayer, Overmaster, Insurrection, Exterminatus ("loses
indestructible" now stops a destroy), Gleancrawler and No Rest for the Wicked, Oketra's Last Mercy, Roiling Terrain, Unified Will,
Hellion Eruption, Cellar Door, named-creature pumps and counters (Pack Mastiff, Charmed Stray, Cylian Sunsinger), and "Choose a
Background" no longer swallowed into the ability above it (Shadowheart, Ellyn Harbreeze). Review fix: "If that land is a Mountain"
after "deals 1 damage to any target" checked the damage target instead of the land that entered (Akoum Hellkite; Guardian of Tazeem
reads right now too). Tests b149-b151 and b118 "batch 16 review".


## Version 1.0.9 live (15 Dec, build 1.0.0-rebuild.138, Deck Builder 240)

Simpler deck pages + upright home screen (claude/project-thread-c3v8vy 4396bf5, owner 14 Dec) and card batch 15 (049nky aff9518,
**25,871 automatic**) on 1.0.8. Owner 15 Dec 00:08Z: one release a day at midnight ET, Monday to Thursday; 01:09Z: this release
waits for the simplification. Tests (cloud, combined build 9648ba3): node suites all pass (b146-b148 new), soak 3x40 0 problems,
browser suites all pass except flows_ui 33/34 (as since 1.0.2), devices_ui 704/704, Deck Builder accept 39/0, scheck bad 0,
cisweep 0, UI 167/1 (UI-B103-01 load flake, passes alone), semantics 61/2 (as before), gameplay gate 7/0; generated decks 24/24
healthy with Sol Ring.

## Card rules long tail, Phase 14 batch 15 (14 Dec, live in 1.0.9)

Three agents in parallel (src/engine/effects-b125A.js, -b125B.js, -b125C.js), plus the "with mana value X" target check that Aaron
allowed in requirements.js. Whole catalog: **25,735 → 25,871 automatic** (+136 net: 139 newly automatic, every one's compiled effects
read; 3 sent back). New: non-targeted graveyard returns after a mill (Corpse Churn, Dig Up the Body, Tomb Fortress), whole sets tapped,
untapped or barred from attacking/blocking (Riptide, Llanowar Druid, Patron of the Orochi, Festival, Pyrophobia), lands back to hand
(Sea Drake, Kazandu Stomper), graveyard/library/hand exchanges (Morality Shift, Harness Infinity), Taniwha, Reap the Past, Go Blank,
short legendary names in abilities (Zurgo, Legolas), Aragorn, Goro-Goro, Spinneret and Spiderling, Clandestine Meddler, Bloodfeather
Phoenix, state triggers (Floodgate, Student of Elements), Battle Squadron, and targets "with mana value X" (Disembowel, Dominate,
Repeal, Profane Command, Plaguebearer, Postmortem Lunge). P/T counters other than +1/+1 and -1/-1 (+1/+0, -0/-2) now count in combat.js.
"target creature that player controls" is now checked: only the trigger's (or the chosen) player's permanents can be picked (Questing
Beast, Trygon Predator, Satyr Firedancer; it was never enforced before). Review fixes: Sorin's "return it from exile" looked in the
graveyard; "double the counters on that creature" bound the event card (Invigorating Surge); short-name expansion mangled token names
("Lage", "Returned"); "Then that player …" after "Target player" now means the target. Sent back to by hand: Druid's Call and Ragged
Veins ("its controller" after damage to the enchanted creature is the damage source's controller) and Immortal Coil (the graveyard
exile per damage prevented). Tests b146-b148 and b118 "batch 15" sections.


## Queued for 1.0.9: deck page labels, upright home screen (15 Dec, branch claude/project-thread-c3v8vy)

Owner 15 Dec: buttons named for what they do instead of explanation sentences (Check my deck, Best cards by role, Fill N empty
slots, New upgrade picks, Rebuild whole deck, Reset count, All details); slider notes replaced by named ends; the home screen
works upright (home.css), the rotate gate and the landscape lock only on the other game screens (lock in game/Tracker only,
src/main.js). Tests (cloud): suites.sh run on origin/main..tip: game suites all pass (flows_ui 33/34 and Deck Builder semantics
61/2 as on main), devices_ui 704/704 after updating its upright-home check, Deck Builder UI 165/168 then the 3 re-run alone
pass (two checked the old dialog titles; UI-B103-01 flake).

## Queued for the next release: simpler deck pages (14 Dec, branch claude/project-thread-c3v8vy)

Owner, 14 Dec ("too many functions jumbled together that don't explain what they do"; picked "All three"; sliders name both
ends; drop-downs in the Build panel need a colour): deck tabs 8 -> 6 (Versions inside Upgrades as "Whole-deck versions",
Collection inside Buy List as "My collection", two-way switch at the top); every tab opens with one line on what it is for;
Decklist: Group by / Sort by / Show drop-downs (were three rows of chips), Export list moved to the More… menu (Add to buy list and View all
removed); Build panel sections and every drop-down filled with the palette colour; Stay on theme ends "Best build" / "All on
theme", spending sliders name both ends; plain words for Deck is aimed, Regenerate buttons, Start counting from now, Card search
count line, Buy List rows; deck button bar one row on phones, "← My Decks". Tests (cloud): 24 targeted UI ids + quick 13/13 pass
(UI-B84-01 and UI-V4-NAV-01 updated for the drop-downs and the Collection switch). No card count change.

## Queued for the next release: rename a deck from its Decklist tab (14 Dec, branch claude/project-thread-c3v8vy)

Owner, 14 Dec ("In the actual deck list we need to be able to edit the decks name"): the Deck name box is always shown at the
top of a deck's Decklist tab (it was folded inside "Name, player, folder and tags"); the header title follows as you type;
More… > Rename opens the Decklist tab with the name selected. Player, folder and tags stay folded. Test UI-RENAME-01 (+ UI-LEFT-01,
UI-V4-NAV-01, quick check 13/13) pass in the cloud. No card count change.
## Version 1.0.8 live (14 Dec, build 1.0.0-rebuild.137, Deck Builder 239)

Card batch 14 (claude/project-thread-049nky d06209e, **25,735 automatic**) on 1.0.7, open development cycle hotfix. Tests (cloud):
node suites all pass (b143 120, b144 65, b145 76), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (Deck
Builder header, as since 1.0.2), devices_ui 679/679, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.

## Card rules long tail, Phase 14 batch 14 (14 Dec, live in 1.0.8)

Three agents in parallel (src/engine/effects-b124A.js, -b124B.js, -b124C.js). Whole catalog: **25,627 → 25,735 automatic** (+108
newly automatic, every one's compiled effects read; none sent back). New: colour changes until end of turn (Grand Architect,
Scrapbasket), mass pumps and keyword grants over a described set (Barge In, Hazardous Conditions, Mouth of the Storm until your next
turn), edicts with two or three types or a rider (Mire in Misery, Braids, Clip Wings, Exile into Darkness), "for each opponent who
lost life / was dealt damage / drew two or more / you attacked" (Teysa, Smuggler's Share, Rose, Furious Spinesplitter), turn tallies
(Tainted Sigil, Reaper's Scythe, Final Punishment, Blessed Reversal), life fractions (Dire Fleet Ravager, Betor, Scourge of the
Skyclaves), excess-damage tokens (Hell to Pay, Goblin Negotiation, Lacerate Flesh), "each player who controls X" (Shatter the Sky,
Fade from History, Depopulate), flash for a kind of spell (Quicken, Scout's Warning, Winding Canyons, Teferi, Time Raveler), "you lose
N life unless" (Fathom Fleet Boarder, Reaver Drone, The Spot's Portal), untap up to N lands (Time Spiral), Leadership Vacuum, and
new triggers (Psychogenic Probe, Termination Facilitator, Liliana's Talent, Tetsuko Umezawa, Death Tyrant, Brainstealer Dragon,
Raggadragga, Mila). Review fixes: "it becomes a 0/0 Robot" after a target check changed the event card instead of the target
(Does Machines); "If it's a land card" after exiling a library's top card never saw the card (Scrib Nibblers); a plain "Untap up to N lands" keeps the player's pick of lands (Peregrine Drake, Frantic Search); the edict choice names every type (Plaguecrafter). Tests b143-b145 and
b118 "batch 14 review".


## Version 1.0.7 live (14 Dec, build 1.0.0-rebuild.136, Deck Builder 238)

Card batch 13 (claude/project-thread-049nky 1ae9b1f, **25,627 automatic**) on 1.0.6, open development cycle hotfix. Tests (cloud):
node suites all pass (b140 78, b141 85, b142 50), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (Deck
Builder header, as since 1.0.2), devices_ui 679/679, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.
## Card rules long tail, Phase 14 batch 13 (14 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b123A.js, -b123B.js, -b123C.js). Whole catalog: **25,520 → 25,627 automatic** (+115
newly automatic, every one's compiled effects read; Open the Vaults left by hand in review; 8 older misreads sent back: mass returns
to the battlefield that can bring back Auras with nothing to enchant (Replenish, Resurgent Belief, Brilliant Restoration, Redress
Fate, Return to the Light Realms, Triumphant Reckoning, Primevals' Glorious Rebirth, Return of the Nightstalkers)). New: filtered
sacrifices with "If you do" (nontoken, non-Demon, Blood/Food tokens), "sacrifice another X or Y", "twice its power" bites
(Punishing Punch, Thing Swing, Polliwallop), "can't be regenerated" after damage (Incinerate), keywords plus a quoted trigger until
end of turn (Hunter's Prowess, Return to Action, Root Manipulation), "exile N cards from your graveyard/hand. If you do",
"tap N untapped X. If you do", "tap any number … for each tapped this way" (Siege Striker, Devout Invocation), library and
graveyard sweeps (Leveler, Praetor's Counsel, Honor the Fallen), mass destroy/bounce/tap/untap with a plain set (Pernicious Deed,
Scourglass, Hurkyl's Recall, Blinding Light), Airbend (Aang, Airbending Lesson, Appa), discover X, Wild Beastmaster, Raid/Morbid
cost reductions, three-part "you draw, gain and put" lists (Helga, Greed's Gambit), turned-face-up triggers (Sumala Sentry),
chosen card name triggers (Silverquill Silencer, Curse of Silence), extra mana (Kinnan, Lavaleaper, Autumn Willow).
Fixes to cards already automatic: every "Tap all / Untap all …" effect changed nothing (b101-tap-all called setTapped wrongly);
"that player loses the game" made the controller lose; "noncreature, nonland permanents" read as either (Blot Out the Sky);
Sumala Sentry put one counter instead of two; "sacrifice another creature or artifact. If you do" gave the reward with nothing
sacrificed (Hei Bai, Swarm Culler, Kill-Zone Acrobat, Comet Crawler, Glorifier of Suffering).
- **Tests** (cloud): new tests/node/b140.mjs 78/78, b141.mjs 85/85, b142.mjs 50/50, b118 58/58; all other node suites pass (b126
  Crovax test reads the new bind names). Full audit compared both ways with batch 12; compiled effects of the already-automatic
  cards diffed: 16 changed, all read.

## Version 1.0.6 live (14 Dec, build 1.0.0-rebuild.135, Deck Builder 237)

Card batch 12 (claude/project-thread-049nky 64a9348, **25,520 automatic**) on 1.0.5, open development cycle hotfix. Tests (cloud):
node suites all pass (b137 65, b138 63, b139 115), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (Deck
Builder header, as since 1.0.2), devices_ui 679/679, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.
## Card rules long tail, Phase 14 batch 12 (14 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b122A.js, -b122B.js, -b122C.js). Whole catalog: **25,432 → 25,520 automatic** (+124
newly automatic, every one's compiled effects read; 2 misread in review left by hand: Phantasmal Sphere, Stolen by the Fae; 32 older
misreads sent back: a target "with mana value X" was never checked (Disembowel, Repeal, Detonate, Molder, Stir the Grave, Gorilla
Shaman, Plaguebearer, Dominate …), plus Blue Sun's Twilight). New: X/X and counted tokens ("where X is …", cost X, "X X/X",
tapped, "for each"), token riders (haste and attacks, "It has trample, haste, and 'sacrifice this token'"), damage to each creature
with filters (nonartifact, nontoken, without flying, tapped, attacking, each planeswalker, Giants count), sweeps (Elspeth Tirel,
Citywide Bust, Pest Control, End Hostilities, Retract, Aether Snap, "dealt damage this turn"), skip-untap for attackers/blockers
(Tangle, Spore Cloud, Exhaustion), poison drains, remove all counters, doubling, Ally/Kithkin group buffs, "discard unless N
cards in your graveyard", "until your next turn" pumps, tutor to top after shuffling, triggers on activated abilities (Elrond,
Burning-Tree Shaman, Sarkhan's Whelp, outlast, eternalize), on being targeted (Unsettled Mariner, Amulet of Safekeeping, Leyline of
Combustion, Rayne), unowned spells, Night Dealings, Oath of Kaya, Captain Marvel, Max speed statics (Racers' Scoreboard).
Fixes to cards already automatic: "Green creatures you control get …" read the colour as a creature type and pumped nothing (now a
colour filter: Baru, Sanctified Charge and others); "search …, then shuffle and put that card on top" dropped the top (Sterling
Grove, Liliana Vess …); "twice its power" read as its power (Punishing Punch and three more now by hand); "if this creature is
enchanted" read as "not enchanted" (Dreampod Druid, Rayne).
- **Tests** (cloud): new tests/node/b137.mjs 65/65, b138.mjs 63/63, b139.mjs 115/115, b118 54/54; all other node suites pass (b113
  167/167: Blue Sun's Twilight now by hand). Full audit compared both ways with batch 11; compiled effects of the already-automatic
  cards diffed: 23 changed, all read.

## Version 1.0.5 live (14 Dec, build 1.0.0-rebuild.134, Deck Builder 236)

Card batch 11 (claude/project-thread-049nky 96f5865, **25,432 automatic**) on 1.0.4, open development cycle hotfix. Tests (cloud):
node suites all pass (b134 62, b135 37, b136 162), soak 3x40 0 problems, browser suites all pass except flows_ui 33/34 (Deck
Builder header, as on 1.0.2-1.0.4), devices_ui 679/679, gameplay gate 7/0; generated decks 24/24 healthy with Sol Ring.
## Card rules long tail, Phase 14 batch 11 (14 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b121A.js, -b121B.js, -b121C.js). Whole catalog: **25,336 → 25,432 automatic** (+96
newly automatic, every one's compiled effects read; 1 misread in review left by hand: Dwarven Sea Clan, whose "choose target …
whose controller controls an Island" read as nothing). New: combat damage prevented by or to a set of creatures (Galadhrim Ambush,
Hunter's Ambush, Encircling Fissure, Loyal Unicorn, Pack Leader); base power and toughness for a side (Flatline, Biomass Mutation,
Mass Diminish, The Meep); "Return all <kind> cards from your graveyard" (Zombie Apocalypse, Ascend from Avernus, Lychguard, Push the
Limit); bounce by toughness against Islands (Engulf the Shore, Scourge of Fleets); "attach up to one target Equipment" (Kemba,
Sokka and Suki, Raubahn, Barret, Shagrat); Eye Spy; Render Silent; Sudden Storm; Vexing Shusher; Counterflux; cycling spells
("When you cycle this card" lines no longer read as part of the spell: 14 cards); state triggers that sacrifice (Covetous Dragon,
Emperor Crocodile, Endrek Sahr, Last Laugh …); the Hidden enchantments (Hidden Spider/Herd/Predators, Opal Avenger, Veiled
Crocodile); new events: foretold, enlisted, renowned, spell-targeted (Reparations), kicked; Namor; Tui and La.
Fixes to cards already automatic: cycling spells (Resounding Thunder, Deem Worthy, Solar Blast, Slice and Dice) also dealt their
cycle damage when cast; the Hidden enchantments animated the opponent's spell instead of themselves; "blocks or becomes blocked by"
triggers now fire for the blocker too; "is a black Zombie in addition to its other colors" kept the colour; "the sacrificed
creature's mana value" after "base power" read as its power.
- **Tests** (cloud): new tests/node/b134.mjs 62/62, b135.mjs 37/37, b136.mjs 162/162, b118 49/49; all other node suites pass. Full
  audit compared both ways with batch 10; compiled effects of the already-automatic cards diffed: 11 changed, all read (cycling
  spells, Hidden enchantments, equivalent graveyard filters).

## Version 1.0.4 live (13 Dec, build 1.0.0-rebuild.133, Deck Builder 235)

Card batch 10 (claude/project-thread-049nky 4ca1add, **25,336 automatic**) on 1.0.3, shipped alone in the open development
cycle (owner 13 Dec). Tests (cloud): node suites all pass (b131 66, b132 74, b133 129), soak 3x40 0 problems, browser suites all
pass except flows_ui 33/34 (Deck Builder header, as on 1.0.2/1.0.3), devices_ui 679/679, gameplay gate 7/0. Deck Builder unchanged.
## Version 1.0.3 live (13 Dec, build 1.0.0-rebuild.132, Deck Builder 234)

One release combining: Your save (claude/project-thread-naorgq 626f115: auto online backup, link devices, Google sign-in,
privacy.html), commander-box strategy fix (dc8j2u 0c7134d), card batches 8-9 (049nky 79e1585, **25,192 automatic**), aiming
filters (pxm91t afe1c44, switched on by the owner 13 Dec: UP.aimLean 1). Owner 13 Dec 17:07Z: one-release-a-day rule off while
in work mode. Fixes in the release: V4/freeze-check.sh allows the save files; Your save links 40 px tall (devices_ui tap targets);
devices_ui looks for "Your save" instead of "Backup"; precache lists the batch 8-9 engine files.
- **Tests** (cloud): gate PASS (clash 0, engine 63/0, gameplay 7/0, ui 62/0); health 24/24 decks healthy with Sol Ring (aimLean
  off and on); full suites: node 28 suites all pass, soak 3x40 0 problems; Deck Builder accept 39/0, scheck bad 0, cisweep 0,
  UI 166/1 (UI-B103-01 load flake, passes alone with UI-V4-LEAN-01); semantics 61/2 (as on 1.0.2); browser suites all pass except
  flows_ui 33/34 (Deck Builder header, same on live 1.0.2); offline_ui 5/5 and online_ui 45/45 on rerun; devices_ui 679/679.
## Your save: automatic online backup, Link another device, Save profile (13 Dec, branch claude/project-thread-naorgq, for 1.0.3)

No card automation change. Owner 13 Dec 12:43-12:50 UTC: simplify the save controls, cloud saves automatic, a clear first-launch
explanation with an optional sign-in, free logins only (no Apple), "Build it", Save profile = manual overwrite of the cloud and
local saves after a warning the player confirms. Every save is now backed up online from the first launch with no account
(online-profile.js ensureOnlineBackup; not in automated runs against the live service). Settings → Your save (backup-section.js,
top of Preferences): one explanation, last-saved line, Save profile (warning, then a .ccsave file and the online save
overwritten; the online save it replaces is kept as a backup copy, Undo), Link another device (QR + 12-letter code, or scan /
type the other device's: linkToKey combines; ?link=KEY opens it from the camera), Sign in (Google once switched on in Supabase,
else email code; one flow for new and returning players), Restore a copy…, Sign out. Gone: Load/Save Profile, Advanced (profile
key screen), Sync now, "Choose which profile to keep". First launch (welcome.js): "Your save" explanation, Continue with
email/Google, link to another device, Not now (explains device-only risk). Deck Builder profile page: the same "Your save" panel
(Save profile with the same warning; Restore a copy accepts .ccsave and old files); the backup-file panel, auto-backup button and
the week-old reminder are gone. Save safety (save-safety.js): storage.persist() asked at start; players not signed in get a
reminder at most every 14 days; one-time Home Screen tip in a Safari tab. Tests: accounts_ui.py 70/70 (rewritten), online_ui.py
45/45, net_ui 30/30, offline_ui 5/5, align_check 0 misaligned, node sync 23/23, Deck Builder UI-PROF-01 / UI-V4-NAV-01 + quick 13/13.

## Card rules long tail, Phase 14 batch 10 (13 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b120A.js, -b120B.js, -b120C.js). Whole catalog: **25,192 → 25,336 automatic** (+150
newly automatic, every one's compiled effects read; 5 more misread in review and left by hand: Tail Swipe, Joust, Outmuscle, Wand of
Orcus, Jean-Luc Picard; 6 older misreads sent back: Vex, River Heralds' Boon, Evolutionary Escalation, Incremental Growth/Blight,
Stand Together). New: "return all X to their owners' hands" (Evacuation-style: Inundate, Filter Out, Sunderflock); "untap each/all X";
sets with riders ("creatures you control with power 2 or less", "with flying", "with a counter on it", "that's an Ape or a Monkey",
"artifacts and enchantments your opponents control"); "sacrifice a creature or land" / "other than this creature" with "If you
can't" (Lord of the Pit, Demonic Taskmaster, Xathrid Demon); mills over ten; two token kinds in one sentence; "its controller may
draw" asked of that player (Edric, Fecundity, Synapse Sliver); Sneak Attack; Goblin Chainwhirler; The Endstone; "life you gained
this turn" amounts; triggers that never fired: tapping lands for mana (Burning Earth, Scald), damage to a creature type (Vampire
Slayer), "a creature dealt damage by X this turn dies" (Scythe of the Wretched, Vampiric Embrace), permanents put into graveyards
(Liability, Kothophed), cards leaving graveyards, outlaws, clash won, natural 20, second draw/spell in a turn (The Council of Four).
Fixes to cards already automatic: "sacrifice another X" counted the source itself (with nothing else to sacrifice the ability could
not resolve); "Exile N target cards from a single graveyard" did nothing; Specimen Collector made one odd token instead of two.
- **Tests** (cloud): new tests/node/b131.mjs 66/66, b132.mjs 74/74, b133.mjs 129/129, b118 47/47; all other node suites pass. Full
  audit compared both ways with batch 9; compiled effects of the 25,192 already-automatic cards diffed: 60 changed, all read (the
  "another" flag, equivalent type filters, the sent-back cards).

## Card rules long tail, Phase 14 batch 9 (13 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b119A.js, -b119B.js, -b119C.js), on top of 1.0.2. Whole catalog: **25,131 → 25,192
automatic** (+61 newly automatic, every one's compiled effects read; none lost). New: Haunt on creatures (Blind Hunter, Belfry
Spirit, Orzhov Pontiff …); cumulative upkeep with "or" costs and age-counter death triggers (Vexing Sphinx, Jötun Owl Keeper, Arctic
Nishoba, Earthen Goo); Adamant (Foreboding Fruit, Slaying Fire, Turn into a Pumpkin …); "whenever you tap an untapped creature an
opponent controls" (Hylda, Solitary Sanctuary); Saga final-chapter triggers (Historian's Boon, Tom Bombadil); Threshold/Delirium
Aura bonuses; "put a card from your hand on the bottom of your library" (Fire Prophecy, Amass the Components); "the next spell you
cast this turn costs {1} less"; "each opponent exiles a card from their hand"; "put one into your hand and the other into your
graveyard"; "becomes a blue Serpent with base power and toughness 5/5"; Aura fights; "you may have target creature block it".
Fixes to cards already automatic: "+1/+1 for each age/oil counter on it" gave +0 (Trawler Drake, Necrosquito).
- Review fix: "You may put a card from your hand on the bottom … If you do, draw" drew even with an empty hand.
- **Tests** (cloud): new tests/node/b128.mjs 26/26, b129.mjs 23/23, b130.mjs 31/31, b118 38/38; all other node suites pass. Full
  audit compared both ways with batch 8 (none lost); compiled effects of the 25,131 already-automatic cards diffed: none changed.

## Card rules long tail, Phase 14 batch 8 (13 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b118A.js, -b118B.js, -b118C.js). Whole catalog: **25,032 → 25,131 automatic**
(+99 newly automatic, every one's compiled effects read; none lost). New: d20 results tables now run (Swarming Goblins, Hoarding
Ogre, Component Pouch, Chaos Channeler, Lightfoot Rogue, Nothic, Herald of Hadar, Recruitment Drive, Farideh's Fireball, Mathise …:
14 of the cards batch 7 sent back); Devoid/Changeling spells whose first line blocked the read (Slip Through Space, Oblivion
Strike, Crib Swap …); "you create …" tokens; Heartwood tokens; "for each opponent who can't" after a discard; "If you don't / If you
can't" after a mill pick or an optional sacrifice/discard; "Otherwise, …" (Pippin's Bravery); "the damage can't be prevented";
"exile the top card of each player's library" with a play permission (Lidless Gaze, Mezzio Mugger, Stolen Strategy); "tap enchanted
creature and remove all counters from it"; "exile this creature and target creature … that's attacking you"; "prevent all damage
dealt by creatures"; "mills half their library"; goad a player's creatures; Voice of Resurgence tokens; Hellrider; Bone Miser /
Waste Not "noncreature, nonland" discard triggers.
Fixes to cards already automatic: "Create a Blood token" / "Map token" made tokens with no ability; "land creature tokens"
(Awaken the Woods, Staff of Titania, Verdant Kraken) were named "land" and had no Land type or mana; "exile target card from a
graveyard. You may play that card" granted no permission.
- **Tests** (cloud): new tests/node/b125.mjs 43/43, b126.mjs 77/77, b127.mjs 30/30, b118 36/36; all other node suites pass. Full
  audit compared both ways with batch 7 (none lost); compiled effects of the 25,032 already-automatic cards diffed: 12 changed (Blood
  tokens, now fixed; Treasure tokens drop a redundant "untapped" flag).

## Card rules long tail, Phase 14 batch 7 (13 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel (src/engine/effects-b117A.js, -b117B.js, -b117C.js); casting.js joined the allowance (owner yes 13 Dec,
idea anymanacast). Whole catalog: **24,940 → 25,032 automatic** (+113 newly automatic, every one's compiled effects read; 21 sent
back to by hand: Comet and 20 older d20 cards whose results table was never read: Swarming Goblins, Delina, Treasure Chest …).
New: "mana of any type can be spent to cast that spell" (Hostage Taker, Court of Locthwain, Daxos, Reno and Rude, Laughing Jasper
Flint, Hurl Through Hell, Shadow of the Enemy); recruit; Mayhem; mass wipes with qualifiers (Crux of Fate, Force of Despair, Urza's
Ruinous Blast, Desynchronization, Whelming Wave, Winds of Rath); "each other player draws"; "double the power"; Fell the Mighty;
Mutation spells; per-opponent taps (Hammers of Moradin, Hapatra, Juvenile Mist Dragon); "scry N, then reveal the top card"
(Thrasios, Interpret the Signs, Track Down); die rolls with "equal to the result"; "choose an opponent … the difference" (Sandstone
Oracle); nonbasic-land damage (Molten Rain); triggers that never fired: phases in/out, enchanted-or-equipped attackers, permanents
put into a graveyard, creatures exiled, attacks while you're the monarch, 5+ damage to a player; Threshold/Delirium/Descend
statics (Cephalid Inkmage, Patchwork Beastie, Dusk Feaster, Proft) and plain colour anthems (Divine Sacrament, Crusade).
Fixes to cards already automatic: about 40 "attacks alone" triggers fired on every attack (Rogue Kavu, Battlegrace Angel, Rafiq);
"reveal the top card … its mana value" read 0; "Whenever you roll a 1 or 2" fired only on a 1 and added no counters.
- **Tests** (cloud): new tests/node/b122.mjs 75/75, b123.mjs 69/69, b124.mjs 77/77, b118 34/34; all other node suites pass, soak 40
  x5 0 problems. Full audit compared both ways with batch 6 (only the 21 dice cards lost); compiled effects of the 24,940 already-
  automatic cards diffed: 17 changed ("create that many" reads the trigger's amount the same way as before).

## Card rules long tail, Phase 14 batch 6 (13 Dec, branch claude/project-thread-049nky, not live)

Three agents in parallel again (src/engine/effects-b116A.js, -b116B.js, -b116C.js). Whole catalog: **24,816 → 24,940 automatic**
(+131 newly automatic, every one's compiled effects read; 7 Max speed cards sent back to by hand: their "Max speed — …" abilities ran
at any speed). New: Role tokens (Monster, Royal, Sorcerer, Young Hero); "that player adds {G}{G}" / draws additional / discards their
hand (Vineyards, Curse of Obsession); damage to the player or planeswalker that creature attacks (Raid Bombardment); "double its power
and toughness"; "can't be blocked by creatures with power N or less"; Reinforce N; "counter that spell or ability" (Glyph Keeper,
Frost Titan); excess-damage life; "life you gained this turn"; graveyard-return lines of instants and sorceries read as triggers;
"copy it for each time you've cast your commander" (Fury Storm); "N damage to you unless you pay" (Force of Nature); "that much damage
to that creature's controller" (Repercussion); Vehicles become creatures; triggers that never fired: eminence (Edgar Markov), clash,
opponent shuffles, energy gained, saddles/crews, dies variants (Luminous Broodmoth), counters a spell, completes a dungeon, evolves,
opponent activates a non-mana ability, play from exile, Ring tempts / proliferate, outlaw spells, becomes the monarch; Max speed
self-statics and speed tracking; Threshold/Delirium tribal anthems.
Review fixes: "unless its controller pays" after becoming a target now asks whoever targeted (Frost Titan, Diffusion Sliver); "it /
that creature doesn't untap" in a trigger with no target did nothing (Apes of Rath, Wall of Frost, Queen of Ice, Lead Golem and 5
more, all already automatic) and now applies to the attacker / blocked / damaged creature; "an additional +1/+1" Threshold anthems
stay by hand (Divine Sacrament).
- **Tests** (cloud): new tests/node/b119.mjs 64/64, b120.mjs 51/51, b121.mjs 93/93, b118 29/29; all other node suites pass, soak 40 x3
  0 problems. Full audit compared both ways with batch 5 (only the 7 Max speed cards lost); compiled effects of the 24,816 already-
  automatic cards diffed: 9 changed, all the "doesn't untap" fix.

## Cross-save sync streamlined (13 Dec, branch claude/project-thread-naorgq, for 1.0.2)

No card automation change. Owner 13 Dec: "Streamline it with online updates when the app is opened and saves when the app is
closed"; on joining an account he chose "Combine both automatically". One sync step (src/app/online-profile.js syncNow) runs
when the app opens or comes back after 30 s away, when it is put away or closed (visibilitychange + pagehide, which iPhone and
iPad home-screen apps fire instead of unload), when it is back online, and every minute while open; the Deck Builder page pulls
on open and on return too (deck/ui/cards.js syncDeckPage, takeSynced). When both devices changed, the two saves are combined
piece by piece against the last synced copy (new src/app/sync-merge.js; base kept in IndexedDB 'cc.sync.base'): decks,
collection, buy list and playmats take the newer edit, deletions carry over, games/wins/awards add both devices' new games,
history joins by game. A backup copy of the device's profile is kept before any combine. The "Which profile to keep?" question is
gone; signing in on a device with its own profile combines it with the account's and the notice offers Undo (toast action).
Settings → Account shows a status line ("Saved to your account 2 min ago", "Offline: saves when you are back online") and a
Sync now button. No server change. Tests: tests/node/sync.mjs (23), accounts_ui.py rewritten for combine (57/57), online_ui.py.

## Phase 15 phone game board and Table Tracker (12 Dec, branch claude/project-thread-nws3pa, not live; for the next update)

No card automation change. Owner 12 Dec: play-side fixes go ahead. Game board on phones (board-layout.js PHONE): the four zone keys
share two equal 51.5-unit rows (36 px from the iPhone SE 3rd gen up; Tokens was 23 px), the status light takes the empty chassis
right of the die, the coach line's target runs down to the hand (lines stay on the bar, game-board.css). Table Tracker on phones
held sideways (skin-routes.css section 11, tracker.js): the log column becomes a panel opened by a new Log key in the footer
(Ask the Judge, Card ID, log, Clear Log), footer keys read Players / Decks / Stats / Reset, the header title plate is centred (Undo
used to cover it on an iPhone 15 Pro), and up to 4 player cards use three 36 px rows: name | life, tax, counters (one line, tap
opens the sheet) | mana pool, tracked cards. Device suite 679/679; only the 4-inch iPhone SE's board and tracker keys are set aside
(KNOWN in devices_ui.py). Its side-band check now models the Dynamic Island and rounded corners instead of the whole strip.
Owner 13 Dec: board-layout.js, tracker.js, game-board.css, tests/tracker_test.py, tests/tracker_net_ui.py added to V4/freeze-check.sh.

## Card rules long tail, Phase 14 batch 5 (13 Dec, branch claude/project-thread-049nky, not live)

Owner, 12 Dec 20:44 UTC: "Finish all the work including card work" / "You can batch out multiple agents on card work" (no check-in
between batches now). Three agents in parallel, each in its own file (src/engine/effects-b115A.js, -b115B.js, -b115C.js).
Whole catalog (same 32,309 cards): **24,634 → 24,816 automatic** (+200 newly automatic, every one's compiled effects read; 18 sent back
to by hand: 6 of the new ones and 12 that were already automatic and turned out to be misreads). New: energy and ticket counters;
"that player / defending player / target opponent exiles the top N"; "deals damage equal to its power to each other creature";
"target unblocked attacking creature becomes blocked"; "add that much {G}"; mass and chosen moves ("target opponent exiles a creature
they control": that player chooses); "tap … unless its controller pays"; colour-pair targets; damage shields with limits; "counter
it unless its controller pays"; triggers that never fired before: one or more creatures attack (a player), a player attacks you,
loyalty abilities, dilemmas, Equipment/Aura attached and unattached, cards milled / put into a graveyard from anywhere, surveil,
counters put on a creature; subject lists with an Oxford comma.
Review fixes: tokens "with flying for each …" made one token (Hangarback Walker, Twitching Doll, Assemble the Legion, Crowded Crypt,
Spider Spawning, Ordered Migration, Wingmantle Chaplain): now one per count, keywords kept. "It"/"that creature" after counters are put
on a creature is that creature (Kros, plan counters); "equipped creature blocks or becomes blocked by …, … that creature" is the other
creature (Wooden Stake); a loyalty-ability trigger can copy the ability (Rowan's Talent); "return that card to its owner's hand" from
the graveyard after it died (Ares); Neheb's "add that much {R}" adds the discarded count. Back to by hand: the Sieges and Battle of
Hoover Dam (the chosen mode isn't tracked), Edric / Synapse Sliver ("its controller" is the attacker's), Claim the Kingdom, Feather,
Gremlin Infestation, Phyrexian Swarmlord and Bat Colony (token count can't be read).
- **Tests** (cloud): new tests/node/b115.mjs 23/23, b116.mjs 130/130, b117.mjs 86/86, b118.mjs 25/25; b114 121/121, b113 168/168,
  catalog 739/739, mechanics 102/102, game 282/282, practice 25/25, smoke 6/6, tracker 20/20, rules-server 27/27, rewards pass, soak
  40 x3 0 problems. Full audit compared both ways with batch 4 (only the 18 sent back lost).

## Card rules long tail, Phase 14 batch 4 (9 Dec, branch claude/project-thread-049nky, not live)

Owner, 9 Dec 10:12 UTC: "Yes" (batch 4).
Whole catalog (same 32,309 cards): **24,591 → 24,634 automatic** (+43 newly automatic, every one's compiled effects read; no misreads
found, none lost). New: "goad each creature that player controls" (Komainu Battle Armor, Marisi); "return target creature card … tapped
and attacking" (Yore-Tiller Nephilim); God-Eternals "third from the top"; "3 minus the number of cards in their hand" (Wheel of Torture,
Rackling, Storm World); "creatures you control with counters on them" (Tyrant Guard, Chocobo Knights); named legendary tokens in lower
case or two colours (Dark Depths, Marit Lage's Slumber, Tolsimir, Rinoa); Jace, the Living Guildpact / Temporal Cascade shuffles with
no draw; "You draw two cards, lose 2 life, then …" (Funeral Rites, Pointed Discussion); "Attach this Aura to target creature" (Stasis
Cell); combat: blockers get -1/-1 (Plague Wight), damage to the player or planeswalker it's attacking (Scorch Spitter), to each
creature defending player controls (Lord of Shatterskull Pass), "each other attacking creature" (Renegade Warlord); graveyard sweeps
(Barishi, Zombie Mob, Kaya's Guile); "destroy this … at the beginning of the next end step" (Crazed Armodon); "… and N damage to
itself" (Reckless Embermage).
- **Tests** (cloud): tests/node/b114.mjs 121/121, catalog 739/739, mechanics 102/102, game 282/282, b113 168/168, practice 25/25,
  smoke 6/6, tracker 20/20, rules-server 27/27, rewards pass, soak 40 x3 0 problems. Full audit compared both ways with batch 3 (none
  lost); compiled effects of all 24,591 already-automatic cards diffed against batch 3: no changes.

## Card rules long tail, Phase 14 batch 3 (9 Dec, branch claude/project-thread-049nky, not live)

Owner, 9 Dec 03:30 UTC: "Go for batch 3".
Whole catalog (same 32,309 cards): **24,540 → 24,591 automatic** (+51 newly automatic, every one's compiled effects read; Ib Halfheart
went back to by hand, Kenessos and Virtue of Courage / Thor were fixed before counting). Still one-off wordings, so the batch is small.
New: dig picks limited by power ("a creature card with power 2 or less from among them": Militia Bugler, Living Phone, Mayael);
"If you don't put the card into your hand, you may put it into your graveyard" (Archghoul of Thraben, Territory Culler, The Biblioplex);
"If you don't put the card onto the battlefield, put it into your hand / you may put it on the bottom" (Risen Reef, Parcelbeast,
Kenessos, Lantern of Revealing; Bucolic Ranch and Cabaretti Ascendancy now let the card stay on top as written); "(you may) exile that
many cards from the top of your library" (Dream Pillager, Virtue of Courage, Thor, Feldon); "move a +1/+1 counter from … onto …"
(Explorer's Cache, Weapon Rack, Arcbound Fiend, Steel Dromedary); Dragon Auras returning from the graveyard attached to the creature
(Dragon Wings/Breath/Fangs/Scales/Shadow, Smoke Shroud); "it deals N damage to each creature blocking it" (Battle-Scarred Goblin,
Fire Juggler, Trailblazer's Torch: "equipped creature becomes blocked" now triggers); "return a … card at random from your graveyard"
(Charmbreaker Devils, Haunted Fengraf, Moldgraf Monstrosity, Make a Wish, Tomb Tyrant); Whirlpool Warrior/Rider/Drake; "untap up to
seven lands" (Palinchron, Great Whale). Fixes to cards already automatic: "becomes blocked" fired once per blocker (CR 509.3c: once;
"becomes blocked by a creature" still once per blocker), and dig filters with a ", or" list ("Kraken, Leviathan, Octopus, or Serpent
creature", "artifact, creature, or enchantment") needed every word at once; The Ozolith now asks before moving its counters.
- **Tests** (cloud): tests/node/b114.mjs 104/104, catalog 739/739, mechanics 102/102, game 282/282, b113 168/168, practice 25/25,
  smoke 6/6, tracker 20/20, rules-server 27/27, rewards pass, soak 40 x3 0 problems. Full audit compared both ways with batch 2 (none
  lost); compiled effects of all 24,540 already-automatic cards diffed against batch 2 and read (2 changed, both now as written).

## Card rules long tail, Phase 14 batch 2 (8 Dec, branch claude/project-thread-049nky, not live)

Owner, 8 Dec 19:23 UTC: "Yes" (batch 2), plus the approved idea "that many" re-check (ideas/thatmanycheck).
Whole catalog (same 32,309 cards): **24,500 → 24,540 automatic** (+50 newly automatic, every one's compiled effects read; 10 that
were counted automatic but misread go back to by hand). The remaining long tail is one-off wordings, so this batch is small.
New in `src/engine/effects-b114.js`: play permissions after exiling ("Until end of turn, you may cast that card without paying its
mana cost", "you may cast noncreature spells from among those cards", "until the end of your next turn"), "exiles cards from the top
of their library until they exile a nonland card", "put the rest on the bottom in a random order" (Stolen Goods, Gríma, Chaos Wand,
Narset, Territorial Bruntar …); tap up to N targets + "put a stun counter on each of them"; "investigate that many times", "you and
that player each draw that many cards", "add two mana of different colors / in any combination / of any one color", "put it on
the bottom of its owner's library" (Murderous Rider, The Cauldron of Eternity, Zask). Descend N / Celebration "this creature gets …
as long as …" (combat.js; Basking Capybara, Grand Ball Guest …). "… and mana of any type can be spent" (Hostage Taker, Daxos, Court of
Locthwain) stays by hand: casting.js would need a change outside the Phase 14 allowance.
"That many" re-check of cards already automatic (idea thatmanycheck): "Whenever you discard one or more cards / one or more tokens
enter / one or more creature cards are put into your graveyard" fired once per card with amount 0; now the cards of one action join
the waiting trigger and count (Cryptcaller Chariot, Woodland Champion, Voracious Brood, Rielle; Inti exiles once per discard action).
"Whenever you attack with one or more (legendary) creatures, … that many" counts them (Rabble Rousing, Amazing Alliance). "Remove all
charge counters: it deals that much damage" read 0 (Relic Amulet; Geistflame Reservoir and Ant-Man's "any number of" counters were
not removed at all). "Discard any number of cards, then draw that many" drew 0 (Into the Night, Illuminate History). Back to by hand:
spells, casts, deaths and step triggers that have no amount to read (Foul-Tongue Shriek, Acolyte's Reward, Vengeful Archon, Myr
Incubator, Voracious Bibliophile, Imminent Doom, Reyhan, Valakut Exploration, Tellah) and Don & Leo (two targets read as one).
- **Tests** (cloud): tests/node/b114.mjs 85/85, catalog 731/731, mechanics 102/102, game 282/282, b113 168/168, practice 25/25,
  smoke 6/6, tracker 20/20, rules-server 27/27, rewards pass, soak 40 x3 0 problems. Full audit compared both ways with batch 1;
  compiled effects of all 24,500 already-automatic cards diffed against batch 1 and read (23 changed). freeze-check ok.

## Card rules long tail, Phase 14 batch 1 (8 Dec, branch claude/project-thread-049nky, not live)

Owner, 8 Dec 15:08 UTC: "You can continue the roadmap in small batches" (post-1.0 Phase 14, check-in after each batch).
Whole catalog (Scryfall oracle file of 8 Dec, 32,309 Commander-legal cards): **24,192 → 24,500 automatic** (+311 newly automatic,
every one's compiled effects read; 3 that the old code misread go back to by hand: Honest Work, Enchanted River's Grasp, Tundra Fumarole).
New `src/engine/effects-b114.js`: conditions ("if you don't control a Food", "if this is the second time this ability has resolved
this turn", "if you cycled two or more cards this turn", "if a creature died under an opponent's control this turn", full party,
domain, "A and B" / "A or B" …), "this way" checks and counts read from the effect's own events ("if a land card was milled this way",
"for each creature card milled this way"), "that many" after an earlier instruction, excess damage, "remove all KIND counters",
"… instead" with a pronoun. Triggers that say they work from the command zone or graveyard now do (Oloro, Arahbo, Firemane Angel,
Arclight Phoenix, Vengevine; Oloro still counts as by hand in the audit, which only probes the battlefield).
Older misreads fixed on the way (cards already counted automatic): mana "for each …" that added nothing (Rite of Flame, Jeska's Will,
Neheb, Rousing Refrain, Quintorius Kand), a target that swallowed "and remove …" (Gustcloak creatures, Disharmony, Bhaal's goad),
"that creature" after the only target meaning nothing in a spell (Fatal Push's revolt half, Galvanize, Searing Blaze, Dispatch,
Sazh Katzroy …), "return it to its owner's hand" on the battlefield, "If you do" catching "If you don't", Treasure/Food/Clue
tokens made "that many"/X times lacking their type. Idea posted: ideas/thatmanycheck.
- **Tests** (cloud): tests/node/b114.mjs 47/47 (new; b113 and b114 added to suites.sh), catalog 731/731, mechanics 102/102,
  game 282/282, b113 168/168 (Galvanize moved to b114 on a 4/4), practice 25/25, smoke 6/6, tracker 20/20, rules-server 27/27,
  rewards pass, soak 40 x3 0 problems. Full audit compared both ways with the baseline. freeze-check ok (Phase 14 allowance).

## Phase 15 interface fixes, chunk 6: device suite in the release run (9 Dec, branch claude/project-thread-nws3pa, not live; for 1.0.1)

No card automation change. tools/suites.sh runs tests/devices_ui.py (8 phone/iPad profiles, ~12 min) whenever game or Deck
Builder screens change and prints its result with the other browser suites. The suite reads 679/679: the phone game board's keys,
the Table Tracker's player cards and End Turn's corner overlap are listed in devices_ui.py KNOWN and reported as known items,
not failures, until the owner decides on a bigger phone layout (delete an entry when its fix lands). The Tracker's life number is
no longer compared with the round - / + keys beside it in the even-rows check.

## Phase 15 interface fixes, chunk 5: iPad space (9 Dec, branch claude/project-thread-nws3pa, not live; for 1.0.1)

No card automation change. On an iPad (and windows at least 1000x700) the home screen, mode select, Player setup and Profile grow
past the phone-sized cap (styles/skin-routes.css section 10; home about a quarter bigger). Dialogs keep their size: they already
fill an iPad, and growing them threw off short panels (align_check). The "narrow Deck Builder on a sideways phone" in the audit was the
device suite counting the notch twice (Safari's 734 px viewport plus home-screen insets); tests/devices_ui.py now uses the real
home-screen size for the iPhone 15 Pro (852x393 / 393x852) and the Deck Builder fills the width between the notch areas.
Device suite 660/679: what is left is the dense game board and Table Tracker cards on phones (layout change, owner's call).

## Phase 15 interface fixes, chunk 3: one set of names (8 Dec, branch claude/project-thread-nws3pa, not live; for 1.0.1)

No card automation change. Deck Builder top bar on phones reads My Decks and Buy List, as on the app home (was Decks, Buy;
My Decks takes two lines upright, keys in a row equally tall). Mode select's Guided Play key says Guided Play (was Fully Guided).
Back (screens) and Close (dialogs) already follow one rule; the Deck Builder's arrows go with the look (chunk 4).

## Phase 15 interface fixes, chunk 2: tap sizes (8 Dec, branch claude/project-thread-nws3pa, not live; for 1.0.1)

No card automation change. On touch screens every menu key, row and field on the game side keeps at least 36 px (they shrank
to 24-31 px on phones held sideways; never below their own size, so iPads are unchanged), the Table Tracker's top keys too.
The board's keys, Back, What's new and other small pieces keep their look and reach a 36 px tap area with an invisible margin
(styles/skin-routes.css section 9). Deck Builder: acting chips 32 px plus a 3 px margin, Health line and title key 36 px
(deck/cc-v3-deck.css). tests/devices_ui.py measures the real tap area (scrolls each small key into view and probes 17.5 px
either side; keys under a dialog, inline text links and the rotate gate's covered screen are skipped; chips and the two jewels
are left out of the even-row check). Left for a layout change: the game board's packed keys and the Table Tracker's player
cards on phones. Game UI suites, align_check (0 misses) and Deck Builder UI checks pass.

## Phase 15 interface fixes, chunk 1: layout bugs (8 Dec, branch claude/project-thread-nws3pa, not live; for 1.0.1)

No card automation change. Deck Builder: the top bar fits a 320 px phone upright (thinner key edges, smaller labels; Home no
longer runs into Build) and the deck tabs take a second row instead of running off an iPhone SE held sideways (deck/cc-v3-deck.css).
Game side: dialogs (Settings, Help, Profile tools ...) size themselves inside the notch and home-bar margins (styles/skin-routes.css).
tests/devices_ui.py: iPhone SE (3rd gen) and the first SE added, DEVICES env picks a subset, and four misreads fixed (sticky bars
further down a page, display: contents, overflow-x: clip, folded sections). Layout checks all pass on 8 profiles; tap sizes and
even rows are chunk 2.


## Card search tab with filters (12 Dec, branch claude/project-thread-rkftla, not live)

Owner, 12 Dec: finding cards to add to a deck gets its own tab, "Card search", with filters. New deck/ui/cardsearch.js: one filter
panel for a deck's Card search tab (starts on cards that fit the deck and are not in it yet; + Add / Swap in… on each card) and the
top bar's Card Search screen. Filters: type (any of) + subtype, colors (includes / exactly / within), job (ramp, draw, removal,
wipes, protection, counterspells, tutors), keywords (all of), mechanic, What it does, mana value range, price, rarity, Game
Changers, in my Collection, new cards; sorts add mana value and name; Show more past 60. Test UI-CS-01; UI-B106/B111/UPX/B91/V4-NAV pass.
## Strategy follow-ups on for 1.0, re-cast targets floor (7 Dec, branch claude/project-thread-ej8u4p, not live)

Owner, 7 Dec 10:15 UTC "Both on for 1.0": UP.strat3 1 (idea noaims: commanders still unread without play data; held-out commanders 8.1 -> 8.8 top player cards found) and UP.s2Syn 0.75 (idea scoresubject: the score counts the commander's own card class; Feather 76 -> 82, Zada 73 -> 81). UP.rcMin 6 (generator.js buildPlanG): a deck aimed at the re-cast plan keeps at least six cheap creatures worth replaying; v4reg S02-b reads 8 (was 5), S02-a 9.

## Strategy engine second pass (7 Dec, branch claude/project-thread-ej8u4p, not live, setting ON for 1.0)

UP.strat2 (new deck/engine/strat2.js; switched on by the owner, 7 Dec 05:59 UTC): without play data, a closer reading of the commander's own text. Strategy options its trigger does not set up stop leading (re-cast without returns, "spells" for a one-class cast trigger, blink for non-creature enters), keyword themes are dropped (lifelink, haste), and the class of card the text names counts as a fit (madness for Anje, Auras for Light-Paws, X spells, proliferate). Outside check deck/tools/tests/suite/v4/strat2.js (deck built with the EDHREC page withheld, compared with the page): top-40 player cards found 5.00 -> 7.09 on 79 commanders (better 26, worse 3), 7.13 -> 8.16 on 32 held-out commanders (better 8, worse 0). 32 benchmark decks: the 16 with play data unchanged, mean shown score 83.91 -> 83.97, critical staples kept. precache.json still needs deck/engine/strat2.js (release thread).

## Test Deck against the practice bot (7 Dec, idea testbot, branch claude/project-thread-q582yu, not live; queued for 1.0)

Test Deck now opens Player Setup with seat 2 played by the practice bot, using the deck's first practice-game opponent (a built-in
precon by default). Any Guided Play seat on one device can be switched with "Played by: Practice bot". The bot (src/game/bot.js)
plays its seat on its own (src/app/bot-seat.js), a moment per play; the screen stays with the person (no hand-off cover, bot's
hand hidden, no "Act as" for it); the bot is left out of the profile's player stats. Cards the engine leaves to be resolved by
hand are skipped by the bot, as in the practice games (card long tail not started, owner 7 Dec). Tests: tests/node/practice.mjs
(25/25), tests/bot_ui.py (16/16, phone + iPad, added to suites.sh), v4reg ui.mjs S22-k/S22-r (55 passed).

## Deck Builder roles both ways (28 Nov, branch wt/roles, not live)

UP.roles2 (reading.js roles2Fix): 417 cards change role, mostly draw -192 and protect -92/+30. Approved by the owner, 28 Nov; symmetric draw engines on permanents (Howling Mine, Temple Bell, Nekusar, Dictate of Kruphix ...) keep draw, one-shot wheels and opponent-only draws stay dropped (draw now -167 in the sweep); see deck/tools/readers-report.md.

## Where it stands

- **Live build:** 1.0.0-rebuild.131 = **version 1.0.2** (Deck Builder 1.0.2, build 233). Before: 1.0.0-rebuild.130 = version 1.0.1 (Deck Builder 1.0.1, build 232); before that: 1.0.0-rebuild.129 = version 1.0 (Deck Builder 1.0.0, build 231)
- **Top 1,000:** 1,000 run by themselves (all done).
- **Whole catalog:** 28,202 of 32,309 (about 87%; Scryfall oracle file of 8 Dec 2026; Phase 14 batch 69, live in 1.0.16); batches 70-80 (live in 1.0.42) and 81-82 (30 Dec, branch) add about 935 more (audit r51: batches 70-73 make 28,473). Before: 22,630 of 32,300 (build 103, long-tail batch 2).
  Build 101: 21,958. About 9,670 still need something done by hand, each wording now covering only a
  handful of cards. Of the 272 cards batch 1 sent back to "by hand" for being misread, 178 now run correctly; 94 remain.
- **Status: active** (owner, 13 Nov): order of work in `ROADMAP.md`. Build 52 fixed the
  Deck Builder on iPad so the app is usable meanwhile. The open items are in "Paused: not finished" below.

## Paused: not finished

The complete roadmap of every open change across the app is `ROADMAP.md`.

1. **The card long tail:** 23,358 of 32,300 run by themselves (build 111). Work in batches of 500 newly automated cards,
   and check in with the owner after each batch.
2. **Profile sync:** the Deck Builder sends its edits when a deck is closed (build 54) and when the app is put away (build 59).
   A device that declines "Continue your game?" keeps its own game and uploads it next time it
   changes. Not yet checked on two real devices.
3. **Needs the owner's devices:** the Deck Builder iPad fix (portrait, landscape, as a home-screen app), QR pairing over a
   hotspot, offline after the first launch, hosted rooms between devices.
4. **iOS app:** on hold (owner, 1 Nov: "We don't want to develop for iOS yet").


## Known limits

- Moraug, Kardur, copied lands, Dredge for other players' draws and Echo/Cumulative upkeep action costs: done (build 68);
  costs that need a choice (build 79); costs an opponent takes part in (build 86).
- Still by hand: Banding, Haunt, Assist, Forecast, Clockspinning, Herald of Leshrac's upkeep, and most of the long tail.

## Log

### Build 131 = Version 1.0.2 — 13 Dec 2026 (app 1.0.0-rebuild.131; Deck Builder 1.0.2, build 233): everything finished since 1.0.1, shipped together (owner, 13 Dec 03:27Z: "Ship it all together so it can be tested together"; 08:24Z "It should all ship together as one release")
- Deck Builder redesign (PR 5, claude/project-thread-tu7sw1) with the owner's 13 Dec asks: per-card Review tab stays removed; Stay on theme has 5 notches (Best overall, Lean on theme, Creatures on theme, Mostly on theme, On theme) and steers builds and upgrades (staples, lands and health fixes may come from outside the theme); empty slots show on the Upgrades tab with 3+ options each; the left Build panel only generates or regenerates; emerging game plan alert (lean into it or cut off-plan cards).
- 1.0.2 optimize (claude/project-thread-dc8j2u): service worker cache-first, smaller install (12.8 -> 8.3 MB, WebP images), always-on settings folded in; Phase 15 board and Table Tracker fixes.
- Mechanics, combos and sets (claude/project-thread-oai9zi): up to five mechanics, combo steering, set chips and drop-down; combos Wanted by default.
- Bold Apex decks (claude/project-thread-pxm91t): label fixes (UP.labFix on), Deck shape sliders, Apex plan function (planfit.js).
- Cross-save sync (open pulls, close saves, combine on sign-in).
- Phase 14 card rules batches 5-7 (claude/project-thread-049nky): 24,634 -> 25,032 automatic of 32,309. casting.js pays coloured symbols as generic with an any-mana permission.
- Shown version kept in one place (ideas/versionlabel: release.sh writes SHOWN_VERSION, boot.js reads window.VERSION, tools/versioncheck.sh in build.sh); the 298 MB visual-handoff zips left the repo (ideas/repozips; copies in the project files).
- Full-run fixes (179ee18): ? buttons and Upgrade sliders 36 px; plan-facts.js rebuilt; a chosen alternative keeps its Upgrades row at every theme level; decks from before the slider start at Lean on theme; the old Generate window unlocks Generate after loading play data; test fixes (UI-V4-CART-01 sample decks, UI-PLAN-04 renamed from a duplicate UI-PLAN-02).
- **Tests** (one full run on cf02678, suites.sh): node suites all pass, soak 40 x3 0 problems; align_check ok, game_ui 42/42, flows_ui 33/34 (known), bot_ui 16/16, mats_ui 32/32, net_ui 30/30, online_ui 44/44, accounts_ui 57/57, offline_ui 5/5, pair_ui 5/5, challenge_ui 13/13, tracker_test 41/41, tracker_net_ui 44/44; Deck Builder accept 39/0, semantics 61/2 (known), cisweep 0, edge throws 0, UI 160/6 -> all 6 fixed or passing alone (UI-ASYNC-01 known flake); devices_ui 654/679 -> 679/679 after the tap-size fix. Gate on 179ee18 PASS (engine 63/0, gameplay 7/0, UI 62/0). Playtest: Atraxa Apex, Edgar Markov Mid On theme, Korvold Budget, Captain America Best overall: 99 cards, Sol Ring kept, no health problems, under tier caps, every deck tab opens, no page errors.

### Build 130 = Version 1.0.1 — 12 Dec 2026 (app 1.0.0-rebuild.130; Deck Builder 1.0.1, build 232): everything finished since 1.0 (owner, 12 Dec: "Everything completed should be live")
- Card search tab in each deck with filters, same panel on the top-bar Card Search (branch claude/project-thread-rkftla, 6098139).
- Phase 15 interface chunks 1-6 (claude/project-thread-nws3pa, 3edfce7): small-phone/notch layout fixes, 36 px tap targets, one set of names, Title Case (option B), roomier iPad menus, device suite in the release run.
- Phase 14 card rules batches 1-4 (claude/project-thread-049nky, 9cb105c): 24,192 -> 24,634 automatic of 32,309.
- Every screen shows "1.0.1" (SHOWN_VERSION; Deck Builder label in deck/ui/boot.js). What's new entry for 1.0.1. plan-facts.js regenerated by build.sh.
- UI-B126-01 now ignores the Card search tab when checking that Build stats sits between Decklist and Upgrades.
- **Tests** (one full run, suites.sh): node game 282, mechanics 102, smoke 6, catalog 739, tracker 20, practice 25, rules-server 27, b113 168, b114 121 all pass, rewards pass, soak 40 x3 0 problems; align_check 0 misaligned; game_ui 42/42, bot_ui 16/16, mats_ui 32/32, net_ui 30/30, accounts_ui 56/56, offline_ui 5/5, pair_ui 5/5, challenge_ui 13/13, tracker_net_ui 44/44; devices_ui 679/679 (107 known items); Deck Builder accept 39/0 both ways, scheck bad 0, cisweep 0, edge throws 0, UI 158/2 -> UI-B126-01 fixed (passes with UI-CS-01). Same on live 1.0 (not caused by this build): flows_ui 32/34, online_ui 40/41, tracker_test 40/41 (cloud proxy 502s), semantics 61/2, UI-B123-01.

### Build 129 = Version 1.0 — 7 Dec 2026 (app 1.0.0-rebuild.129; Deck Builder 1.0.0, build 231): the V4 Deck Builder (owner 6 Dec: "When the current work is done every version of the app should say 1.0"; 6 Dec 23:45: hold 129 until 1.0)
- Every screen shows "1.0" (home footer, game Settings, Deck Builder); build numbers stay internal (owner 7 Dec 00:32).
- Strategy engine: ledger, strategy options, second pass (UP.strat2), third pass (strat3), score subject (s2Syn), re-cast floor (rcMin 6).
- Phase 05 Guided and Apex generation: priority sliders (gPrio), bracket rule, Combos Wanted, colour emphasis, Apex search judged by quick test games (engine/judge.js).
- Healthy generated decks (owner 7 Dec: "never generate any deck with a health problem"): health finish (UP.hFin), mana base for 4-5 colours, budget polish after it (UP.polishHF; owner 13:41 "Turn it on") that keeps the deck's total budget. A total budget holds at Mid too ("Fix as proposed").
- Versions tab (Budget/Mid/Apex), cheaper picks, cheapest-first health fixes; Improve existing decks; Collection side; Phase 11 simplification; Test Deck against the practice bot (gameplay unfrozen for it, 7 Dec 03:04); landfall bounce lands (lfRep, sgInc2); staples guards (stapleguard2, sgW 0.2); deck score by card quality (synQ).
- Fixes from the final run: History Restore (verAct), Versions tab after Upgrades, background builder gets card strength data (worker decks now match page builds), page timers wait while generating; accept OPT-03 test reads its deck with the play data loaded.
- Tests: full run 7 Dec 11:37 on 741a7c2 (regression gate 63/63, gameplay 7/7, screens 62/62; game Node suites all pass; soak 3x40 games, 0 problems; browser suites 10/13 in full, game_ui 40/42, flows_ui 31/34 and bot_ui 14/16 only on cloud-only causes: proxy console errors, blocked card catalog, also on live 128). Fixes rechecked: Deck Builder UI 8/0 on the failing ids, accept 39/0 and edh 39/0, health 24/24 healthy, final branch gate on 6136324 PASS (engine 63/0, gameplay 7/0, ui 62/0).

### Build 128 — 6 Dec 2026 (app 1.0.0-rebuild.128; Deck Builder 0.9.85, build 230): V4 batch (owner, 22:59: "push a build with everything that is done if it is safe to do so")
- **Test Deck** (Phase 12): button on a saved deck's bar starts a practice game through cc.return / player-setup (no game edits).
- **Universe data** (Phase 08 data): deck/data/universes.json, engine/universes.js; default theme = narrowest universe with its own set (owner).
- **Deck Architect** (Phase 04, up to da58e8c): contract v2, hard rules, budgets at every level, realistic budgets, usual creature count under type rules, universe rules, recipe engine; screen behind UP.arch (off), profile v2 (presets).
- **Deck Review, Confirm & Save, Refill to 100** (Phases 06-07) with the Unfinished tile; **printing chips**, Buy List exact printings and price-jump flags (Phase 08/09); **What's new** sheet on the home screen (whatsnew/; not shown to test set-ups or on first launch).
- Deck bar: shorter saved note so the iPad Build panel fits with the Test Deck button.
- **Tests** (cloud): freeze-check ok; Deck Builder engine lines identical to Build 127 (bench, semantics 61/2, claims 126, accept 39 x2, scheck bad 0, cisweep 0, edge 0, genstrong, tourney); UI 155/158 in the parallel run, the 3 failures (UI-B146-02, UI-PLAN-03, UI-ASYNC-01) pass alone, as does UI-B133-01; v4 contract 28, buylist 15, review 26, architect 16, recipe 6, budget 2, universes 29, printchips 17, pricewatch 11, spiderman 1 + 3 known gaps, whatsnew-ui pass; v4reg 36 pass / 0 fail; game node suites + soak 40 x3 0 problems; browser suites match Build 127 (game_ui 40/42, flows_ui 32/34 = proxy console errors only; align 0 misaligned, net 30, online 41, accounts 56, offline 5, challenge 13, tracker 41, tracker_net 44, mats 32, pair 5).

### Build 127 — 6 Dec 2026 (app 1.0.0-rebuild.127; Deck Builder 0.9.84, build 229): deck-first home screen
- **Home screen** (owner, 6 Dec: "the landing page should reuse all of our assets BUT it should be restructure to feature deck building as the primary function"; layout "looks good"): Build a Deck and My Decks jewels first, then Collection / Card Search / Buy List, then Play Game, Continue Game, Profile, Settings, Help. `src/ui/screens/landing.js` + new `styles/home.css` (the only freeze-check exceptions); Deck Builder deep link 'deck'; home.css added to precache.
- **Tests** (cloud, suites.sh): freeze-check ok; game 282, mechanics 102, smoke 6, rewards, catalog 731, tracker 20, practice 20, rules-server 27, soak 40 x3 0 problems; align_check 0 misaligned; mats 32, net 30, online 41, accounts 56, offline 5, pair 5, challenge 13, tracker_test 41, tracker_net 44; game_ui 40/42 and flows_ui 32/34 (only "no console errors": the cloud proxy blocks an external request; same 40/42 and 32/34 on Build 126); Deck Builder engine lines identical to Build 126; UI 157/158 (UI-PLAN-03 passes alone).

### Build 126 — 6 Dec 2026 (app 1.0.0-rebuild.126; Deck Builder 0.9.83, build 228): Buy List exports, two generator fixes
- **Buy List** (owner, 6 Dec: "label it Compare Options … Add a separate Export Confirmed Purchases option for TCGplayer Mass Entry"): `cartOf` (engine/contract.js) exports only confirmed buy-list cards, adds copies across the ticked decks and subtracts owned copies once, writes `N Name [SET] number`, flags printings it cannot pin (promo sets, special numbers, foil, unknown set code). The grouped list is now Compare Options. The card window's chosen printing keeps set code and number.
- **Generator fixes** (owner, 6 Dec: fix all the bugs found by the regression scenarios; regression thread): strFinish adds basics only in the deck's colours; dismissed cards stay out of the stand-in pool.
- **Tests** (owner's PC, ca5c5b9): freeze-check ok; v4/buylist 15/0 (owner's acceptance test), v4/contract 14/0, v4reg 34 pass / 0 fail / 9 gaps, v4reg gameplay 7/0; check.sh engine lines identical except genstrong interaction 12.2→12.1, mv 3.35→3.34, cisweep 4802→4804 cards checked (0 outside); UI 157/158 in check.sh and 156/158 in ui-par (UI-B133-01 Windows-only iPad fit, UI-B146-02 flaky under load, passes alone); UI-V4-CART-01 pass.

### Build 125 — 6 Dec 2026 (app 1.0.0-rebuild.125; Deck Builder 0.9.82, build 227): V4 Phase 02, first batch
- **V4** (owner, 6 Dec: V4 Master Development Directive; "Yes yes yes" to the audit and Phase 02 workload): Deck Builder first, gameplay frozen. `rebuild/V4/` holds the master docs (STATUS, ROADMAP, DECISIONS, FEATURES) and `freeze-check.sh` (fails if any gameplay file differs from branch `v4-baseline`, except release stamps).
- **Profile versions:** `deck/engine/contract.js` migrateProfile (v1 adds `profile.drafts`), run on load, on adopting another save and on restore; decks untouched. **Build contract reader** `contractOf(d)` (read only, nothing uses it yet).
- **Generated decks are proposals:** no auto-save on swap or Regenerate; opening another new deck parks the unsaved one (up to 12); the Decks page lists every unsaved deck with Keep editing / Save deck / Discard.
- **Tests** (owner's PC, 6 Dec, branch vs v4-baseline): freeze-check ok; game 282, mechanics 102, catalog 731, smoke 6, tracker 20, practice 20, b113 169, rewards 56, soak 40 x3 0 problems; game_ui 42, flows_ui 34, tracker_test 41, net_ui 30, offline_ui 5, pair_ui 5; Deck Builder engine lines identical to baseline (bench, semantics 61/2, claims 126, accept 39 x2, scheck bad 0, cisweep 0, edge 0, genstrong 0.422, tourney 59%); UI 155/157 (UI-B123-01 flaky, passes alone; UI-B133-01 iPad fit 735 vs 717 px fails on Windows on the baseline too); v4/contract 14/0; v4/spiderman 1 pass + 3 known gaps; UI-V4-DRAFT-01 and UI-FIX-01 pass.

### Monster Siege test page — 15 Nov 2026

- Final encounter holds both characters and the existing speech bubble on the damaged battlefield until tapped or restarted. Reload restores that finished scene.

- The hero’s final quip stays as a dismissible note over the restored battlefield. Refreshing the test page keeps the note, and starting a new encounter clears it.

- Marsh Stalker and Frost Drake walk on four limbs, Ember Raptor stays bipedal, Ironback walks on its knuckles, Slag Orc stands upright, and Gutter Troll takes a longer hunched stride. Reptiles open with a bite and an articulated tail swipe. The ogre, orc and troll open with a punch and a kick. Dorsal plates and side armor attach to the underlying torso or tail joints.

- Attack-specific keyframes add windup, weight transfer, contact and follow-through to smash, claw, bite, stomp and throw. The elbow and wrist use fixed bone lengths, including climbing and hero combat. Weapons and grabbed panels stay aligned with the solved wrists.

- Climbing knees and ankles keep fixed bone lengths and feet brace below the ledge. Climbing starts after all nine bottom targets break. Smash, bite and stomp break targets at contact, and elevated assets can be smashed, bitten or thrown.

- The separate /test preview uses articulated WebGL meshes for six monsters and three heroes on the Commander Companion battlefield. Climb contacts, carried panels, projectile impacts, and multi-hit fights use continuous motion. A software renderer draws the same moving meshes on browsers without WebGL.
- Validated 18 pairings, planted grips, panel attachment through release, full destruction, and start, pause, resume and wake. Production idle integration is still pending.

### Build 124 — 28 Nov 2026 (app 1.0.0-rebuild.124; Deck Builder 0.9.81, build 226): Deck Builder optimised
- **Optimisation** (owner, 28 Nov: "yes"; no result-changing speed-ups, owner: "keep as is"): equivalence harness (deck/tools/opt-equiv.js, 21 tasks) identical to Build 123 after every change. Packages: A practice games (simulate0/practiceGames merged, cached paired keys); B lazy qShow (snapshot at evaluation time), chain weights per card, chains read once per deck; C roleNeeds cache per UP.rdef, folded always-on flags; D baseScore memo, dead branches and 4 unused functions removed; E 27 unread UP keys removed. Result: harness CPU 556 s -> 364 s (-35%), ~370 source lines fewer; plan and result in deck/tools/OPT_PLAN.md.
- **Tests:** every number identical to Build 123 (bench test 0.191/0.191/0.156, holdout 0.198/0.254/0.219; semantics 61/2, claims 126, accept 39 x2, scheck bad 0 (20.7 s, was 45.8 s), cisweep 0, edge 0, tourney 59/58%, genstrong 0.422/0.76); UI 155/156 (UI-TAB-01 flaky, passes alone). Deck Builder check run 2131 s -> 1269 s. Only Deck Builder files changed.

### Build 123 — 28 Nov 2026 (app 1.0.0-rebuild.123; Deck Builder 0.9.80, build 225): same-shuffle practice games, one deck score, device-check fixes
- **Same-shuffle practice games** (UP.paired, owner approved 28 Nov): a swapped deck replays the same keyed shuffles, so "+x power" reflects the card (chip vs re-measure rms 0.14 -> 0.08). Every kept non-land pick is re-checked on its own games and dropped if it doesn't raise the score (owner: "Keep, speed up later"); batched on helper cores, skips picks >= UP.confMax 0.5. scheck bad 2 -> 0. Practice games screen uses the same shuffles.
- **One deck score:** Analyze this build uses the shared evaluation (was 69 vs 80 in Build stats). Generate choices (price level, mode) are remembered after a reload; first time on a device: Theme first.
- **Device-check fixes** (emulated pass, owner 28 Nov: no waiting on the owner for QA): plate titles fit on iPhone 15 landscape; Setup check / Player setup incomplete use the skinned prompt; card window titles stay in the plate; table-rules Mulligan text in full; tapping the power bar opens its details pop-up.
- **Tests:** bench agreement@5 unchanged (test 0.191/0.191/0.156, holdout 0.198/0.254/0.219); semantics 61/2, claims 126, accept 39 x2, scheck bad 0, cisweep 0, edge 0, tourney 59/58%, genstrong 0.422/0.76; UI 155/156 (UI-TAB-01 flaky, passes alone 2/2); every browser suite passed, align_check 0 misaligned.

### Build 122 — 28 Nov 2026 (app 1.0.0-rebuild.122; Deck Builder 0.9.79, build 224): agreement fix, card roles fix
- **Agreement** (owner, 28 Nov: "Can we make this better and agree more while following the rules?"): UP.agPop 3, each commander's 3 most-played cards join every slot's bar shortlist; no one-measure rule bent. Near-tie and Mid/Budget popularity rules tried and dropped (worse on test).
- **Card roles** (owner, 28 Nov, option B after the reader comparison, roadmap 5.0): UP.roles2, 417 cards' Deck Builder roles corrected (wheels, opponent draws and casting from graveyard/exile no longer draw; divided damage is removal, not a wipe; player-only damage not removal; self-only protection dropped; transmute/typecycling not tutors; non-X removal and group hexproof added). Owner: symmetric draw engines (Howling Mine, Temple Bell, Nekusar …, 25 cards) still count as draw.
- **Tests:** bench agreement@5 A/M/B test 0.171/0.185/0.152 -> 0.191/0.191/0.156, tuneall 0.117/0.147/0.127 -> 0.117/0.144/0.129, holdout 0.196/0.247/0.222 -> 0.198/0.254/0.219; semantics 61/2, claims 128 -> 126, accept 39 x2, scheck bad 2, cisweep 0, edge 0, tourney 60/58%, genstrong 0.423 -> 0.421; UI 155/156 (UI-TAB-01 flaky, passes alone 2/2). Only Deck Builder files changed, so no game-app suites were due.

### Build 121 — 23 Nov 2026 (app 1.0.0-rebuild.121; Deck Builder 0.9.78, build 223): one power measure, swap fix, lands helper, smarter score, rules batch 7
- **One measure** (owner, 23 Nov: "any time I see the word power it should be referring to the deck's overall power on a unified scale"): every "+x power" is the real change to the power bar (UP.oneM 1); the bar's benchmark is fixed until Regenerate (UP.fixRef 1); the reference builds use the same measure, so the bar tops out at 100 (UP.oneRef 1); tiers: Apex picks its biggest bar gain, Mid/Budget keep their picks lifted by a cheaper card that gains more, so Apex >= Mid >= Budget on every row (UP.oneBest 3, owner's "(b) for Apex only"). "Raw power" filter renamed "Strongest cards".
- **Swaps keep the upgrade list** (owner report): card pop-up, Fix menus, I don't have this card, price-capped list and Make every swap no longer regenerate the list; Replaced / In your deck chips kept.
- **Lands helper** (owner report): several complete fixes (basics split by colour, ramp from the commander's set first, a mix), each naming the cards to pull; ramp counts at the land formula's 0.32; every Fix swap row offers "Or pull instead".
- **Smarter score 6.1** (approved): power floor, mana speed, cost of an answer (UP.sPow 0.7, sSpd 0.2, sInt 0.1), score and shown power only. 7f.5 and 7f.3 closed after the audit.
- **Rules batch 7:** "If X, …" conditional riders (effects-b113.js): 315 newly automatic, 148 verified by behaviour tests, 0 regressions, 6 misreads fixed. Card work then paused by the owner (23 Nov) until the system is fixed. Ledger tools in tools/longtail (ledger.mjs). Forge-derived trigger test removed from the repo (owner: Forge offline only).
- **Tests:** UI 155/156 (UI-TAB-01 flaky, 3/3 alone); semantics 61/2, claims 128, accept 39 x2, scheck bad 2, cisweep 0, edge throws 0 (baselines); tourney 60/58%; genstrong 0.423/0.76; bench test A/M/B 0.171/0.185/0.152, tuneall 0.117/0.147/0.127 (owner-approved trade-off); holdout agreement@5 0.196/0.247/0.222; all node suites, soak 3x40 (0 problems), browser suites pass, align_check 0 misaligned.

### Build 120 — 22 Nov 2026 (app 1.0.0-rebuild.120; Deck Builder 0.9.77, build 222): game-plan chains in score and generator, synergy cap fix, iPhone log housing
- **6b batch E** (owner approved 0.5 / on / keep guard): UP.chainSyn 0.5, spells on a working chain get deck-score synergy; UP.chainGen 2, the generator keeps chains whole and fills a thin side; the strength finish skips chain-breaking swaps.
- **Synergy cap fix A+B** (owner: "fix it", chose A+B): UP.synCap 0.9 (was 0.72) and UP.synPlan 0.3 (30% of synergy = how full the best chain's two sides are). Keyword-only decks drop below 100; shown scores fall (precons about -4, workbook Turtle Power 85 to 77), as approved.
- **iPhone game log** (owner's art, "Replace that area"): the housing replaces the baked log column in all 8 palettes; Stack/Undo in its key slots, Board/Table above them. V50 in DEVICE_CHECKS.md.
- **Tests:** UI 152/152; semantics 61/2, claims 128, accept 39 x2, scheck bad 2, cisweep 0, edge throws 0 (all baseline); tourney 58/57 to 60/58%; genstrong typicality 0.405 to 0.423, core 0.71 to 0.76; bench unchanged; holdout agreement@5 0.251/0.272/0.238 (unchanged); all browser and node suites pass, align_check 0 misaligned.

### Build 119 — 22 Nov 2026 (app 1.0.0-rebuild.119; Deck Builder 0.9.76, build 221): game-plan Fix menus, plans list, thin-side bonus, 70/30 blend
- 6b batch B: plan-aware Fix picks (`UP.planFix` 1, owner approved): plan picks lead at half the best gain; wipes say whether they spare or hit your creatures.
- 6b batch C: detected game plans suggested for commanders with thin play data (`UP.planList` 1); "Game plans in your cards" in Build analysis.
- 6b batch D: thin-side bonus `UP.chain` 0.03 (owner approved; tuneall 0.168→0.167, test 0.211→0.220).
- Strength blend `UP.strPopW` 0.5 → 0.7 (owner): universal Apex staples 4.7% → 2.9%; Apex vs tournament 0.66 → 0.65, generated Apex −0.5.
- Spare lands over the land target: when no spell beats the tapped land, cut a spare basic (owner's option a).
- Generation deterministic: the open deck can't take the EDHREC slot while a generation runs (UI-B81-02).
- Card window rates swaps by power (matches the Upgrades row); dialog/page titles shrink then wrap instead of ellipsis.
- Suites: UI 152/152; Deck Builder baselines unchanged; holdout agreement@5 0.251 / 0.272 / 0.238; all browser suites pass.

### Build 118 — 22 Nov 2026 (app 1.0.0-rebuild.118; Deck Builder 0.9.75, build 220): strongest decks blend + game screen
- Strongest decks: card strength blended 50/50 with this commander's play rate (`UP.strPopW=0.5`, owner approved); theme fit keeps full weight; picks that lower power are dropped; strength-list alternatives. Holdout agreement@5 0.234 / 0.272 / 0.240 (Apex/Mid/Budget); precon Apex swaps left 62.7 → 20.9.
- Game screen: bottom-right buttons aligned to the frame, top-bar text boxes removed, tips pane brief text that fits.
- Tests: UI-B81-02 now regenerates a Mid build (Apex build has no Apex swaps by design); align_check measures the drawn part of ellipsised titles.
- Suites: UI 148/151 then failures rerun clean; Deck Builder baselines unchanged; node, browser, soak all pass.

### Build 117 — 21 Nov 2026 (app 1.0.0-rebuild.117; Deck Builder 0.9.74, build 219): game plan read-out (6b batch A)
- Owner, 16 Nov: build 6b Batch A now (no result changes); game engine readings first, Deck Builder reader as fallback.
- Card table deck/plan-facts.js (15,083 cards; tools/plan-facts.mjs, regenerated by build.sh from the daily card data): what each card causes and waits for. 12 enabler → payoff plans (re-cast, blink, sacrifice → death triggers, full hand → discard, tokens → enters triggers …).
- Build stats → Game plan read-out (enablers → payoffs, card buttons, thin side flagged); card window "Works with" lists the deck's plans first; upgrade reasons name the plan when the card joins one (text only). Check set rebuild/deck/tools/tests/suite/plans/ (15 decks, owner to correct rows 1–5).
- Test fix: UI-STATS-01 waits for the stats base and the Upgrades tab's measurement (was a test race; passes under load).
- Download: app.min.js 807 → 1,143 KB, engine.min.js 397 → 731 KB (card table; shrinking waits for the optimisation step).
- Tests: bench tuneall/test byte-identical; accept 39 x 2; semantics 2 old failures; claims 128; scheck bad 2; cisweep 0; edge 0; genstrong and tourney unchanged; UI suite 149/149 (rerun on its own: the first run was cut off by a session restart); quick 13/13; plancheck 15/15; smoke 6; align_check 0; every browser suite.

### Build 116 — 16 Nov 2026 (app 1.0.0-rebuild.116; Deck Builder 0.9.73, build 218): Fix picks and upgrade reasons
- Owner, 15 Nov: quickest items first; parked judgement work pulled forward; both changes owner-approved after before/after review.
- Plan-aware Fix picks (engine/mana.js): wipes that hit the deck's own main card type (40%+ of spells) rank below wipes that spare it; lifegain counts as a Win route only when the deck uses life; one-sided wipes count as sparing.
- Upgrade reasons (parked patch applied): the card's job leads ("Removal", "Mana ramp"), a plan is named only when the card does it; "Sets off your commander" only when the card really performs the commander's trigger event (owner chose tighten, job first). Picks and benchmark byte-identical.
- Tests (check.sh screens,all,upgrade live, 2,414 s): benchmark identical to Build 115; accept 39 x 2; semantics 2 old failures; claims unrecognised 128 (was 40: reasons that were hidden in 3rd place now show; none false); scheck bad 2; cisweep 0; edge 0; UI suite 148/149 (UI-STATS-01, pre-existing flake, fails ~2 in 3 on Build 114 too).

### Build 115 — 16 Nov 2026 (app 1.0.0-rebuild.115; Deck Builder 0.9.72, build 217): visual rebuild live
- Owner, 15 Nov: visual rebuild is priority 1 (ChatGPT handoff in rebuild/roadmap/); owner approved the look ("Looks fine") and the Judge View.
- Every game app screen rebuilt from the handoff's iPhone/iPad maps: steel buttons, header plates, dialog frames, playmat behind every menu, landing jewels (Continue disabled without a saved game; roadmap 7c folded in: small buttons ≥36 px). Gameplay from the maps: iPhone edge to edge, life on the chosen die, 7-cell mana well, turn/phase on the battlefield heading, legal-only jewels; creatures always biggest, lands piled by name, artifacts/lands as tiles, empty zones collapse, no zone labels. In-game dialogs, Table/Judge (Players + Plays), Tracker reskinned. Alignment pass: 147 misalignments → 0 (tests/align_check.py, 2 px).
- Deck Builder: ChatGPT's V3 skin (cc-v3-deck.css) on the current layout, following the playmat's palette; upright iPhone kept.
- Achievements and rewards: 29 achievements (firsts, streaks, 10/50/100 games); each achievement gives a random playmat or die (alternating), plus a random mat every 3 games and a random die every 2 wins; 33 mats and 33 dice (25 new of each); reward pop-up with Equip now; nothing already unlocked is lost.
- Art weight: phones keep the Amethyst set offline; other palettes, reward mats and dice download when chosen.
- Backup of build 114: branch backup/build-114-pre-visual and backups/CommanderCompanion-build-114.zip.
- Tests (suites.sh): Deck Builder full live run as before (accept 39 x 2, semantics 2 old failures, claims 40, cisweep 0, edge 0), UI suite 148/149 (UI-STATS-01: fails about 2 in 3 alone on build 114 too, pre-existing); game 282, mechanics 102, smoke 6, rewards, tracker 20, practice 20; soak 40 x3 0 problems; align_check 0 misaligned; game_ui 42, flows_ui 34, mats_ui 32, net_ui 30, online_ui 41, accounts_ui 56, offline_ui 5, pair_ui 5, challenge_ui 13, tracker_test 41, tracker_net_ui 44.

### Build 114 — 15 Nov 2026 (app 1.0.0-rebuild.114; Deck Builder unchanged, 0.9.71): visual rebuild, behaviour part (before the art)
- Owner, 15 Nov: visual rebuild is priority 1 (handoff in rebuild/roadmap/); answers recorded in ROADMAP.md section 0.
- Game screen: the centre opponent's seat and battlefield above yours, other opponents compact at the sides; tapping a side seat swaps it into the centre. Status light beside every life total (green healthy, yellow temporary status, red poison or harmful lasting effect) opens player details without rotating. Separate Combat / Attack / Next Phase / End Turn (Draw with the real-deck table rule) shown only when legal; the suggested-action button is gone. Phone-sized screens show the 3 newest log entries. Stack, Undo, Board, Table, Host Tools grouped under the log.
- Playmats: eight built-in mats (Amethyst free), image upload removed ("uploaded mats are not a thing"; old uploads kept in the profile, not shown). One palette for the whole app, set by the chosen playmat (tokens only, Amethyst look unchanged). Life dice chosen separately (default match playmat).
- Unlocks (owner: "every 5 levels"): a mat at 5, 10 … 35 games, a die at 5, 10 … 35 wins; First Game, First Win, 50 and 100 games have no reward.
- Tests (suites.sh, 261 s): game 282, mechanics 102, smoke 6, tracker 20, practice 20; soak 40 x3 0 problems; game_ui 42, flows_ui 34, mats_ui 20 (new), net_ui 30, online_ui 41, accounts_ui 56, offline_ui 5, pair_ui 5, challenge_ui 13, tracker_test 40, tracker_net_ui 44.

### Build 113 — 14 Nov 2026 (app 1.0.0-rebuild.113; Deck Builder unchanged, 0.9.71): rules long tail batch 5 complete
- 23,523 → 23,871 of 32,300 run by themselves (batch 5: 515 new); every newly passing card's compiled effects read.
- New mechanics: prepared (src/game/prepare.js), day and night (src/game/daynight.js; daybound faces switch, Day/Night in the turn header), Empower Jace, Cipher, Endure, Harmonize, spells on the stack as targets; group pumps/keywords by type, "Until end of turn" sentences, typed targets, "for each" pumps, finality counters, "gains your choice of" asks; new file src/engine/effects-b112.js.
- Misreads fixed in older cards: "Other/Attacking/Blocking/Tapped creatures get" read as a creature type (about 12); "gains your choice of" granted every keyword (17); attacking tokens never attacked (9: Hero of Bladehold, Geist of Saint Traft …); Venser, Unsubstantiate, Jeskai Revelation, Divide by Zero could not target spells; 7 single-card fixes.
- Back to by hand, to fix in batch 6: Urza's Avenger (banding), Brimaz (token enters blocking).
- Tests (suites.sh): game 254, mechanics 102, catalog 731, smoke 6, tracker 20, practice 20, rules-server 27, forge-triggers 301/302; soak 40 x3 0 problems; every browser suite; Deck Builder screens 147/149 (UI-STATS-01, UI-ASYNC-01 known flakes, both pass alone).

### Build 112 — 14 Nov 2026 (app 1.0.0-rebuild.112; Deck Builder unchanged, 0.9.71): rules long tail batch 5, part A
- Owner, 14 Nov: "Push every build live when it's proven bug free."
- 23,358 → 23,523 of 32,300 run by themselves; every newly passing card's compiled effects read; 0 lost against the start.
- New: alternative costs ("rather than pay this spell's mana cost": Gush, Daze, Fireblast, Foil, the Shoals …; src/game/alt-costs.js), Cleave, Valiant, "Reveal any number of", combat/global damage prevention, named tokens, Return X creature cards; new file src/engine/effects-b111.js.
- Misreads fixed in older cards: "gain control for as long as …" was permanent (Sower of Temptation, Helm of Possession …); Sacrifice X and discard X costs were never paid (Chatterfang, Krav, Grim Hireling, Copper-Leaf Angel); "only during combat" counted the precombat main phase; "Activate only if" ignored total power 8+ / opponent with 3+ poison; nonland discard triggers never fired; Mice anthem matched nothing; Captain Ripley Vance used the wrong creature; banding tokens now by hand (Master of the Hunt).
- Test fix: catalog.mjs shuffles are seeded per game (the "<card> not in P1's deck" flake); a crashing suite prints CRASH and the error as its last line.
- Tests (suites.sh, 387 s): game 254, mechanics 102, catalog 707 (15 runs alone + 3 alongside game/soak after the fix), smoke 6, tracker 20, practice 20, rules-server 27, forge-triggers 301/302 (as build 110); soak 40 x3 0 problems; every browser suite incl. accounts_ui 56.

### Build 111 — 14 Nov 2026 (app 1.0.0-rebuild.111; Deck Builder unchanged, 0.9.71): rules long tail batch 4
- 22,845 → 23,358 of 32,300 run by themselves (13 Nov Scryfall file), every newly passing card's compiled effects read; 0 lost against the start (cards that went back to by hand were misread before and are fixed or listed).
- New: untap locks "for as long as this remains tapped", detain, target limits by power / mana value / counts (Lay Down Arms, Vedalken Shackles …), damage prevention from "a source of your choice" (Circle/Rune of Protection), Conspire, "Any player may activate" (28 of 40), land type changes that make that mana (CR 305.7, Urborg-style too), Domain, colour changes, excess damage, several-card library searches (up to X, different names), Treasure-mana tags (Alchemist's Talent), Scion of Draco's colour keywords; new file src/engine/effects-b110.js.
- Misreads fixed in older cards: Threaten-style steals did not steal; about 30 "protection from the colour of your choice" protected from nothing; target restrictions (colour, non-X, tapped, without flying) were not enforced; "If <condition>, X deals N damage" ignored its condition (about 15 cards); "each other Dragon you control" gave its counter to nothing; Whispers of Emrakul made the caster discard.
- Still by hand from the batch: Sporocyst (X cast into the enter trigger), Fblthp Knows the Way (X undefined), Custodi Peacekeeper, The Master of Keys, 12 "any player may activate" cards. Gaps: snow mana, banding, exiling a spell on the stack.
- Tests (suites.sh, 405 s): game 254, mechanics 102, catalog 678, smoke 6, tracker 20, practice 20, rules-server 27, forge-triggers; soak 40 x3 0 problems; every browser suite incl. accounts_ui 56.

### Build 110 — 14 Nov 2026 (app 1.0.0-rebuild.110; Deck Builder unchanged, 0.9.71): accounts
- Owner, 13 Nov: "The first time a user ever opens the app, it should ask them to sign in or sign up. A player may also choose to skip and locally save ... the player profile should be automatically assigned its key when signing up and a player should never be asked for it again ... We cannot lose everything I currently have in my profile."
- First launch (and once for existing installs): Sign up / Sign in / Skip. Sign-in by a 6-digit emailed code; the device stays signed in (refresh token). New account: a key is made, the profile uploaded and linked. Established player: this device's existing key is linked, nothing changes. Another device: loads the account's profile. A device with different data: a backup copy is saved first, then one question (keep the account's / this device's / save a file first / decide later). Keys appear only under Settings → Backup → Advanced. Sign out stops online saving on that device; the profile stays.
- Supabase: email code template, Gmail SMTP (no domain needed; about 500 a day), 30 sign-ups an hour, one key per account. Settings → Backup → Account replaces build 105's recovery email.
- Tests: accounts_ui 56 (new; every data-loss case), smoke, game_ui, flows_ui, net_ui, online_ui, offline_ui, pair_ui, challenge_ui, tracker_test, tracker_net_ui all pass. Faked Supabase in tests; a real code email was sent and received. Owner to sign up on the phone with the same email as build 105's recovery email, if one was linked.

### Build 109 — 13 Nov 2026 (app 1.0.0-rebuild.109; Deck Builder unchanged, 0.9.71): long tail batch 3 complete; cards exiled with a permanent
- Batch 3 part 2: the last 43 of batch 1's 94 sent-back cards (cost-linked counts, "unless" choices by another player, discard-linked "if you do", additional costs, Palace Jailer, Rith, Hateful Eidolon, Glissa's Retriever, Olivia …): all 94 automatic. A full audit caught three the part-2 agent had wrongly counted; fixed.
- Review of 26 cards that passed without being read: 15 correct, 10 misread and fixed (Hellhole Rats hit the caster, Morbid Bloom made 0 tokens, "that card's mana value" read 0, "target Symbiote" had no candidates, Necropolis and Slumbering Tora costs were free, Venom could not activate from the graveyard), Nyla back to by hand (then restored below). Also fixed: Coveted Falcon control, Epochrasite counters, "next end step" a turn late, blocks triggers once per blocked creature, Pacifism-style auras, fight/bite damage events, sacrifice-a-subtype costs.
- Cards exiled with a permanent (CR 607, 610.3): the exiling object records what it exiled (linkedExile / exiledBy), cleared on zone change with last-known information kept for leaves triggers; "return the exiled card", "until this leaves", "target/choose a card exiled with this", "you may play/cast cards exiled with this". 29 verified cards newly automatic (Nyla, Chaos Shrine's Black Crystal, The Darkness Crystal, Shelob, Gorex, Angel of Serenity …). Detention Sphere sent back to by hand (its "all other permanents with the same name" was always misread). Dino DNA stays by hand (6/6 Dinosaur copy).
- Whole catalog 22,630 (build 107) → 22,845 of 32,300 (13 Nov Scryfall file); 0 lost against build 108.
- Known gaps: Stalking Yeti's snow mana, banding, "exile target spell" on the stack.
- Tests (suites.sh): game 254, mechanics 102, catalog 569, smoke 6, tracker 20, practice 20, rules-server 27, forge-triggers; soak 40 x3 0 problems; every browser suite (offline_ui failed until the new file was added to precache.json; suites.sh now warns about that). 432 s.

### Build 108 — 13 Nov 2026 (Deck Builder 0.9.71, build 216; app 1.0.0-rebuild.108): card rules, faster suites, device layout
- Rules long tail batch 3 part 1: 51 of batch 1's 94 sent-back cards fixed (several creatures dealing damage equal to their own power, "this way" counts, creature types among creatures, Triumphant Chomp, Warkite Marauder, Iridescent Hornbeetle …); 62 more newly automatic (mostly tokens with rules text); misreads fixed (quoted token text stored as a keyword, Borg artifact creature token types, "the sacrificed creature's power", "double each kind of counter", "creature defending player controls"). Whole catalog 22,630 → 22,743 of 32,300 (13 Nov Scryfall file), 0 audit regressions. 43 sent-back cards remain (cost-linked counts, "unless" choices by another player, discard-linked "if you do", Palace Jailer, …): next.
- Connive and Forage: connive asks the conniving player's discard after the draw (src/game/ops.js runConnive, connive-defer), counters per nonland card, connives trigger; forage as an effect and cost (exile three or sacrifice a Food, asked when both are possible). 40 of the 58 cards using them run by themselves (was 32).
- Faster suites: Deck Builder UI test sleeps replaced by waits for the state; tools/suites.sh runs node suites and soak 40 x3 side by side, Playwright tests under timeouts; soak.mjs seeded (prints the seed on a problem). Full run for this build 920 s (was about 45 min).
- tests/devices_ui.py (new): every main screen on emulated iPhone 15 Pro and iPad Pro 11, upright and sideways (353 checks; Chromium). Layout fixes from it: Deck Builder top bar no longer overlaps on iPad upright (fitNav checks overlap), side safe areas, nav home pill and swap tiles equal heights, long names end in an ellipsis; sideways phone deck buttons stay one scrolling row (build 117 rule) with a fade at the edge. Not changed (owner to decide): tap targets under 36 px, portrait header height.
- Tests: node suites (game 254, mechanics 102, catalog 465, smoke 6, tracker 20, practice 20, rules-server 27, forge-triggers), soak 40 x3 0 problems, every browser suite; Deck Builder UI 147 + UI-B197-02 (flake, passes alone) + UI-B117-01 (fixed, passes).

### Build 107 — 13 Nov 2026 (Deck Builder 0.9.70, build 215; app 1.0.0-rebuild.107): power bar agrees with Build stats; faster decklist pictures
- Owner, 13 Nov: swaps "drastically dropped the deck score on the upgrades page power bar but didn't drop nearly as much on the stats page"; chose "Deck score vs Apex". The bar was the mean card strength (EDHREC play rates by bracket, squared); it is now 100 x deck score / Apex build's score, capped at 100, with Budget and Mid marks on the same scale. Upgrade picks unchanged (strengthPower). ui/upgrades.js; UI-POWER-01 (new), UI-B164-01 updated.
- Decklist pictures (roadmap 7f.2): every redraw rebuilt the page and threw away loaded <img> nodes; they are now kept (ui/cards.js render) and the page preconnects to cards.scryfall.io. Rows already used the small art crop; the service worker already cached images. UI-IMG-01 (new).
- UI-B144-02: a stale EDHREC load from an earlier test left the build-ahead spec empty; the test now re-asks (test-only, not player-visible).
- Tests (suites.sh, screens live, with other jobs on the CPU): UI suite 146 passed, 3 failed side by side (UI-SET-01, UI-PLAN-03, UI-B144-02); all 3 pass alone. Quick check 12.
- Note: on the Turtle Power precon the Budget and Mid marks sit at 98 and 100 of Apex: the reference builds score close together; to revisit with the strength work (build 108).

### Build 106 — 13 Nov 2026 (Deck Builder 0.9.69, build 214; app 1.0.0-rebuild.106): generated decks keep the price level and the theme
- Owner, 13 Nov: "The generated decks always being apex and not sticking to the deck theme destroys a great thing." Cause: the Generate panel reset to Apex + Best overall (Theme first off) every time it opened; the empty-deck setup pop-up had no Theme first.
- Generate panel: remembers the player's last price level, Best overall and Theme first per device (localStorage cc.gen.last); first time: Theme first on, Best off, price level = the open deck's, else Mid (deck/ui/deck.js genDefaults, genRemember; ui/events.js).
- Setup pop-up (7d): Theme first switch, on by default; the plan records the deck's tier (d.planTier; engine/generator.js buildPlanG; other callers still Apex).
- Tests: UI-SETUP-01 (Budget plan: every card under $3, over 30% on theme), UI-GEN-THEME-01 (new: choices kept, Budget + on theme), UI-GEN-03 pinned to Apex/Best. suites.sh (screens, generator live): UI suite 148 passed, 1 failed side by side (UI-STATS-01, known flake: passes alone); accept 39 x 2; genstrong (typicality 0.407, score 92.9) and tourney (match 59%, core 58%) identical to live build 105. UI-B144-02 fails in a combined targeted run with or without this change (WK.spec null): to look into.

### Build 105 — 13 Nov 2026 (app 1.0.0-rebuild.105; Deck Builder unchanged, 0.9.68): recovery email (roadmap 7b.3)
- Settings → Backup → Online: add, change or remove a recovery email; "Lost your key? Recover by email". The player gets a Supabase sign-in link; tapping it opens the app, which links the key (or, on a device without the key, asks for it), shows a recovered key with Copy and "Load this profile", or removes the link. The key itself is never in a link or email; the access token stays in memory.
- Supabase (project Commander Companion): table profile_recovery (user_id → profile_key, row-level security: own row only); sign-in links return to the live app (site URL and allow-list set). Codes were planned, but the free plan locks the email template (it holds only a link), so the link is used. Limit: 2 emails an hour for the whole project (owner, 13 Nov: keep the built-in sender for now; a custom sender such as Resend lifts it).
- Files: src/app/profile-recovery.js (new), src/ui/backup-section.js, src/main.js, cloud/supabase-recovery.sql; test tests/recovery_ui.py (new, 33 checks, Supabase faked).
- Tests (suites.sh): smoke 6; game_ui 28; flows_ui 29; net_ui 30; online_ui 41; recovery_ui 33; offline_ui 5; pair_ui 5; challenge_ui 13; tracker_test 40; tracker_net_ui 44. Not tried with a real email (each send uses the project's hourly limit): owner to try once on the phone.

### Build 104 — 13 Nov 2026 (Deck Builder 0.9.68, build 213; app 1.0.0-rebuild.104): a batch of three small roadmap items
- Owner, 13 Nov: batch builds (about 3-5 small items, or one large one) and test what a batch can break: new `tools/suites.sh` picks the suites from the changed files.
- Card window: the lead swap opened from an upgrade row has the reason line "The swap this upgrade suggests" (deck/ui/cards.js wantHtml). Test UI-CW-02.
- Path to Apex inside Show all details leaves out a Mana or Win route step that the Health list below already shows with its Fix button (deck/ui/upgrades.js). Test UI-APEX-02.
- Profile clean-up (roadmap 7b.1): Load Profile, Save Profile and Online moved to a Backup section in Settings (src/ui/backup-section.js, settings-modal.js); the Deck Builder button left the Profile page (it is on the landing page). online_ui updated.
- Tests (suites.sh: Deck Builder screens live, smoke, every browser suite): UI suite 147 passed, 1 failed side by side (UI-TAB-01, timing under load: passes alone 2 of 2); smoke 6; game_ui 28; flows_ui 29; net_ui 30; online_ui 41; offline_ui 5; pair_ui 5; challenge_ui 13; tracker_test 40; tracker_net_ui 44. Engine suites and benchmarks not run: no engine file changed.

### Build 102 — 12 Nov 2026 (Deck Builder 0.9.67, build 212; app 1.0.0-rebuild.102): the Upgrades tab count matches the list
- Owner, 12 Nov: "I don't know why the upgrade tab displays the number on the tab. It never matches the number of cards that are
  currently in the deck that need to be replaced." The tab counted only the swaps at the deck's own price level (owner's rule of
  30 Oct: the Upgrades left number), while the page lists every card with a suggested replacement at any level (Wakanda Forever
  at Budget: tab 10, page "Upgrade 1 of 19"). The tab now counts the cards the page lists (views.js upCardCount). Test UI-TAB-01
  (new); UI-B88-01 updated to the new rule (still: cards, each once, never fewer than the level's own swaps, not options).
- Tests: Deck Builder full live run: UI 143 passed, 3 failed side by side; UI-B88-01 (the old rule) then updated and passing;
  UI-ASYNC-01 and UI-B197-02 pass alone (their known side-by-side flakes). Benchmark, genstrong, tourney identical; accept 39 x2;
  semantics 2 old failures; claims 40; scheck bad 2 (as on Build 99); cisweep 0; edge 0. Game files unchanged since Build 101.
- Next (owner, 12 Nov): make the deck score agree with the strongest version of the deck (the strength build), then ship the
  strength finish for generated decks (branch team/apex: tournament match Apex 30% -> 70%, core 30% -> 79%).

### Build 100 — 12 Nov 2026 (Deck Builder 0.9.66, build 211; app 1.0.0-rebuild.100): card names follow the picture; lazy card pictures
- Owner, 12 Nov: "heralds of the shredder still reads as vigor". Heralds of the Shredder is Vigor's printed name in the Turtles
  precon set. A generated deck shows cards in the commander's set printing (ensureTheme), but the decklist named a card by a
  printed name only from a precon's own list, so the Turtles picture of Vigor was labelled Vigor. The decklist name now comes from
  the printing the picture shows (views.js printedName reads shownPrint first). Test UI-NAME-01 (fails on Build 99, passes now).
- Owner, 12 Nov: "the card images in the deck list are taking forever to load now". Not reproduced in Chromium: on a phone-sized,
  throttled screen the visible rows' pictures finished in 3-6 s, through the service worker too, with its picture cache filled to
  4,000 entries; no request was cancelled by the page's redraws. Found: the list asks for every picture at once (about 100 art
  crops, ~15 MB on a phone) and the page is redrawn about 22 times while data arrives. Pictures now load as they come into view
  and decode off the main thread (cards.js render). Needs the owner's phone to confirm.
- Not shipped: "I generated an apex deck with heroes in a half shell. It says it's deck power 66 with 28 cards on the upgrade
  page". Cause: since Build 93 deck power and the upgrade list measure a deck against its card-strength builds, but the
  generator still builds by the engine's score, so a fresh Apex deck sits at power 32-65 with its strength build's swaps listed.
  Finishing generated decks on the strength build (strFinish, commit 8fa9ab2) gave power 100 with no Apex swaps left for six
  commanders, but swaps 59-76 cards (Turtles Apex: engine score 91 -> 77, synergy 100 -> 62, bracket 3 -> 4) and broke five
  generation tests (UI-GEN-03 Theme first, UI-B114-01 land formula, UI-B142-02 Budget list, UI-B144-02 built ahead, UI-B145-01
  no-play-data reasons). Reverted (f57e65c); waits for the owner's decision (ROADMAP 7f.3).
- Tests: Deck Builder full live run: UI suite 144 passed, 1 failed side by side (UI-PLAN-03, passes alone); upgrade benchmark,
  genstrong and tourney identical to the run with the reverted change; accept 39 x 2; semantics 2 old failures; claims 40;
  scheck bad 2 (the same on Build 99); cisweep 0; edge 0. Game files unchanged, so the game suites were not rerun (owner, 9 Nov);
  they passed on Build 99 this morning (game 254, mechanics 85, catalog 409, smoke 6, tracker 20, practice 20, rules-server 27,
  forge, soak 40 with 0 problems). Rules audit of 12 Nov (Scryfall file of 11 Nov): 21,993 of 32,300 Commander cards run by
  themselves.

### Build 99 — 12 Nov 2026 (Deck Builder 0.9.65, build 210; app 1.0.0-rebuild.99): real practice games, deck vs any deck (roadmap 5.3)
- Deck Builder: Build stats → Practice games → Games against other decks. 6 full games on the rules engine, every seat played by
  the practice bot (src/game/bot.js), against up to three opponents each chosen from the player's own Commander decks or the
  built-in precons ("No player" for smaller games; 1-on-1 works) (owner, 12 Nov). Shows wins, winning round, round knocked out,
  commander round, spells, damage and the cards left to be resolved by hand. Runs in module workers (deck/match-worker.js,
  up to 3). No rules change; whole catalog still 21,695 of 31,836.
- Tests: node catalog 409, game 254, mechanics 85, smoke 6, tracker 20, rules-server 27, forge passed, practice 20 (new), soak 40
  three times (0 problems); every Playwright suite (tracker 40, game 28, flows 29, net 30, offline 5, pair 5, online 41,
  challenge 13, scan, tracker-net 44). Deck Builder live suite: UI 144/144, accept 39 ×2, cisweep 0, edge 0, scheck bad 2,
  claims 40 and semantics 2 failures (known since builds 83-87; its engine bundle is unchanged by this build).

### Build 98 — 11 Nov 2026 (Deck Builder 0.9.64, build 209; app 1.0.0-rebuild.98): Build 97's three changes plus the top-bar re-check and the Flip chip
- Build 97 (10 Nov, Deck Builder 0.9.63, build 208) was the three changes below.
### Build 97 — 10 Nov 2026 (Deck Builder 0.9.63, build 208): three changes in one build (owner: "make a build of several changes, test it, and push it live")
- Full run: UI suite 142 passed + UI-STATS-01 (timed out side by side; passes alone 2 of 2); upgrade benchmark identical to Build 94-96; accept 39 x 2; semantics 2 old failures; claims 40; cisweep 0; edge 0.
- Deck Builder profile clean-up (owner: "any irrelevant data needs to go off the profile page"): the Profile page keeps the
  player's things (name, game record, players at your table, backup file); the upgrade engine and the card database moved
  to a Settings pop-up opened from the Profile header (redrawn with the page, so card-data progress shows live); the
  saved-decks list left (the Decks page lists, opens and deletes decks). Files: deck/ui/cards.js (viewProfile, settingsHtml,
  openSettings), deck/ui/events.js. Test UI-PROF-01 (new; also checks the top bar below).

- Clearer deck generation (roadmap 7d; owner: "If you don't know where to look, you don't know where to start"): choosing
  Empty Commander deck or Empty Standard deck opens a "Set up your deck" pop-up with three steps in order: commander (search;
  Standard: up to three colors), price level (Budget = precon level, Mid, Apex), mechanics (set from the commander; Standard
  adds its own; "Change mechanics" opens the list and closing it returns to the pop-up). "Show the cards to add" designs the
  deck's plan: every card of a full build is listed on the Upgrades tab as a card to add, Budget (precon level) stand-in first
  for each slot, with Add all per price level; nothing goes in the deck and nothing is swapped until the player adds it. Skip,
  Escape or tapping outside closes it; the Build panel keeps the same choices. Files: deck/ui/deck.js (setupHtml, openSetup,
  setupGo), deck/ui/events.js, deck/ui/cards.js (render keeps the pop-up in step). Test UI-SETUP-01 (new).
- Recovery email (7b.3): not started. It needs an email-sending service in the owner's name (account and key): to set up
  with the owner.

- Top bar on the owner's iPhone (11 Nov): it stayed too wide after the phone changed width until it was rotated. The bar is now checked on every layout check (page show, focus, visual-viewport resize, orientation change) and uses the visible width. Checks: a 932 px wide load shrunk to 667 px and 320 px with no action: no button past the edge. Files: deck/ui/events.js (ensureLayout, orientation, visual viewport), deck/ui/views.js (fitNav). Live in Build 98.

- Flip (owner, 11 Nov: "I don't see a flip function in the deck builder"): the Flip control was in the card pop-up but never
  showed. The published card data keeps no pictures on card faces, and the app only flagged a card two-sided when both faces
  had pictures, so no card qualified. A card is now two-sided by its layout (transform, modal_dfc, reversible_card: 489 cards in
  the test data); the control is a chip, and reads Reverse for reversible cards. Pictures come from the same printing's back
  side. Files: deck/engine/library.js (twoSided, rv), deck/ui/base.js (chip), index.html (cc-theme v=182). Test UI-FLIP-01 (new).
  Live in Build 98 (checked by the test only).

#### The top bar fits every screen
- Owner's iPhone, held sideways: the top bar ran off the right edge and Profile was cut off. Now the bar checks its own fit (on
  open, on resize and once the fonts load): if the buttons don't fit on one line the labels go and the icons stay (each
  button keeps its name for screen readers); if even that doesn't fit, the "Deck Builder" title goes too. Wide screens are
  unchanged. Files: deck/ui/views.js (fitNav), deck/ui/boot.js, deck/cc-theme.css (v=181), bundles rebuilt.
- Checks: no button past the edge at 13 screen sizes (phones both ways, iPad, desktop), also with notch-sized side margins;
  screen suite (check.sh screens live) 141 passed, 0 failed.

### Open (10 Nov, not live): the upgrade-list wait-for-data rule (ui/library.js recsSettling; off unless S.settle = true)
- Owner asked to fix it; not fixed yet. With it on, full UI-suite runs (3 groups side by side) fail one check about every run: UI-ASYNC-01 (no swaps drawn) or UI-B197-02 (the Health pop-up opened with 2 of 3 sections filled). Never alone (11 solo runs), never seen with it off in 3 full runs (not proof at this rate). One failing UI-ASYNC-01 run had the deck with no mechanics (Upgrades drew "Set up the build first") after an earlier test's play data replaced its commander's; the test now reloads its own play data and takes its themes, which did not stop the failures. Next: record the gate's holds during a full run (which deck, how long, what triggered the release) and compare with the failing tests' timing; check whether a held list delays recsFor.done / the background health fixes (UPFIX), which UI-B197-02 reads.

### Build 96 — 10 Nov 2026
- Deck Builder 0.9.62 (build 207): text boxes no longer close while typing (a background redraw waits, and the box keeps focus, text and cursor); practice games are played once per deck (scoring about twice as fast, Fix: Mana 5.3 -> 2.6 s on desktop, scores unchanged); the upgrade list is built once its data has arrived (opening a precon: 9 builds -> 4, Upgrades complete 8.4 -> 4.0 s on desktop); I don't have this card lists the card's own variations (same mechanic, similar mana value) (owner, 10 Nov). Tests: UI-TYPE-02, UI-NH-01 new; UI suite 140 + UI-STATS-01 (passes alone); benchmark test Mid identical. Game files unchanged. Next (owner: next week): build the upgrade list on the background helper and ahead of time (options C + D).
- The upgrade-list wait from Build 96 is switched off (S.settle; kept for the background-helper work, roadmap options C + D): under load it still left a list without swaps (UI-ASYNC-01 failed side by side even after narrowing it to a finished list for the same cards, 4 s, never for recsReady). With it off: UI suite 140 + UI-STATS-01 (passes alone 3 of 3; it waits a fixed 16 s and timed out side by side). ixDeckMatches compares the deck name by name instead of joining 100 names on each call (benchmark test Mid identical; UI-B81-01 passes). Pushed as Build 96 in place of the first Build 96 commit, whose Pages deploy was stuck on GitHub's side (owner: yes).

- Upgrade list built once the data settles (owner, 10 Nov: 'How do we make this instant?', options A + B chosen; C + D, the background helper building it and building ahead, left for next week): while play data or the Apex reference is still arriving, the deck keeps the list it has, marked as checking, and builds once (at most 8 s later); a deck seen before then matches its saved checked list. Opening a precon (desktop): 9 builds -> 4 (plus one the timing script forces), Upgrades list complete 8.4 s -> 4.0 s. UI suite 140 + UI-STATS-01 (passes alone twice; it timed out once side by side).
- Speed (owner, 10 Nov: 'Optimize the app. It's running slow'): practice games are kept for the same deck (engine practice.js simulate: same commander, cards in order, games, seed, settings and card library; the last 400): a measured session played 488 sets of games for 203 different decks. Desktop timings in that session: practice games 13.6 s -> 6.0 s, deck scoring 28.9 s -> 14.7 s, Fix: Mana 5.3 s -> 2.6 s, generating a deck 7.6 s -> 5.8 s; the UI suite 650 s -> 535 s. Scores unchanged (benchmark test Mid identical; practice panel agrees game for game, UI-B136-01). Full UI suite 141 passed. Still open: the upgrade list is worked out again as each piece of data arrives (9 times opening a precon, 0.2-0.5 s each on desktop) and runs on the page.
- Typing (owner, 10 Nov: 'entered text boxes closing while I'm typing and you have to reselect the box'): a background redraw (upgrades measured, fixes found, prices, card data) waits while a text box has focus and a key was pressed in the last 3 s (up to 15 s), and every redraw puts the box back focused with its text and cursor (ui/cards.js focusSnap/focusBack); an open search list reopens. New test UI-TYPE-02.
- "I don't have this card" (owner, 10 Nov: "just pulls the same cards for every card ... It should show the alternate recommendations for that card. Other variations of the same mechanic with similar mana costs"): the list is ranked by how alike each card is to the missing one (engine likeness in generator.js: what it does and hits, speed, type, jobs, themes, times mana-value closeness), with popularity and the deck score as a smaller weight. Wakanda: Dispatch -> Path to Exile, Swords to Plowshares; Beast Within -> Emergency Eject, Stroke of Midnight; Fight for the Throne -> Ancient Animus; Arcane Signet -> Fellwar Stone. Lands keep their colour rule. New test UI-NH-01; UI-B141-04 no longer requires strongest first. Engine scoring unchanged (likeness is used only by this list).

### Build 95 — 10 Nov 2026
- Deck Builder 0.9.61 (build 206): the Health pop-up holds the health alerts' fixes, not the Upgrades page (owner, 10 Nov); a full deck's land target follows its own mana needs again, the commander's EDHREC average only starts a deck still being built (owner, 10 Nov); card readings are kept between launches and reused by the background core (phone speed: every card ready 37.8 s -> 1.4 s, opening a precon 47 s -> about 24 s). Tests: the full live run 83 -> 36 min (checks side by side, cisweep and genstrong split by deck; numbers identical); guidecheck scores the strength list; UI-READS-01 new, UI-B197-02 and UI-B114-01 updated. Benchmark identical to Build 94 on all nine numbers. Game files unchanged.
- Deck Builder speed (roadmap 6.2, owner 9 Nov: 'Do 1, 2, and 3'): each card's reading (tags and functions) is kept between launches in the browser's storage (about 2.8 MB, keyed by build, engine settings and each card's text), and the background core reuses it. At phone speed (4x slowed): every card ready 37.8 s -> 1.4 s on the next launch, opening a precon 47 s -> about 24 s, the background core's warm-up 15 s -> 0.2 s. Readings match a fresh reading exactly (all 32,115 cards in Node; a sample in the browser, test UI-READS-01). Sending the library to the background core once at launch was already done (Build 143).
- Health fixes (owner, 10 Nov: 'The health upgrades listed on the upgrade page were meant to go on the health pop up directly, not the main page'): the Upgrades page no longer shows the 'Fixes <alert>' rows (Build 87); it still works them out in the background, and the Health pop-up opens with them already in each alert's section. UI-B197-02 rewritten for this; UI-HPOP-01, UI-ASYNC-01, UI-B192-01 pass.
- Land target (owner, 10 Nov: 'If our deck needs mana to swing because of its current state we need to adapt to the deck's mana needs', replacing 9 Nov's 'match EDH'): a deck with most of its spells (40+) takes its target from its own spells again (our formula: average mana value, cheap ramp, landfall); a deck still being built starts from the commander's EDHREC average when loaded. Benchmark identical on all nine numbers (3 sets x 3 tiers); the 21 land-related UI checks pass.
- Test speed (roadmap 6.6): the full live run 4,982 s -> 2,161 s (83 -> 36 min). `check.sh ... live` runs independent checks 3 side by side; cisweep (1,466 s -> 623 s) and genstrong (727 s -> 250 s) split their decks across 3 processes (`PAR`, tools/tests/suite/par.js). Every number is identical to Build 94's one-at-a-time run. UI-B114-01 updated: a deck still being built takes the commander's EDHREC land average once its page is loaded (owner, 9 Nov), the starting target otherwise; it had passed only when the page was not loaded yet. Full run on this branch: UI suite 139 passed, accept 39 x 2, semantics 2 old failures, claims 40, cisweep 0, edge 0.
- Published-guides check (roadmap 6.2 guide blind spots) now scores the strength list players see: Swords to Plowshares (Turtle Power) is offered; Sheoldred and Yawgmoth (Doom) score below our pick by card strength; Brightglass Gearhulk (Wakanda) still missed; guide cuts we also make 49% -> 61%; guide adds we offer 49% -> 39% (strength rows show fewer popular cards).

### Build 94 — 9 Nov 2026
- Deck Builder 0.9.60 (build 205): the Fix menus and See alternatives pick by card strength (owner, 9 Nov: 'Fix the fix menu and alternatives'); an alternative may do the pick's job or the job of the card going out; mana fixes stay tested in practice games. The land target follows EDHREC's average for the commander when its page is loaded ('our land counter should match EDH'). The engine sees every plan, with two new ones: Big creatures and Keyword counters. With Stick to the theme on, spare-land rows keep only on-theme picks. The upgrade benchmark now scores the list players see, per tier (agreement@5 tuneall/test/holdout): Mid 0.187/0.245/0.314, Budget 0.156/0.188/0.292, Apex 0.020/-0.078/0.076 (Apex adds tournament staples few precon upgraders add; it is judged on the tournament comparison). Testing rule (owner, 9 Nov): targeted checks while working, one full Deck Builder run before going live, game suites only when game files change. Tests: UI suite 138 (GEN-03 passes alone; it clashes only side by side), accept 39 x 2, semantics 2 old failures, claims 40 unrecognised, cisweep 0, edge clean. Game files unchanged.

### Build 93 — 9 Nov 2026
- Deck Builder 0.9.59 (build 204): card strength is on (roadmap 6.1, owner 9 Nov: 'Push with the strength upgrade'). Deck power runs from replacement level (0) to the deck's Apex build (100), with its Budget and Mid builds marked; the upgrade list comes from the three strength builds (how often strong decks that could play a card do, from EDHREC's bracket pages, refreshed weekly from the Deck-Companion card-data branch), each deck's own tier leading, following the deck's rules (card sets, exclusions, held picks, Stick to the theme), no card on two rows; a Mid or Budget deck's order is labelled Best for Mid/Budget. Benchmarks: tournament match Apex 60% -> 70% (core 58% -> 79%), Mid 35% -> 64%; players' upgrades (agreement@5, tuneall/test/holdout) Mid 0.188/0.185/0.269 -> 0.187/0.245/0.314 (the owner accepted the 0.001 on tuneall), Budget 0.119/0.108/0.208 -> 0.156/0.188/0.292. Themes steer the picks once the player chooses or reorders them. UI tests serve pinned strength data (tools/tests/suite/strength). Rules unchanged (game 254, mechanics 85, catalog 409 passed).

### Build 92 — 8 Nov 2026
- Deck Builder 0.9.58 (build 203): the Health pop-up shows each problem as its own section with the fix in place: the best swap, up to two other options and a 'for now' card (one you own, else one under $1) when the best card isn't owned, each with Swap; the long explanations are cut to one line. Card strength (roadmap 6.1) is in the build but off (UP.str 0): with the hosted data its picks broke 15 UI checks (set rules, excluded cards, repeats), so it waits for those fixes. Rules unchanged (game 254, mechanics 85, catalog 409 passed).

### Build 91 — 2 Nov 2026
- Deck Builder 0.9.57 (build 202): pop-ups on iPhone and iPad keep every part in their scrolling body (parts added after a window opened, like the card window's 'Or take out instead', had squeezed its details to nothing on a phone held sideways); background redraws wait (up to 15 s) while a search's list of cards is open, so a tapped result is not missed; a tap outside a search closes its list. Test UI-POP-01.

### Build 90 — 2 Nov 2026
- Deck Builder 0.9.56 (build 201): card quality shown as the deck's rating against its Apex build by what the cards do (synergy, balance, ways to win, mana), not popularity; Budget and Mid decks keep their under-$3/$12 line. Upgrade picks unchanged: scoring picks by it lowered the benchmark (0.221/0.203/0.287), so the owner chose display only (UP.qEff stays 0).

### Build 103 — 13 Nov 2026: long tail, batch 2 (owner, 13 Nov: send it live)
- **679 more cards run by themselves** (21,958 → 22,630 of 32,300; one misread card sent back). Owner, 12 Nov: batches of
  500; fix the cards sent back; nothing left by hand.
- **Amounts read from the text** (new `src/engine/amounts-b101.js`): whose cards ("you control", "your opponents control",
  "that player controls", "on the battlefield", in a hand, graveyard, library or exile), noun lists ("Squirrels, Bats,
  Lizards, and Rats"), qualities (tapped, attacking, nontoken, nonbasic, legendary, a colour, a keyword, with counters,
  power/mana value limits, attached), and arithmetic ("twice", "3 plus", "minus 4", "half … rounded up", "… plus the number
  of …"). This turn's tally (triggers.js tallyTurn): creatures that died (under your control, nontoken, a subtype),
  cards drawn and discarded, tokens made, creatures that entered under your control, opponents attacked, permanents
  sacrificed. Also party size, blockers of a creature, opponents with more/fewer creatures, domain, colours among
  permanents, card types in graveyards, different mana values/powers, commander casts, colours of the spell cast.
- **New wordings** (`src/engine/effects-b101.js`): colour changes ("becomes red and gains haste"), Hurricane/Earthquake
  damage, "can't attack", "return another creature you control", "up to one other target", Twiddle, "target opponent gains
  control of this", fights an opponent's creature, delayed returns and destroys, "double its power", tap/untap all,
  damage to each other creature, three-type wipes, damage to two different targets, "discard up to two", "sacrifice it
  unless you discard", he/she/him, prevention of combat damage by or to one creature, prevention of all damage to a
  target, "can't be regenerated", "skip your next turn" (phase.js), "can block an additional creature" (rules.js), "blocks
  this turn if able", "must be blocked if able", Lure for a turn (rules.js validateForcedBlockAssignments), "can attack as
  though it didn't have defender", "fewer than seven cards … the difference", "each other opponent", Clockwork counters.
- **Misreads fixed** (found by reading every newly passing card, tools/longtail/cardfx.mjs):
  - "each player … equal to the number of lands that player controls" (Price of Progress, Acidic Soil, Mjölnir, Folio of
    Fancies) is worked out for each player (it was once, for no one).
  - "its power" / "that creature's power": the target (Soul's Might, Berserk), the creature that entered (Hamletback
    Goliath, Railway Brawler), the enchanted creature that died (Dying Wish), the sacrificed creature (Disciple of Bolas,
    Rupture, Twisted Justice); "It deals damage equal to its power" is dealt by that creature (Venom Blast, Bionic Blow,
    Knockout Maneuver; misread since before build 101).
  - "Put X +1/+1 counters on it" after making a token or manifesting is that permanent (Fractal tokens); "Choose target
    creature … that creature" is the target; a count that names its own target player is asked first (Reap); "that
    player" after an earlier target player (The Mouth of Sauron); "its controller controls" left to the player.
- Tests: catalog 447 (+16), game 254, mechanics 85, smoke 6, tracker 20, practice 20, rules-server 27, forge 301/302,
  soak 40 three times (0 problems), every Playwright suite (game_ui 28, flows_ui 29, net_ui 30, online_ui 41, offline_ui 5,
  pair_ui 5, challenge_ui 13, scan_ui, tracker_test 40, tracker_net_ui 44). Deck Builder untouched.

### Build 101 — 12 Nov 2026: long tail, batch 1 (owner, 12 Nov: release it; batches of 500 from now on; the 272 sent-back cards are to be fixed, nothing left by hand)
- **237 more cards run by themselves.** New wordings in `src/engine/effects-b101.js` (hooked after the build-49 ones): random
  discards (Hymn to Tourach, Mind Twist, Hypnotic Specter: the game picks, nobody is asked); damage to "that land's /
  artifact's / spell's controller" (Ankh of Mishra, Zo-Zu, Smash to Smithereens, Ionize); "loses flying / defender /
  indestructible until end of turn"; "has base power and toughness N/N until end of turn" for the card itself; a group
  "target player controls" (Contagion Engine, Great Oak Guardian, Overwhelming Forces, Tempest Caller); several targets each
  with a one-target instruction ("Two target creatures each get …", "deals 1 damage to each of up to two targets": Jaya's
  Immolating Inferno, Fall of the Titans, Profane Command's last mode); "defending player …" (Nemesis of Reason,
  Thraximundar); "you may have target creature get/gain/fight …" (Disciple of the Vault, Duelist's Heritage); a pronoun
  where the game reads a target ("That creature can't block this turn", "That land becomes a 0/0 Elemental …": the earlier
  target when there is one, else the trigger's card); "Investigate twice".
- **Engine misreads fixed** (found while reading how each newly passing card compiles):
  - "Target player sacrifices a creature and loses 10 life": the life was lost by the caster. Now the same player.
  - Counting phrases the reader did not know were silently counted as "every permanent you control" (The One Ring drew a
    card per permanent; Chasm Skulker, Distant Melody, Descent into Avernus the same way; Shared Animosity counted every
    creature). Unknown phrases are now left to the player; these are read properly: counters on this card (also its last
    known counters when it dies), "counters on it", domain, colors among permanents, card types in your graveyard, instant
    and sorcery cards in your graveyard, attacking creatures (and "other attacking Goblins"), tapped/untapped things you
    control, creatures you control with a keyword, a subtype's cards in your graveyard, opponents you have, permanents of
    the chosen type, other attackers sharing a creature type. Plural creature types are read (Elves, Allies, Zombies).
  - A target description that swallowed the rest of the sentence ("target opponent and you gain 4 life": the life gain was
    dropped; "target creature gets +1/+0 until end of turn and can't be blocked": the pump was dropped) is now read in two
    halves about the same target, or left to the player.
  - "where X is that creature's / its power" on a targeted creature is the target's power (Xenagos, Berserk), not the
    source's. "Up to X target creatures …, where X is …" counts X as the targets are chosen (it was 0).
- **272 cards went back to "by hand"**: the game had been running them with a wrong amount or half the sentence (list from
  the audit comparison; examples: Sage's Reverie, Pact of the Serpent, Storm Herd, Thalisse, Folio of Fancies, Keeper of
  Secrets, Crimson Wisps). The commonest of their wordings are the next batch's first candidates ("creatures target player
  controls" as a count, "twice the number of", "that spell's mana value", "your life total", "becomes red and gains haste").
- Top 1,000: still all (1,000). Whole catalog on today's Scryfall file (32,300 cards): 21,993 → 21,958.
- Tests: catalog 431 (+22), game 254, mechanics 85, smoke 6, tracker 20, practice 20, rules-server 27, forge triggers
  unchanged, soak 40 three times (0 problems), every Playwright suite (game_ui 28, flows_ui 29, net_ui 30, online_ui 41, offline_ui 5, pair_ui 5, challenge_ui 13, scan_ui, tracker_test 40, tracker_net_ui 44). Deck Builder unchanged since build 100 (its suite ran then).
- Tools for the next batches: `tools/longtail/` (README there).

### Build 89 — 8 Nov 2026
- 18 more cards run by themselves (21,677 → 21,695 of 31,836), none lost: "Whenever a source you control deals noncombat
  damage to an opponent" (Niv-Mizzet, Visionary; Chandra's Incinerator, Chandra's Pyreling) with "that many" read as the
  damage; "another colorless creature you control enters" (Glaring Fleshraker, Flayer Drone, Dust Stalker); "Whenever one /
  two or more creatures attack" (Argent Dais); "your commander" as a trigger subject (Tome of Legends); creature tokens carry
  the colours their text names; Planar Genesis's "If you don't, put a card into your hand"; Peer into the Abyss; Ad Nauseam.
- Tests: catalog 409 (+8), game 254, mechanics 85, smoke 6, tracker 20, forge 301/302, soak 40 three times (0 problems), every
  Playwright suite (online_ui 41). Deck Builder unchanged since build 88 (its live suite ran then).

### Build 88 — 8 Nov 2026
- Deck Builder 0.9.55 (build 200), roadmap known limits: deck history keeps the cards from before a change that arrives from
  another window or device (labelled, once; UI-HIST-02); a card's window for a full Commander deck opens at once and fills in
  its swaps when measured (the same swaps; UI-CW-01). The measuring itself is unchanged (faster needs an engine change).
  No rules change; whole catalog still 21,677 of 31,836.
- Tests: Deck Builder live suite: UI 136/136, benchmark 0.280 / 0.317 / 0.334 (unchanged), accept 39 ×2, cisweep 0, edge 0,
  scheck bad 2, claims 41 and semantics 2 failures (as builds 83-87); node game 254, mechanics 85 (the Room test now lets the
  setup's stack resolve first: it failed 1 run in 15; 25/25 after), catalog 401, smoke 6, tracker 20, forge 301/302, soak 40
  three times (0 problems); every Playwright suite (online_ui 41).

### Build 87 — 2 Nov 2026
- Build 87: Deck Builder 0.9.54 (build 199): each active health alert (yellow or red, not ignored) shows its best two swaps from its Fix menu at the top of the upgrade list, marked 'Fixes <alert>', with a Swap button that keeps the upgrade list (owner, 8 Nov: 'Why are deck health fixes not shown as upgrades?'). Worked out in the background one alert at a time, only while that deck's Upgrades tab is open, its list finished and its Apex reference made, and stopped when that changes; never redrawn over an open window (build 84's first try broke deck generation and See alternatives: UI-B81-02, UI-ALT-01). Rebased onto the other session's build 86; every suite run on the combined code (game 254, mechanics 85, catalog 401, soaks 0 problems, every Playwright suite) and the Deck Builder suite (UI 134, benchmark unchanged).

### Build 86 — 8 Nov 2026
- Roadmap round, smallest first; 148 more cards run by themselves (21,529 → 21,677 of 31,836), none lost. Galvanic
  Discharge (pay any amount of {E}); suspend from Delay, Jhoira of the Ghitu and Taigam; Cumulative upkeep costs an opponent
  takes part in (Wall of Shards, Varchild's War-Riders, Sheltering Ancient: chosen again per age counter); card data cached
  before build 28 repaired on load; "Activate no more than twice each turn"; Lairs and Visions karoos ("sacrifice it unless
  you return a non-Lair land / an untapped Island"), Quickling, Mistbind Clique; spells to the bottom of their library;
  Bontu's Last Reckoning's untap skip; Scorching Dragonfire; Blackmail-style "reveals three cards and you choose one" (the
  revealing player picks the three); Traumatic Revelation, Perish the Thought, Stinging Vitriol; "unless {G} was spent to
  cast it" (Plaxmanta); Disallow, Rebuff the Wicked; The Scarab/Locust/Scorpion God's return; Pestilence; damage equal to a
  land count (Spitting Earth and about 40 more); Corrupt's life gain; Marrow Shards; Oust.
- Tests: node game 254, mechanics 85, catalog 401, smoke 6, tracker 20, forge 301/302, soak 40 (0 problems); Playwright
  game_ui 28, flows_ui 29, challenge_ui 13, tracker_test 40, net_ui 30, offline_ui 5, pair_ui 5, tracker_net_ui 44,
  online_ui 41 (its two Deck Builder sync waits raised from 10 s to 30 s: the push takes about 11 s on this
  test machine with builds 83, 84 and 85 alike, so it timed out; 41/41 twice with the longer wait). Release checks (8 Nov, on top of build 85): soak 40 three times, 0 problems each; Deck Builder live suite on build 84's
  Deck Builder (unchanged here): UI 132/132, benchmark 0.280 / 0.317 / 0.334, accept 39 ×2, cisweep 0, edge 0, scheck bad 2
  (build 83: 1; Doom Prevails' Stilt-Man for Taskmaster measures 0 and Avengers' Tome of Legends -0.02, after build 84's
  practice-game change), claims 41 unrecognised and semantics 2 failures as on build 83.
### Build 85 — 2 Nov 2026
- Build 85: Deck Builder 0.9.53 (build 198): card search finds cards by their printed (flavor) names (owner, 8 Nov: 'The search function can't find newly renamed printings'). The card-data job's alt.json (every printed name with its real card, written daily) is downloaded once a day and kept in the browser; names the built-in list lacks are added to the name index (library.js addAltNames; storage.js loadAltNames), so new reskins resolve in search, imports and decklists. Search matches printed names and shows the one it matched (quick search: printed name with the real name; card search: a chip). 617 names live (561 built in). Tests: UI-B198-01 new; UI suite 133; benchmark unchanged.

### Build 84 — 2 Nov 2026
- Build 84: Deck Builder 0.9.52 (build 197). Mana stuck (owner, 8 Nov: 'strictly … a player cannot play anything from their hand due to the mana being completely wrong'): a turn counts only when nothing was cast and a spell the sources could pay for by amount needs a colour none of them makes (practice.js); Avengers 15% to 8%, Doom 13% to 6%, Turtle Power 13% to 8%, Wakanda 7% to 5%; the alert reads 'Nothing castable for lack of a colour'. Health warnings: red only when 2+ short and at half the target or less (lands: 4+ short); other shortfalls yellow. Miku precon: the commander in a reskinned printing shows that printing's name and art in the decklist, deck panel, deck tiles and card window (d.cmdPn; kept from EDHREC's listing or the pinned printing's flavor name; older decks fill it in once). Not shipped: health fixes in the upgrade list (its background work broke UI-B81-02 and UI-ALT-01; wip/health-fixes-in-upgrades.md) and card quality by effect (wip/card-quality-qEff.patch). Tests: UI suite 132, UI-B197-01 new, UI-B93-01 new wording; benchmark unchanged.

### Build 83 — 2 Nov 2026
- Build 83: Deck Builder 0.9.51 (build 196): the tokens a deck makes are listed at the very bottom of the decklist, not counted in the 100 (owner, 8 Nov). Read from rules text (library.js tokenKindsOf/deckTokens): 'create two 1/1 green Saproling creature tokens' is a 1/1 green Saproling, Treasure/Food/Clue …, keywords that make tokens (investigate, afterlife, fabricate, amass, incubate, living weapon, mobilize), copies; one per card per kind; doublers (Doubling Season) add none. Also: a carried upgrade list applies only to the refresh its own swap causes (a Regenerate in between drops it). Tests: semantics +5, UI-B196-01 new; UI-B84/B81/B146 leave the token rows out; UI-B135-01 waits for the page to settle (it failed the same way on build 82's code once the test order changed). UI suite 131; online_ui timed out once in the full run and passed 41/41 alone.

### Build 82 — 2 Nov 2026
- Build 82: Deck Builder 0.9.50 (build 195): the upgrade list stays after a swap (owner, 8 Nov, replacing 31 Oct's 'all upgrades should be regenerated': 'Apex suggestions should not change based on an upgrade I made of a mid or budget quality'). The row you swapped on keeps its higher tiers, now replacing the card you put in; that card shows in its tier as In your deck; the card you took out is shown with a big red Replaced chip; the other rows stay (library.js keepRecs/carryRecs, upgrades.js rowCols, deck.js). The list is worked out again on Regenerate or another change. Tests: UI-B195-01 (new), UI-B156-01 updated; UI suite 130; benchmark unchanged.

### Build 81 — 2 Nov 2026
- Build 81: Deck Builder 0.9.49 (build 194): an upgrade that works with three or more cards already in the deck says so ('Works with N cards in the deck'; library.js ixDeckMatches, the card window's interactions). Scoring it was measured and not kept: 0.1 to 1 per card, capped at 2 or 6, never raised agreement with the expert lists (tuneall 0.280 to 0.277 at 0.3, 0.265 at 1). Benchmark unchanged; UI suite 129.

### Build 80 — 2 Nov 2026
- Build 80: Deck Builder 0.9.48 (build 193): card roles checked against the game engine's reading (roadmap 5.1); 129 misreads fixed: a trigger on drawing is not card draw (Sheoldred, Orcish Bowmasters, Smothering Tithe, Psychosis Crawler …; library.js), a target you own or control is not removal (blinks such as Restoration Angel and Felidar Guardian, Staff of Compleation; library.js and functions.js), 'exile all other cards revealed this way' is not a wipe (Demonic Consultation). Benchmark: holdout 0.325 to 0.334, test unchanged, tuneall 0.281 to 0.280 (owner: ship it). Tests: semantics 56 (+7; the 2 failures are older, cards missing from the test data), UI suite 129.

### Build 79 — 2 Nov 2026
- Build 79: the medium rules round, 269 more cards run by themselves: Rooms (unlock a door as a special action paying its cost, only as a sorcery; 'When you unlock this door' fires for that door; both doors' abilities once both are unlocked; the doors lock again when it leaves), flip cards (flip this creature; ki-counter flips), time travel, Echo/Cumulative upkeep paid with a choice (asked whether to pay, then which cards; one per age counter), 'Pay {B} and 1 life' upkeep, Druid/Paladin/Sorcerer/Warlock Class, Hunter's/Gossip's/Blacksmith's Talent, Guide of Souls, Lightning Runner, Sphinx of the Revelation, Electrosiphon, Unholy Annex and other Rooms, 'damage equal to' amounts, life lost this turn tracked. Tests: mechanics 81.

### Build 78 — 2 Nov 2026
- Build 78: 171 more cards run by themselves, most-played first (long tail): Earthbend; Discover and optional energy payments inside effects (energy paid as the step resolves, counting energy the ability gave first); wipes with qualifiers (nontoken, nonartifact, non-Dragon, no counters, you don't control); 'equal to' amounts read as X; Syphon Mind, Noxious Gearhulk, Jace Wielder of Mysteries, Kozilek/Ulamog graveyard shuffles, Soul Shatter, Homeward Path, Balefire Dragon, Mahadi, Persist, Brass's Bounty, Wave Goodbye, Fling, Elixir of Immortality and others; life gained this turn tracked. Tests: mechanics 73.

### Build 77 — 2 Nov 2026
- Build 77: Deck Builder 0.9.47 (build 192): the green + on upgrades follows the Fix menus' rules (no always-tapped lands, lands only when they make a deck colour, the missing card of a winning combo counts for Win routes; ui/upgrades.js fixesMore, comboWins; test UI-B192-01). The Deck-Companion card-data job pings the free Supabase rules server on every run so the project never pauses (commit db48c60); its new schedule checked (first run at minute 17: 8 Nov 09:17 UTC).

### Build 76 — 2 Nov 2026
- Build 76: new online games run on a free rules server (Supabase), so no device holds another player's hand

### Build 75 — 2 Nov 2026
- Build 75: Modular dies transfer, Companion, voting (Will of the council, Council's dilemma); Deck Builder 0.9.46

### Build 74 — 2 Nov 2026
- Mechanics: **Suspect** (menace and can't block while suspected), **Devour** (as it enters, sacrifice any number of creatures; N +1/+1 counters each), **Sunburst** (a counter per colour of mana spent; the spell records colorsSpent), **Awaken** (a cast mode that adds the land animation). Glossary labels updated. Still by hand, each a sizeable piece: Companion (a companion slot in decks and import, the outside-the-game zone, the {3} action; conditions per card), Vote / Council's dilemma (per-card outcomes), Modular's dies transfer, and the rare old mechanics (Banding, Haunt, Cipher, Assist …). Tests: every suite (catalog 378).

### Build 73 — 2 Nov 2026
- Mechanics: **Forage** as a cost (exile three graveyard cards or sacrifice a Food, the player chooses), **Vanishing**, **Fading**, **Modular** and **Bloodthirst** counters as it enters, Vanishing and Fading upkeep (new condition b49-own-counters), **Landwalk** (attack-time cant-be-blocked), **Decayed** (can't block; sacrificed at end of combat after attacking). Connive, Explore and Populate were already automatic: Connive and Populate are now labelled so (Connive tested). Modular's dies-transfer stays by hand (glossary: partial). Deck Builder 0.9.45 (build 190): ENGINE_ROLES also adds the removal, draw or ramp the game engine reads on cards the Deck Builder reads only partly (69 cards; role-compare now measures the Deck Builder's own reader); benchmark unchanged. Tests: every suite (catalog 374), Deck Builder UI 128/128. Practice games with bots: held by the owner (7 Nov).

### Build 72 — 2 Nov 2026
- Stylesheet cleanup (roadmap 7.1): the last two unused rules removed with tools/css-clean.mjs; the numbered override sections had already been folded; style_diff 32/32 identical (one capture-noise screen re-captured). Glossary (src/data/mechanics.js): Manifest, Manifest dread, Clash, Gift, Monstrous, Renowned, Blood, Die rolling and Coin flips marked automatic (the engine reads them; tests cover each). ROADMAP.md: the round of 7 Nov and what is still open. Tests: every suite green (soaks 0 problems, forge 301/302).

### Build 71 — 2 Nov 2026
- Deck Builder 0.9.44 (build 189): **card interactions** (roadmap 5.2): the card window lists the cards in the open deck it works with and why — one produces what the other's trigger waits for (creatures dying, creatures entering, life gain, card draw, +1/+1 counters, lands entering, instants and sorceries, cards going to the graveyard, sacrifices). deck/engine/library.js IX, ixOf, worksWith; display only (no score change). E.g. Blood Artist: Viscera Seer and Lightning Bolt (creatures dying), Ajani's Pridemate (life gain). Tests: Deck Builder UI 128/128, quick check 12; the main app is unchanged since build 70 (every suite passed).

### Build 70 — 2 Nov 2026
- **Hosted games move between devices** (roadmap 4.1): Host tools → Move hosting to another device. The host sends the whole game to a connected player's device (seats relabelled: that device's seat is played on it directly, the old host's seat from the old host as a client), which reopens the room under the same code (session.js takeOverHosting, retried); the old host drops its saved copy and rejoins (handOverHosting); everyone else's reconnect loop finds the new host and gets their seats back. Only when each player has their own device. room.js handover/online, joinRoom onHandover. net_ui 30 (hosting moves, the old host rejoins as a client, the new host's edit reaches the other player). Deck Builder 0.9.43 (build 188): **the game engine's reading fills gaps** (roadmap 5.1, first step): lists.js ENGINE_ROLES (64 nonland cards the Deck Builder's reader gave no role; ramp, draw, removal, wipe, counter; written by tools/role-compare.mjs --lists, which no longer counts your own permanents as removal targets) is used only when the reader finds no role. Benchmark unchanged (agreement@5 0.252, weighted 0.281). Tests: every suite (online_ui 40 when run alone; it timed out once while the benchmark shared the machine), Deck Builder UI 128/128.

### Build 69 — 2 Nov 2026
- **The player toolbox** (roadmap 3): a card resolved by hand is done with staged steps — a tool done to a target, to "that card" (what the last step moved or made), to you or to each opponent; the tools the card's unread text calls for come first (src/game/toolbox.js TOOLS, rankTools). Done applies the steps together through the engine (applyToolSteps): on several devices the other players accept first (a manual-resolution proposal), on one device the screen asks the table. The steps are remembered for the card (game.rememberedOutcomes, offered next time) and an owner ruling keeps them as `moves` (Worker deployed 7 Nov; flow.js stages a stored ruling's moves). Screen: openGuided in src/ui/game/panels.js; the old immediate edit buttons are gone (Host Tools stays). The wip patch is applied and removed. Tests: every suite (flows_ui 29 with a toolbox step: "gains 2 life … applied by hand"; offline_ui after the precache list took toolbox.js).

### Build 68 — 2 Nov 2026
- **All suites pass again** (owner, 7 Nov: "fix everything except the 10k rulings left"): node suites, three soaks with 0 problems, forge 301/302, every Playwright suite, the full Deck Builder UI suite 128/128. Fixed tests: UI-B145-01 (EDHREC theme pages now kept in deck/tools/tests/suite/tags/), tracker_test (Scryfall's 404 for a made-up card), and seven Deck Builder tests that read the old layout and labels (B162 was a real bug: the badges were <b> like the Sheets names; now <span>). Rules: Moraug's extra combat comes before the second main phase (game.extraBeforeMain2, flow.js toAfterCombat); Kardur's goad covers creatures the opponents get later (game.goadEach, rules.js goadersOf; rule 611.2c); a land that becomes a copy makes the copied mana (transactions.js refreshManaSource); Dredge is offered for every player a resolving draw affects, asked of that player; Echo and Cumulative upkeep paid with an action that needs no choice (keyword-triggers-b49.js, may-pay doEffects). Deck Builder 0.9.42 (build 187): owned printings (profile.libPrint) and the 16 built-in precons' printings (lists.js Name@set#number); the card window says "This upgrade's swap"; Path to Apex in Show all details no longer repeats the health list. Card data job (Deck-Companion main): defense, reprint and flavor names kept; schedule at minute 17 (on-the-hour runs started 7-8 hours late). New tools/role-compare.mjs: the Deck Builder's roles against the game engine's reading for every card.

### Build 67 — 2 Nov 2026
- Deck Builder 0.9.41 (build 186): **one printing system for every card** (owner, 7 Nov: "all cards follow the right printing"). Order: 1 the player's choice (printing picker; never replaced), 2 the source's exact printing (psc + pcn: precon, pasted "(SET) 123" line, share link), 3 the name it was listed under (pn: a reskin's printed name), 4 the commander's set (themed printings, shown only), 5 the default printing. Every way into a deck stores those hints; `pinPrints` (deck/ui/deck.js) turns them into printings 75 per Scryfall collection request (printed-name-only cards: one exact-name search each), on import, precon load, share links and once per deck per session on opening, so older decks are fixed too. It replaces the precon-only pinning and the one-request-per-card import lookup (which dropped printed names). Share links now carry each card's set and number and the commander's printing. A code that resolves to a different card is ignored. Tests: quick check 12; Hatsune Miku precon 87/87 and commander; a pasted list with set codes and a printed name only; a share-link round trip; an old precon repaired on opening; a player's choice left alone.

### Build 66 — 2 Nov 2026
- Deck Builder 0.9.40 (build 185): no Scryfall card download in the app (owner, 7 Nov). Cards come from the daily snapshot `cards.json.gz` on the Deck-Companion card-data branch (one ~5 MB file, written every day at 4 a.m. New York time by card-data.yml); once a day the app reads `meta.json` and downloads again only when the snapshot is newer with a different card count (new cards). Scryfall's paged search stays only as the fallback. `snapshotUpdate`, `snapMeta` and the checkReleases change in deck/ui/storage.js. The job's file now also keeps defense, reprint and flavor names (Deck-Companion branch claude/card-effects-fixes-rcosbu, commit 3a9d2c0; takes effect when merged to Deck-Companion main). Tests: quick check 12; a fresh load with Scryfall's API blocked fills all 32,183 cards from the snapshot.

### Build 65 — 2 Nov 2026
- Deck Builder 0.9.39 (build 184): precons load in the printings they actually contain (owner: the Hatsune Miku precon showed the original printings of its reskinned cards). EDHREC lists each card's set and collector number; `pinPrecPrints` (deck/ui/deck.js) fetches those printings from Scryfall's collection endpoint (75 per request) and pins each entry (art, set, rarity, printed name, price) and the commander's printing. Precon decks loaded before this are repaired once when opened (`repairPrecPrints`, looked up by name in EDHREC's catalogue). Tests: quick check 12; Hatsune Miku: 87 of 87 entries pinned, reskins named (Shalai → Miku, Voice Over All), and an old-style copy repaired on opening.

### Build 64 — 2 Nov 2026
- Deck Builder 0.9.38 (build 183): build 63's fix never reached the card window: handleAct rebuilds the clicked button as {dataset: {p}} so data-cut was lost (the check passed because that row's cut was also the best measured cut). The click now passes data-cut (5th handleAct argument). Sheets: tapping the tile that is already chosen opens the card, also leading with the row's swap (data-n / data-cut on .s4). Tests: quick check 12; on three Wakanda Forever rows the card window from the row and from the tile leads with that row's card (Queen Mother Ramonda, Loyal Retainers, Nakia).

### Build 63 — 2 Nov 2026
- Deck Builder 0.9.37 (build 182): a card opened from an upgrade row leads with that row's swap (the row's card coming out, measured the same way); the other cuts follow. Upgrade buttons carry data-cut (deck.js side, alternatives a3); the card handler sets S.rowCut, wantHtml in deck/ui/cards.js puts that cut first; closing resets it. Cards opened from search or elsewhere are unchanged. Tests: quick check 12; Wakanda Forever: Dyadrine opened from its row leads with Greater Good.

### Build 62 — 2 Nov 2026
- Deck Builder 0.9.36 (build 181): the green + also covers Curve (a spell costing 2 or less, not an X spell), Win routes (a finisher, isFinisher) and Mana (a land making two or more of the deck's colours, one in a mono deck; any land when practice games run out of lands more than colours) — `fixesMore` in deck/ui/upgrades.js. Tests: quick check 12; on Wakanda Forever (Ramp, Curve, Mana alerts) the + lands on Avacyn's Pilgrim and Farseek (Ramp, Curve), Path to Exile, Swords to Plowshares, Heroic Intervention, Swiftfoot Boots (Curve), Jhoira's Familiar, Foundry Inspector (Ramp).

### Build 61 — 2 Nov 2026
- Deck Builder 0.9.35 (build 180): badges on upgrade card images (owner, 2 Nov). GC on every Game Changer, and a green + on a card that helps a health alert the deck has now (ramp, card draw, removal, wipes, or lands when short; tooltip names it). `cardBadges` / `HFIX` in deck/ui/upgrades.js (HFIX filled by statsHtml), used by every upgrade card renderer: rows (deck.js side), three-column rows (a3), Sheets tiles (.s4), plan rows, Highest score, swap list. Tests: quick check 12; checked on Wakanda Forever (Explore, Gleaming Splendor, Sword of Forge and Frontier get +).

### Build 60 — 2 Nov 2026
- Deck Builder 0.9.34 (build 179): a shorter Upgrades page (owner's screenshot, 2 Nov). The stats bar is one row (the EDHREC chip moved up; the health line left it); under the power bar sit only the health line and Show all details. Path to Apex, the 'Next: Budget, N power to go' line (now leading the pop-up's Health part) and Lands helper moved into Show all details; Best by job took Lands helper's place in the toolbar row. Show by impact in the pop-up closes it. Tests: quick check 12; UI-B81, B113, B126, B165 updated and passing (B81 had been failing since 0.9.29: the Fix buttons moved into the pop-up).

### Build 59 — 2 Nov 2026
- Deck Builder 0.9.33 (build 178): putting the app away with a deck open sends the edits to the online profile (the Deck Builder's hide handler calls `pushDeckEdits`), closing the last profile-sync gap. Tests: quick check 12, online_ui 40 (new: a deck renamed while open reaches the online copy when the page is hidden).

### Build 58 — 2 Nov 2026
- Deck Builder 0.9.32 (build 177): a Back button on every page (item 6) except the home screen and an open deck (which has All decks), and every page or tab change is a history entry, so the browser or phone back gesture returns to the previous page and closes an open pop-up (`trackSpot` and the popstate handler at the end of deck/ui/events.js; the button in render, deck/ui/cards.js). Pop-ups still close with their × (not a Back button). Tests: quick check 12, a back-navigation check. With this, all eight planning-chat items are done or checked.

### Build 57 — 2 Nov 2026
- Deck Builder 0.9.31 (build 176): searched cards replace by function (item 8). `bestCuts` (deck/engine/mana.js) marks cuts sharing the incoming card's jobs (`same`, why 'Also removal') and cards doing a job the deck is short of (`shortJob`); the search panel (deck/ui/cards.js) never offers a shortJob cut, ranks the same-job cuts by measured score change, and falls back to every cut when none shares the job or the deck is short of the incoming job. Item 4 checked: nothing hides Budget or Mid picks after a tier is passed (no pick is marked beaten; picks show whenever they raise the score), so no change. Tests: quick check 12, a bestCuts check on Wakanda Forever.

### Build 56 — 2 Nov 2026
- Deck Builder 0.9.30 (build 175): swap gains shown in power (`gainTxt` in deck/ui/upgrades.js: power = score as a share of the Apex build, as the bar), on upgrade chips, the swap sheet, alternatives and Path to Apex. Item 1 (power as the only headline) was already met. Tests: quick check 12, UI-ALT-01 and UI-B78-01 (updated to read power).

### Build 55 — 2 Nov 2026 — Deck Builder: health in one line, details in a pop-up
- Deck Builder 0.9.29: the planning chat's items 3 and 5 (Deck-Companion CHAT_TO_WORK_HANDOFF.md). One colour-coded health line,
  a short positive lead under the power bar, and a Show all details pop-up with the full picture; "Foundation" replaces "Starter".
  Still open from that list: 1 (power as the only headline number), 2 (swaps labelled in power), 4 (tier picks after a tier is
  passed), 6 (back button on every page), 8 (searched cards replace by job).

### Build 54 — 2 Nov 2026 — Deck Builder edits sync when a deck is closed
- Deck Builder 0.9.28: closing a deck saves it and sends the profile to the online copy on a linked device. Minimum tests
  (online_ui 39, Deck Builder quick check 12) by the owner's choice.

### Build 53 — 2 Nov 2026 — profile sync between devices
- Linked devices take the newer online profile when the app opens, and save it on the start screen, every minute and when put
  away. The profile now carries the online games list and the game in progress (single-device games; asked before it is
  continued on another device). Hosted games stay on their host (see "Paused: not finished", 4).
- Released with minimum tests by the owner's choice (listed in HANDOFF.md). Card counts unchanged.

### Build 52 — 1 Nov 2026 — iPad fix, then paused
- Deck Builder 0.9.27 (build 172): on iPad the header sat under the status bar and the frames ran under the screen's rounded
  corners and home bar. The page, the deck screen, pop-ups and the undo button now keep inside the safe area, and the deck
  screen's working area ends above the home bar. Desktop and Android look the same as before.
- Released with it (finished since build 51): the legend rule (its controller chooses which to keep), ward on activated
  abilities and ward "Pay N life", phasing, mutate, offline use after the first launch, QR pairing without internet.
- Card counts unchanged (top 1,000: 1,000; whole catalog: 21,001).

### Build 51 — 1 Nov 2026 — the top 1,000 complete
- Top 1,000: 969 → 1,000. Whole catalog: 20,892 → 21,001.
- The last 31 top cards: copy lands (Thespian's Stage, Shifting Woodland, Mycosynth Gardens), Dauthi Voidwalker (void counters),
  Kutzil, Ripples of Undeath, Return the Favor, Conduit of Worlds, Culling Ritual, Puresteel Paladin and Danitha (equip costs),
  Tibalt's Trickery, Hydroelectric Specimen, Trouble in Pairs, Archdruid's Charm, Springheart Nantuko, Life from the Loam (Dredge),
  Bloodchief Ascension and The Gitrog Monster (a "put into a graveyard" event for every way a card gets there), Inkshield,
  Buster Sword, The Soul Stone (harness, ∞), Ripples of Potential, Breach the Multiverse, Throne of Eldraine, Promise of Loyalty,
  Desperate Ritual (Splice onto Arcane), Cut a Deal, Moraug, Mechanized Production, Kardur.

### Build 50 — 1 Nov 2026 — batch 2
- Audit made honest: keyword lines are read without reminder text, so about 580 cards with by-hand keywords are no longer counted
  as automatic. Honest build 49 figure: 20,226. Build 50: 20,892 (+666). Top 1,000: 944 → 969.
- Engine bug fixed: "Target creature gets +X/+X and gains …" dropped the +X/+X (about 140 cards).
- Keywords: Bushido, Rampage, Afflict, Flanking, Battle cry, Annihilator, Dethrone, Melee, Mentor, Training, Evolve, Fabricate,
  Living weapon, Renown, Soulshift, Extort, Echo, Cumulative upkeep, Ingest, Backup, Myriad, Enlist, Provoke, Champion, Umbra armor,
  Outlast, Embalm, Eternalize, Transmute, Reconfigure, Craft, Disturb, More Than Meets the Eye, Prototype, Bestow, Surge, Strive,
  Read ahead, Amplify, Tribute, Ascend, Split second; plus many top-list wordings.

### Build 49 — 1 Nov 2026 — batch 1
- Known bugs fixed: extra mana of another colour (Utopia Sprawl, Wild Growth on a non-Forest, Fertile Ground); "you may tap or
  untap" no longer offers "Neither" after the yes/no.
- Gift, Hideaway, Imprint, casting copies, abilities granted until end of turn, Entwine, Escalate, Spree, Replicate, Casualty,
  Bargain, Offspring, Squad, and top cards (The Ozolith, Etali, Braids, Sevinne's Reclamation …). Top 1,000: 924 → 944.
- UI fixes (device check, 28 Nov): the Generate panel's built-in start state (Apex, Best overall on) overrode the saved/first-time defaults, so it showed Best+Apex after every page load; start state now carries none of them (ui/base.js). Analyze this build scored the deck without the shared evaluation (no saved practice games/strength/reference pin), so it could differ from the power bar and Build stats; complete decks now use evalFor. Tests UI-GEN-INIT-01, UI-AN-SCORE-01; DEVICE_CHECKS item 6 reworded (the setup pop-up's Theme first switch appears once a commander is chosen).
