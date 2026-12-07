# What's new sheet

The first time the home screen opens after an update, a short sheet lists the newest entry of `notes.json`. One tap
dismisses it; it comes back only when a newer entry ships. A "What's new" button at the bottom right of the home screen
always reopens the newest entry (owner, 6 Dec: players can look again at how to use a new feature). Help (Ask the Judge) has a "What's new" button that reopens it
any time, with the last few entries.

## Release step (every release)
1. Add an entry at the top of `notes.notes` in `notes.json`:
   `{ "id": "<VERSION from src/version.js>", "date": "YYYY-MM-DD", "items": ["…", "…"] }`.
   2 to 4 items, the biggest changes a player will notice, one plain sentence each, no build numbers or code names.
   An item can be `{ "text": "…", "open": "my-decks" }` to add a "Show me" button that goes there: build, my-decks,
   collection, search, buy (Deck Builder pages) or play (Play Game). Use it whenever the feature has a place to show.
   Reuse the release's patch notes (Project status `status/current.highlights`) where they fit.
2. A release with nothing a player would notice may skip the entry; the sheet then stays quiet.
3. Keep the newest 10 entries; drop older ones.

## How it decides
- localStorage `cc.whatsnew.seen` holds the id of the newest entry already shown. A different newest id shows the sheet.
- A brand-new player (no seen id and welcome finished in the last hour, or never) is marked as seen silently, so the
  first launch shows the welcome, not a change list.
- Code: `whatsnew.js` (called from `src/ui/screens/landing.js`), styles in `styles/home.css` (`.modal--whatsnew`).
