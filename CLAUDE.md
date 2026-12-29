# Working rules (owner, 12 Nov 2026)

## How to work
- **One session is the orchestrator.** It plans, delegates, merges, tests and ships. Sub-agents do the work.
- **Delegate to the cheapest model that can do the task.** Haiku for searching, reading, running tests, mechanical edits;
  Sonnet for normal coding; Opus/Fable only for hard design or debugging. Give each agent a short, self-contained brief that
  points at exact files (see `rebuild/INDEX.md`), not "read the codebase".
- **Few agents at once.** Parallel agents share one usage limit; on 12 Nov eight agents hit it before writing any code.
  Each with a narrow task, and **keep several busy at all times** (owner, 13 Nov: "Multiple agents
  should be working all the time"): when one finishes, start the next roadmap task. No filler work (owner, 14 Nov): if nothing real is free, run fewer agents;
  speed and clean-up work waits for step 4. **Up to four at once; only one on card
  rules** (owner, 13 Nov) until every roadmap item except judgement and optimisation is done.
- **Repetition burns tokens.** A command or check run more than twice becomes a skill (`.claude/skills/`) or a script.
  Existing: `deck-test` (Deck Builder tests), `release` (shipping a build).
- **Compact** when the conversation is long and work is re-reading the same files.
- **Find things through `rebuild/INDEX.md`**, then read only the lines needed (grep, `sed -n a,bp`). Don't skim whole files
  or the long docs (HANDOFF.md, PROGRESS.md, deck/ROADMAP.md are logs; read only the section you need).
- **Answers: short and to the point**, unless the owner asks for more.

- **Roadmap items: decide wording and layout, ask on results** (owner, 13 Nov). Wording, layout and small UI choices inside a
  roadmap item: pick the sensible option, build it, report what you chose ("I don't want to make the decisions twice").
  Ask first (owner, 13 Nov: "I don't want you making the calls on your own") on anything that changes results or picks
  between approaches: scores, ratings, generator or upgrade picks, benchmark trade-offs, other chats' pending choices.
  Ask first for anything off the roadmap. **Push every build live (`main`) once it is proven bug free** (owner, 14 Nov),
  no separate yes needed.

- **Usage aware** (owner, 21 Nov, after the weekly limit ran out): batches again, several agents allowed, but don't burn the
  usage at once: never run a large job alongside several smaller ones; prefer one large job alone, or a few small/medium ones.
- **Batch releases** (owner, 13 Nov; back on 21 Nov): group changes into one build so the full suite runs once per build, not per change, but
  keep batches small enough to pin a bug to its change: about 3-5 small items, or one large item on its own. Targeted tests
  per change while working; the full run once before the batch goes live. **Never ship finished items one at a time**
  (owner, 13 Nov: "Push build updates live in batches"): collect what the agents finish on the release branch and push one
  build when the batch is full and its suites pass.

- **Batches again** (owner, 29 Dec: "Stop testing everything and start holding fixes to be released in batches again"): each fix gets a quick
  check of what it changed and waits on its branch; one test run per batch, then one release.
- **Order of work** (owner, 13 Nov; replaces "no card building for now"): (1) features and screens, (2) card rules and
  mechanics (long tail, Connive, Forage …), (3) judgement tools: deck score, card strength, mana rules, reasons, Fix picks,
  generator picks, game-plan awareness: last of the real changes, so new mechanics never force rework, (4) optimise all code.
  Judgement work in progress was parked in `rebuild/wip/` (see its README). See `rebuild/ROADMAP.md` "Order of work".
- **Device checklist** (owner, 13 Nov: "compile this until the end because it keeps changing"): every build that changes
  something a phone or iPad shows adds its checks to `rebuild/DEVICE_CHECKS.md`; don't send it to the owner until the
  roadmap is done. Exception (owner, 16 Nov): once only long-tail card fixes remain, run the device checklist and the other
  final checks on everything except the card interactions being worked on and what they can affect.
- **No waiting on the owner for QA** (owner, 28 Nov: "do not wait on me for qa verification anymore. i will tell you when something is wrong"): don't list or hold work for owner checks; run our own (emulated) checks as part of testing; `rebuild/DEVICE_CHECKS.md` stays as the record of them.
- **Card corrections wait for the owner** (owner, 22 Nov): when only card corrections are left (card data, rules long tail, batch 6), consult the owner before starting them.
- **This session also runs the other chats' tasks** (owner, 13 Nov), including the rules long tail and `team/apex2`.

## Owner's rules (summary; full list in rebuild/HANDOFF.md section 2)
- Ship only fully tested batches; anything that makes something worse is discussed with the owner first.
- Never undo another session's work: `git fetch` and build on `origin/main` before pushing.
- Every push updates PROGRESS.md; release steps are in the `release` skill.
- The rules long tail (rebuild/src/engine, ~9,670 cards left): map in `rebuild/INDEX.md` "Rules long tail"; owner's rules for it:
  batches of 500 newly automated cards, check in after each; misread cards go back to by hand and must then be fixed.
