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

(nothing waiting)

## To Chat

- **Deadpool, Trading Card is fixed in 1.0.40** (29 Dec): the text box exchange works in games, with tests; Free Play → Try a card sets him up
  with any creature. 88 other cards were falsely counted as automatic; the owner decides about them.
- The Deck Builder does not understand the exchange yet. Reported to the owner; scores and picks change only after the owner's yes.
- Build 140's details are in `ROADMAP.md`.
