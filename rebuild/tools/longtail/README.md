# Long-tail tools (build 101)

Which wordings keep cards "by hand", grouped so a batch of rules can be chosen. Set `LT` to a work folder (default
`/tmp/longtail`) with `data/` and `out/` inside it; run from `rebuild/`.

    curl -s https://api.scryfall.com/bulk-data/oracle-cards        # take jsonl_download_uri -> $LT/data/oracle.jsonl.gz
    node tools/longtail/prep.mjs $LT/data/oracle.jsonl.gz $LT/data  # Commander-legal cards by EDHREC rank, 4 chunks
    sh tools/longtail/audit.sh base                                 # full audit (about 8 minutes) -> $LT/out/base.json
    sh tools/longtail/cl.sh base                                    # failing sentences -> base.patterns.txt, base.clauses.txt
    sh tools/longtail/sub.sh names.txt tag                          # audit only the named cards (seconds)
    node tools/longtail/p.mjs "Sentence." "Another."                # how a sentence compiles
    node tools/longtail/review.mjs fixed.txt base                   # how each newly automatic card's sentences compile

After a change: run `audit.sh` again and compare with the baseline both ways (newly automatic, and cards that went back to
by hand). Read the compiled effects of every newly automatic card (`review.mjs`) before counting it.
    node tools/longtail/cardfx.mjs names.txt                        # every trigger/ability/spell of each card as compiled

Batch 2 review checks that found real misreads (worth repeating each batch): "its power" / "that creature's power"
(whose power?), "that player" inside "each player …" (per player, not once), "it" after a token is made, counts
that compiled to a fixed number, and spells whose "it" fell back to the spell itself.

Ledger (22 Nov): `node tools/longtail/ledger.mjs --audit $LT/out/base.json --clauses $LT/out/base --oracle $LT/data/oracle.jsonl.gz`
(after audit.sh and the clauses step of cl.sh) writes ledger.jsonl.gz (tier a verified / b unverified / c by hand per card),
ledger-summary.json and GROUPS.md; groups come from ledger-rules.mjs. After a batch, append its newly passing cards (read) with
`ledger.mjs --make-reviewed old-audit.json new-audit.json`.

Phase 14 batch 1 (8 Dec) review checks that found real misreads: "return it to its owner's hand" said by a permanent (the dying
creature, or itself on the battlefield), abilities that only work from the command zone / graveyard (the audit probes the battlefield
only, so Oloro still reads "never fires"), "that many" after excess damage or a life exchange, "Add {C} for each …" that compiled to
nothing, a target that swallowed "and remove …", and "then gains N life" losing its player. Also diff the compiled effects of the
already-automatic cards against the baseline (a fix to a shared reader changes them too) and read every change.

Phase 14 batch 2 (8 Dec) review checks: a permission sentence after something that is not an exile (falls back to the older reading),
an opponent's top cards exiled with no permission after it (Maralen: by hand), "you may play it if you control …" (checked when
playing: by hand), two targets in one exile sentence read as one (The Spot, Don & Leo: by hand), and "that many" with no amount to read
(sweep the automatic cards whose compiled effects read thatMany / eventAmount, by context: spell, activated cost, trigger event).

Phase 14 batch 3 (9 Dec) review checks: "you may" in front of a reading that drops it (Virtue of Courage: now asks), "it" after
another instruction (Ib Halfheart: the sacrificed Goblin, by hand), and filters the card-word reader got wrong (", or" lists needed
every word). Trigger halves that fire only from the graveyard or for an attached creature: check them with a queueTriggers test.

Phase 14 batch 5 (13 Dec) review checks: what each new trigger's "it" / "that creature" / "that player" binds (game/ops.js
triggerBindings is exported: test it with the event the engine sends, tests/node/b118.mjs); keywords that swallowed a count
("token with flying for each …" made one token: older cards too, so diff the already-automatic cards as well); lines behind a mode
chosen as the permanent enters ("• Khans — …": not tracked, by hand); "its controller" after combat damage to a player (the damaged
player is bound, by hand). Running three agents at once: give each its own effects-b115<x>.js and its own test file (tests/node/b1NN.mjs,
digits only, or freeze-check refuses it) and merge the shared hooks in effects.js by hand.

Phase 14 batch 6 (13 Dec) review checks: who "that player" / "its controller" is for becomes-target triggers (the targeting player);
"it doesn't untap" with nothing targeted (was silently doing nothing: check effects that bind `lastTarget` with no target in the
whole text); ability words that gate an ability ("Max speed — …") are not checked by the engine, so keep such lines by hand unless
the condition is read. Guardian of Tazeem's "If that land is an Island" reads the target, not the land (older, not fixed yet).

Phase 14 batch 7 (13 Dec) review checks: a roll with a results table ("1-9 | …", "1 or 2 — …") was counted automatic while the
table did nothing (20 AFR cards): table lines are statics the audit calls "unverified", so check a card's unverified lines whenever
an ability's effect only sets something up (rolls, choices). Two agents may take the same family (Chart a Course, Unleash Fury):
keep one reading at merge.

Phase 14 batch 8 (13 Dec) review checks: cardfx hides "you may" (yes/no) conditions and an else part that follows them: probe the
clause with p.mjs before calling it a misread (Yawgmoth Demon). A wording rewrite ("you create X" -> "Create X") can route cards into
an older reader with its own gaps (Blood tokens with no ability, "land creature" tokens): fxdiff catches it, so always read fxdiff.

Phase 14 batch 9 (13 Dec) review check: a new effect that can fail to happen (an empty hand, nothing to pick) must set
bindings.__notDone so a following "If you do" (condition test 'done') holds back the reward.

Phase 14 batch 13 (14 Dec) review checks: a mass return to the battlefield that can bring back Auras stays by hand; comma lists of
only "nonX" adjectives are one set. The audit now takes about 2.5 hours (chunk 0 is the slowest).

Phase 14 batch 12 (14 Dec) review checks: a colour word before "creatures" is a colour (color:G), never a subtype; a target
"with mana value X" is not checked by requirements.js, so those stay by hand; "unless you pay {N} for each" stays by hand.

Phase 14 batch 11 (14 Dec) review checks: cardfx drops a leading "you may", so a reader that only fails without it still shows
there (The Meep); an empty note before a delayed "that creature" means the choice read as nothing (Dwarven Sea Clan).

Phase 14 batch 10 (13 Dec) review checks: a "set" reader must not take "the creature you control" (one chosen creature) as every
creature; capitalised words are only types when they are real subtypes; a sentence with two targets getting different counters must
compile both or stay by hand; read fxdiff for already-automatic cards that a broad new check empties (narrow it rather than lose them).

Phase 14 batch 14 (14 Dec) review checks: an "it becomes …" right after a target check (b113-ref-is on targetN) changes that target, not the event card; a single exiled library card sets lastMoved so "If it's a land card" reads it; a plain "Untap up to N lands" keeps the player's pick (only "You untap …" and comma lists untap automatically). Modal cards print no lines in cardfx: probe each mode with compileEffectText.

Phase 14 batch 15 (14 Dec) review checks: a short-name expansion must not touch token names or prefixes ending in a lowercase word; "double … counters on that creature" binds the target, not the event card; a return after an exile reads the exile zone (fromExile); "its controller" after "enchanted creature is dealt damage" is the wrong player (by hand). Before widening a by-hand rule, sub-audit every automatic card it matches (sw25: a first "that player controls" rule sent 58 good cards back; the fix was to enforce it in requirements.js instead).

Phase 14 batch 16 (15 Dec) review checks: "If that land is …" after a damage target checks the land that entered (eventCard), not the target. Unenforced static lines (Crown of Convergence's colour anthem) stay counted as before, like Vampire Nocturnus. clauses.mjs shard 2 is slow: a few cards (All Will Be One, Sower of Discord) take about 2 minutes each.

Phase 14 batch 17 (15 Dec): no misreads among the 54 new cards. When cl.sh shard 2 lags, run clauses.mjs with parts 2, 6 and 10 of 12 in parallel to see which cards are slow.

Phase 14 batch 18 (16-17 Dec) review checks: "Exhaust —" abilities must be once per object (ops.js exhaustedB128); "each other creature" after a target means other than the target (exceptBind). From batch 19 on (Aaron, 16 Dec), agents get cards in EDHREC rank order from rN.clauses.txt, not mechanic families.

Phase 14 batch 19 (17 Dec): first popularity batch (top 300 by-hand cards by EDHREC rank, round-robin to agents A/B/C). +53. Agents tend to finish their list in under an hour and skip many: give each agent rest.txt too and expect about 15-20 cards each.
Phase 14 batch 20 (17 Dec): second popularity batch, +62 (2 back). Review checks: a bare "choose a number" needs "the chosen number" in the same text; a kicker {X} trigger is not the cast X.
Phase 14 batch 21 (17 Dec): third popularity batch, +48. Review found three old misreads by probing agents' notes: "Exile target player's graveyard" (permanent target), two different counters on two objects (second half dropped), null amounts. Always probe the "pre-existing bug" notes in agent reports against the automatic list.
Phase 14 batch 22 (17 Dec): fourth popularity batch, 62 new, 15 older misreads back. The fxdiff of older cards caught a whole family (animate keywords swallowing "base power and toughness 4/4" made 0/0s): scan the fxbase dump for structural smells too, e.g. two target requirements with one bind, or eventPlayer in a spell with a target player.
Phase 14 batch 23 (18 Dec): fifth popularity batch, 69 new, 14 older back. A scan of the base dump for "eventCard" in spells/activated abilities with one permanent target found nine old misreads ("it" = source); fxdiff then showed the rule also hit cards with no permanent target (Sleeper Agent): keep each rewrite to the case it was built for and read the fxdiff.
Phase 14 batches 27-30 (19 Dec): four popularity batches audited together, 237 new, 30 older back (target scopes with "if", copy riders). When two agents may write a reader for the same wording, grep effects-b1*.js first; an agent duplicated Switcheroo.
Phase 14 batch 26 (19 Dec): eighth popularity batch, 65 new, 2 older back (several different tokens in one sentence read as one token). Probe modal cards for choices that depend on an earlier mode (entwined Tooth and Nail).
Phase 14 batch 25 (18 Dec): seventh popularity batch, 82 new, none back. Agents' "old bug" notes found the counter-choice and can't-be-regenerated misreads; probe them every batch.
Phase 14 batch 24 (18 Dec): sixth popularity batch, 86 new, 6 older back ("target A and target B" read as one target: Decimate). Check the fxbase dump for requirement scopes containing " and target ".

Phase 14 batch 31 (19 Dec): 53 new, 8 older back. Before a post-check guard goes in, list every automatic card it would hit and probe them: the first "counters on it after a target" guard also hit Shrine of Burning Rage, Heliophial, Aria of Flame and Goblin Razerunners (good reads of the source's counters).

Phase 14 batches 32-36 (19 Dec): one audit for five batches (r39), 255 new, 20 older back, 17 older fixed. An agent note about one card ("deals 3 damage to target opponent and 1 damage to each creature") led to 34 older misreads: scan the fx dump for the same structure (here a target scope containing "and N damage to") whenever one turns up.

Phase 14 batches 37-41 (20 Dec): one audit (r40), 278 new, 2 older back. Agent notes about "old bugs" keep paying off: "copy of … It gains haste" (haste on the original) and "target player and each creature that player controls" were both found by agents probing nearby wordings. A full audit was killed once by an agent's `pkill -f rules-audit`: briefs now forbid pattern kills.

Phase 14 batches 42-44 (20 Dec): one audit (r41), 113 new, 1 back. The cardfx dump strips "you may", so whole-text readers that start with it print empty or partial effects there: probe the real text (pm.mjs / p.mjs) before calling a card misread. A one-card look ("If it's a creature card with mana value 3 or less") silently dropped its "with" limit: grep for optional groups like `(?: with [^,]+)?` in readers, they drop conditions.

Phase 14 batch 45 (20 Dec): audit r42, 46 new, 2 back. cardfx.mjs prints empty effects for most whole-text readers; /tmp/fx2.mjs-style dumps (analyzeDefinitionSupport, then t.compiled) show what the game really runs. Agents now write their own mini audit (miniC.sh) when mini.sh is missing.

Phase 14 batches 48-54 (21 Dec): audits r45 and r46, 305 new, 9 back; the second pass over the popularity list is done. Agents'
"old misread" notes found live bugs again (land-type target scopes became "forest creature"; "and all other … with the same name"
stayed inside the target scope). A scan of compiled target scopes for swallowed "and all/each" words (/tmp/scopescan.mjs style) is
worth repeating after each pass. A waiting loop `while pgrep -f 'rules-audit.mjs …'` matches its own command line and never ends:
wait on the shard PIDs instead.

Phase 14 batches 70-71 (29 Dec): fourth pass from r49's by-hand list (4,107). Some trigger cards take 40-150 seconds each in
analyzeDefinitionSupport (Karmic Justice, Shelob, The Millennium Calendar …; also on the 22 Dec code), so a mini audit that
includes one can time out with no output: time the list first and leave the slow ones out.

Phase 14 batches 55-69 (21 Dec): third pass by popularity, low yield (about 10-45 cards a batch past rank 7,000). Card work stopped
there (Aaron 21 Dec). Review keeps finding live bugs in costs and restrictions the game silently skipped (free sacrifice costs,
unchecked "Activate only" lines): a scan for cost and restriction words a card has but its compiled ability lacks is the best next check.
