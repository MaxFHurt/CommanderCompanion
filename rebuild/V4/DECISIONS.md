# V4 decision log (newest first)

| Date | Decision | Owner's words / source |
| --- | --- | --- |
| 2026-12-06 | When the V4 work is done, every version players see says 1.0 (game home footer, game Settings, Deck Builder). Final step of Phase 13; internal build numbers may stay for update checks and caches. | "I want to be clear. When the current work is done every version of the app should say 1.0" |
| 2026-12-06 | No need to space out builds: everything finished and tested goes into one build (full suites still run on the combined build). Tests may be split across parallel runs. | "No reason to space out the builds. They can all go in 128 if they're done"; "you can break down tests to different agents too" |
| 2026-12-06 | Deck-first home screen approved ("looks good" on the mockup): Build a Deck / My Decks jewels, Collection / Card Search / Buy List, then Play Game, Continue Game, Profile, Settings, Help. `src/ui/screens/landing.js` and the new `styles/home.css` may change (freeze-check exception); no gameplay file. | owner, thread "Restructure landing page around deck building" |
| 2026-12-06 | Buy List: existing grouped export renamed Compare Options; new Export Confirmed Purchases for TCGplayer Mass Entry (confirmed cards only, never unchosen swaps; copies across "keep assembled" decks minus owned copies once; exact printing kept or flagged for manual selection, never substituted). Acceptance test in ROADMAP.md "Buy List". | Owner's message, 6 Dec 19:25 ("Keep the existing grouped export for comparing cards, but label it **Compare Options** …") |
| 2026-12-06 | (8) "On theme" has two definitions, both supported: by set (the printing's set is in the deck's set family) and by universe (curated `deck/data/universes.json`: universe to sets, characters, treatments). We write our own universe data. | "\"on theme\" should be definened two ways by sets and by universes. if we need to create our own definition for that we should." |
| 2026-12-06 | (9) No retailer pricing. Prices stay the market estimate, updated once a day, and the UI says so. | "prices should update once daily and just say so. as it is now" |
| 2026-12-06 | Audit approved; Phase 02 first workload approved (baseline, freeze check, master docs, profile versioning, drafts until saved, build contract reader, Spider-Man known-gap test). | "Yes yes yes" (to decisions 1-3 of the audit) |
| 2026-12-06 | Game-side card work (rules long tail, verifier `wt/verify1`, batch 6) stays paused until the future gameplay phase (14). | same |
| 2026-12-06 | Release stamps only may change in frozen files: `src/version.js` (VERSION, BUILD_DATE), the `sw.js` CACHE name, `build.json`, `precache.json`. Enforced by `freeze-check.sh`. | same |
| 2026-12-06 | V4 directive: Deck Builder first; gameplay frozen (only external navigation and entry points may change); tutorials last; generated decks are proposals until Confirm & Save; strict restrictions never silently broken. | V4 Master Development Directive |

Open (audit section 15, not yet answered): 4 drafts pulled into Phase 02 (built in this batch as part of the approved
workload), 5 installed-app start page, 6 strategy checks vs imitation metrics, 7 thresholds and benchmark commanders,
(8 and 9 answered above), 10 natural-language intent, 11 rewrite of CLAUDE.md for V4, 12 open owner inputs.
