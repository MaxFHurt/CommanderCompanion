# Chat to Work Handoff

The message board between the **planning chat** (a regular Claude chat) and the
**work session** (Claude Code, which builds and tests the app). Keep it short:
replace old entries instead of adding to them, and delete anything no longer relevant.

## How to use

- **Chat** (planning): write decisions and requests under *To Work*. Plain words,
  one line per item, numbered. The owner copies them into the work session.
- **Work** (building): reads *To Work*, builds, tests, and replies under *To Chat*
  with status, then clears the items it finished.
- The full plan, rules and open decisions live in `ROADMAP.md`. Don't copy them here.

## Current state

- Live: **Build 140**. All tests pass; benchmark agreement@5 0.244 / 0.303 / 0.292 (best yet).
- Build 140: synergy ceiling settled, over-budget warning in the card window, The Soul Stone and mass reanimation read as ways to
  win, score blind spots fixed (Kozilek-style picks), alternatives may match the card going out, fewer extra ramp cards in
  generated decks, a background search of every card for Highest score, and the iPhone upright layout fixed.
- Open questions for the owner are in section 0 of `WORK_SESSION_HANDOFF.md`.
- A new work session starts from `WORK_SESSION_HANDOFF.md`.

## To Work

**MAJOR (owner, 28 Dec 2026): Deadpool, Trading Card does not work properly in the game.** Owner: "Deadpool itself as a card does
not interact properly during the game. And it is impossible to test that. So I don't see how we could generate a good deck
with it." The owner wants to start on this right now.

Card: "As Deadpool enters, you may exchange his text box and another creature's. / At the beginning of your upkeep, you lose 3
life. / {3}, Sacrifice this creature: Each other player draws a card."

What the planning chat found by reading the code of 1.0.39 (not played in the app):
- **The text box exchange, the whole point of the card, looks not built.** Nothing in `rebuild/src` handles exchanging text boxes.
- **The app thinks it is done.** `analyzeDefinitionSupport` (`src/engine/abilities.js`) files the "As Deadpool enters" line as a
  supported static ("replacement/entry") with `asEnters: null`, and `fullyAutomated: true`; `tools/rules-audit.mjs` counts the card
  as 100% automatic. So the player is probably never asked, and no audit flags it. The life loss and the sacrifice are read.

1. **Confirm it in a game first:** cast Deadpool with other creatures out and record what happens.
2. **Build the exchange:** as he enters, optionally choose another creature (any player's); the two swap all rules text. Each then
   has the other's abilities, so his upkeep loss and sacrifice ability move to the other creature, under its controller. Names,
   types, power and toughness stay. Check the details (entry timing, abilities of the gained text, copies, how long it lasts,
   either one leaving) against the Comprehensive Rules (701.10, layer 3) and the card's rulings.
3. **Make it testable:** an easy way to set up Deadpool plus a chosen creature on the board, for the owner to try, and automatic
   tests (swap with own creature, with an opponent's, declined, no other creature, leaving and recasting).
4. **Fix the false "automatic" reading:** an "As ... enters" line nothing carries out must be reported as a gap. List the other cards it
   was hiding, and ask the owner before starting on those.
5. **Then the deck side:** check whether the generator, deck score and practice games understand the swap (creatures worth
   taking text from, creatures to hand the drawback to, ways to replay him). Report first and ask the owner before
   changing scores or picks.

## To Chat

(nothing waiting; Build 140's details are in `ROADMAP.md`)
