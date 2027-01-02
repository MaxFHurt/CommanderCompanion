# Phone and iPad checks (kept up to date with every build; the owner runs it once, at the end of the roadmap)

## Settings → Backup (recovery email)
1. ☐ Settings → Backup → Online, link an email to your profile key → expect a message that the email is linked.
2. ☐ Open the recovery link from that email on the phone or iPad → expect the app opens and offers to bring back your profile key.
3. ☐ Ask for a recovery email a third time within an hour → expect a clear "try again later" message, no crash.

## Generate panel (Deck Builder)
- 1.0.24: Generate from a commander, type a name with the keyboard open: whole results show above the keys, the rest scroll, the page does not zoom in.
- 1.0.24: More settings → Card sets and universes is one drop-down (no year lists); each pick becomes a chip with ×. The window's × stays beside the title, also with the page zoomed to 150%.
4. ☐ Open Generate on a deck, pick a price level other than Mid, close Generate and open it again → expect the same price level is still picked.
5. ☐ Pick a different mode, leave the deck and come back to Generate → expect the mode you chose last is still picked.
6. ☐ Create a new empty deck, let the setup pop-up appear and choose a commander in it → Theme first appears switched on (it needs a commander). Then Generate from a commander (first time on a device) → Theme first on, Best overall off, price = the open deck's level (else Mid).
7. ☐ Generate a deck from a theme at a price level other than Apex → expect the new deck keeps that price level and the theme (not Apex).
8. ☐ Generate a second deck straight after the first → expect the same theme and price level carry through.

## Decklist pictures
9. ☐ Open a long deck on mobile data and scroll down the list → expect pictures fill in within a few seconds per screen, no long blank rows.
10. ☐ Scroll fast to the bottom of a long deck and back to the top → expect the page stays responsive and the pictures are still there.

## Power bar and Build stats
11. ☐ On Upgrades, tap the power bar → expect its pop-up to give the deck’s power (the bar value), the deck score and the Apex build's score, and that deck score to match Build stats.
12. ☐ Swap one card, then check the power bar and Build stats again → expect both to move the same way (both up or both down), by a similar small amount.
13. ☐ Open and close the card window, or change the sort, and look at the pictures → expect pictures stay on screen and do not go blank or reload.

- Next batch (2 Jan): My Decks shows "Power N%" on every deck's picture; scores still missing fill in one deck at a time while the list stays usable, and each matches the deck's own page.

## Layout (build 108)
14. ☐ iPad held upright, Deck Builder → expect the logo and "Deck Builder" title never overlap the buttons at the top.
15. ☐ iPhone held sideways, open a deck → expect one row of deck buttons that scrolls sideways, with the last button faded at the edge.
16. ☐ iPhone held sideways, Deck Builder → expect nothing hidden under the notch or the rounded corners.
17. ☐ Open a card's window from an upgrade → expect Take out and Put in tiles the same height.
18. ☐ A deck with a long card name (e.g. a card with two names) → expect the name ends in "…" instead of running off the row.

## Card rules (build 108)
19. ☐ Play a card that connives → expect the draw first, then a question asking which card to discard (the new card included).

## Any player may activate (build 110)
20. ☐ Two players: one controls Feral Hydra (or Warmonger, Xantcha), the other taps the permanent on their own phone → expect an ability button on the opponent's permanent, and using it asks the activating player (not the controller) for mana and choices.

## Land types, colours, optional damage, cost choice (build 110, batch 4 review)
21. ☐ Activate a card that makes a land "the basic land type of your choice" (Reef Shaman, Mystic Compass) → expect a question for the land and one for the type; the land then taps for that colour only until end of turn, and for its own colour again next turn.
22. ☐ Play Urborg, Tomb of Yawgmoth (or Blanket of Night) → expect every land (yours and the opponent's) to tap for {B} as well as its own colour.
23. ☐ Cast a creature with "you may have this creature deal 3 damage to target creature" (Sand Strangler) with a Desert on the battlefield → expect a yes/no question, then a target; with no Desert, expect no question at all.
24. ☐ Opponent activates your Tidal Control ("Pay 2 life or {2}") → expect them to be asked which cost to pay when they can pay either; with no lands they pay life, with 1 life they pay mana.
25. ☐ Cast Flame Spill (4 damage) on a 2/2 → expect the creature to die and its controller to lose 2 life.
26. ☐ Cast Touch of Darkness (or Sway of Illusion) on several creatures → expect them to show as black (or the colour you picked) until end of turn.

## Library searches for several cards, instead-sentences, colour keywords, Treasure mana (build 110, batch 4 sent-back fixes)
27. ☐ Play Tiamat (or Omenpath Journey, Oreskos Explorer) → expect one choose-many question listing the matching cards (several, up to the limit), names that repeat are refused, the chosen cards go to hand (or exile for Omenpath), and the library is shuffled.
28. ☐ Play Burning-Rune Demon → expect "search?" then two cards of different names; the opponent's phone is asked which one goes to your hand (the other goes to your graveyard).
29. ☐ Composer of Spring / Court of Bounty: with fewer than six enchantments (or not the monarch) expect one question offering lands only; with six enchantments (or as the monarch) one question offering creatures and lands.
30. ☐ Scion of Draco with a white, a blue and a green creature → expect vigilance on the white one, hexproof on the blue one, trample on the green one (Scion itself has none).
31. ☐ Alchemist's Talent at level 3: sacrifice a Treasure for mana, cast a spell with it → each opponent takes damage equal to its mana value; cast the same spell with lands only → no damage.
## Rules long tail, batch 5 (build 111): alternative costs, prevention, reveal-X, control-while
32. ☐ Hand holds Gush (or Daze, Fireblast, Foil, Snag) → expect an extra "Return two Islands / Sacrifice two Mountains / Discard an Island card … instead" cast option, then a question to pick the lands or cards; no mana is paid.
33. ☐ Hand holds Blazing Shoal (or another Shoal) and a red card → expect "Exile a red card (mana value X) from your hand instead"; X is that card's mana value.
34. ☐ With a Plains: Angelic Favor / Ramosian Rally offer "Tap an untapped creature you control instead"; Angelic Favor is refused outside combat.
35. ☐ Cast Scent of Ivy (or a Seer's ability) → expect a choose-many of your green cards to reveal (none allowed); the pump equals the number chosen.
36. ☐ Cleave card (Fierce Retribution): two cast options (normal, Cleave); with Cleave the bracketed word ("attacking") no longer limits the target.
37. ☐ Forfend / Thwart the Enemy / Vine Snare / Defend the Hearth: damage that should be prevented is prevented for the rest of the turn.
38. ☐ Mind Flayer, Helm of Possession, Sower of Temptation: the stolen creature returns when the condition ends (source leaves, untaps, or stops being controlled); Helm's ability is offered with an opposing creature in play.
39. ☐ Valiant creature (Heartfire Hero): targeting it with your spell gives one counter the first time each turn only.
## Rules long tail, batch 5 part B (build 112): prepared
40. ☐ A prepare creature that "enters prepared" (Spellbook Seeker // Careful Study): once it is on the battlefield its details say "Prepared", and a card named after its spell (Careful Study) appears in your exile, castable for its own cost.
41. ☐ Cast that exile copy → it resolves, the creature is no longer prepared, and the copy is gone (not in the graveyard). In hand, the card offers only its creature face.
42. ☐ Grave Researcher (or any "becomes prepared" trigger) → after the trigger the creature shows "Prepared" and the copy appears in exile; if the creature leaves the battlefield the copy disappears.
43. ☐ Empower Jace (Countersculpt, Theorist's Sanctum): a blue "Jace" planeswalker token appears with the loyalty given; a second empower adds to the same token; its −1 (surveil) and −3 (draw) abilities can be used.
44. ☐ Endure (Fortress Kin-Guard): as the ability resolves you are asked "+1/+1 counters on it" or "a white Spirit token" of that size.
45. ☐ Cipher (Hidden Strings, Last Thoughts): after the spell resolves you may pick a creature; the card goes to exile, and when that creature deals combat damage to a player you are offered a free copy.
46. ☐ Harmonize (Wild Ride): the card in your graveyard offers "Harmonize"; casting it asks which untapped creature to tap (or none) and the cost drops by its power; afterwards the card is in exile.
47. ☐ Day and night: with a daybound werewolf in play the turn header shows "· Day"; after a turn with no spells it shows "· Night" and the werewolf shows its back face.
48. ☐ Thoughtlace-style "target spell or permanent" and Unsubstantiate / Venser: spells on the stack are offered as targets.
49. ☐ "Gains your choice of …" (Butcher of the Horde, Steel Seraph): you are asked to pick one keyword, and only that one is granted. "+1/-1 or -1/+1" (Endling): a yes/no picks which.
50. ☐ Hero of Bladehold / Leonin Warleader attacking: the new tokens appear tapped and already in the attack (shown attacking the same player); Fire Navy Trebuchet's token is named Ballistic Boulder.
## Accounts (build 110)
A1. ☐ First open after the update → expect Sign up / Sign in / Skip. Choose Sign up with your email → a 6-digit code arrives (check spam) → type it in → your decks, stats and playmats are all still there.
A2. ☐ Close and reopen the app → expect no sign-in again.
A3. ☐ On a second device: Sign in with the same email → expect your profile loads by itself, no key asked.
A4. ☐ Settings → Backup → Account shows your email; Sign out → the profile stays on the device.

## Gameplay screen: seats, status light, turn buttons, log (visual rebuild, structure before the art)
G1. ☐ 4-player game on iPhone (landscape): the opponent across the table is in the centre above your battlefield with their cards; the other two are small seats left and right of it. Your board, lands and hand stay visible.
G2. ☐ Tap a left or right seat → that player moves to the centre and the old centre player takes that side slot. Tap the centre player's name → their board opens.
G3. ☐ The round light beside each life total: green normally, yellow while a "this turn" / "until your next turn" effect is on that player, red with poison. Tapping the light opens that player's details and never moves the seats; it is easy to hit with a thumb.
G4. ☐ Your turn: only the buttons you can use show (Main 1: Combat and End Turn; combat with attackers: Attack, Next Phase, End Turn; Main 2: End Turn). Someone else's turn: none, unless you can respond (Pass). End Turn early still asks to confirm.
G5. ☐ iPhone: the log shows the 3 newest lines; tapping "Game Log" opens the full log. iPad: the longer log stays.
G6. ☐ Stack, Undo, Board, Table and Host Tools / Edit Game / Challenge sit under the log and open as before.
G7. ☐ Same checks on iPad (landscape), and on iPhone in portrait if the game is played that way.
## Playmats, palette and life dice (visual rebuild, step 1)
M1. ☐ Profile → Playmats and Dice → expect 33 playmats and 33 dice (plus Match playmat); the Amethyst mat and die are open, every other one is locked and reads "Earned at random from achievements and games/wins". The picker also says "Next playmat in N games, next die in N wins". No upload button anywhere.
M2. ☐ Rewards are drawn at random, once, and kept: every achievement earned gives the next reward, alternating playmat, die, playmat, die …; every 3 games played a random locked playmat; every 2 wins a random locked die. Nothing repeats. Earn one, close and reopen the app → the same reward is still there; on a second device with the same profile → the same rewards, and nothing is taken away. Tap an unlocked one → "In use"; the menus take it. Reopen the app → still selected.
M3. ☐ Life dice: pick an unlocked die → it stays when you change the playmat. Match playmat is the default and shows the die of the playmat's palette even while that die is still locked. Profile → Achievements shows "Level N of 29", a progress bar, "Next achievement: a playmat" (or a die), "Next playmat in N games, next die in N wins", and the rewards the achievements have drawn so far ("Achievement 1: Ember playmat").
M8. ☐ The 25 reward playmats and 25 reward dice: their pictures show in the picker (they load when the picker opens, not at install; check with Wi-Fi off once after installing that the first eight still work). A reward playmat shows its own picture behind the menus: the wide iPhone picture on an iPhone held sideways, the iPad one on an iPad; turning the device switches. Its buttons and header take the nearest of the eight palettes (list in the report).
M4. ☐ A profile that had an uploaded playmat before this build opens with Amethyst and nothing missing. Player setup and Table Tracker setup list only unlocked mats.
M5. ☐ Phone and iPad: the picker fits without sideways scrolling and the thumbnails are easy to tap.
M6. ☐ Reward pop-up: finish a game that earns a mat or die → back on the main menu a pop-up names it with its colour; "Equip now" opens Profile → Playmats and Dice, "Later" closes it. It never shows during a game, and not again afterwards, also on a second device with the same profile. Several at once → one pop-up listing them. An existing player opening this build gets no flood of pop-ups for rewards they already had.
M7. ☐ Achievements: play a 4-player game, an online game (host and join), a Table Tracker game, a game as judge; win by commander damage / poison in Table Tracker; build, import and upgrade a deck in the Deck Builder, load a precon and play it → each earns its achievement (open Achievements to check; the Deck Builder ones show after going Home). Win 2 games in a row, and play on 3 days in a row.

## Theme and headers (visual rebuild, stage 1)
V1. ☐ iPhone and iPad (landscape): Landing shows the title plate "Commander Companion", the crest, Start Game and Continue Game jewels, then Profile, Deck Builder, Settings, Help and a small ornament, all centred, nothing under the notch or home bar.
V2. ☐ No saved game: Continue Game shows the grey (disabled) jewel and does nothing. Start a game, go Home → Continue Game lights up and resumes it.
V3. ☐ Every small button (Back, Profile, Settings, Help, dialog buttons) is easy to hit with a thumb and none overlap.
V4. ☐ First launch (or a fresh install): Welcome shows a "Welcome" plate and one panel with Sign up, Sign in and Skip; signing in opens in the same panel.
V5. ☐ Start Game: Choose Game Mode shows three panels (Guided Play, Free Play, Table Tracker) and Back; each opens the same options as before.
V6. ☐ Profile, Settings, Help (Ask the Judge), Playmats and Dice and every other dialog: the title sits in the metal plate at the top, long titles shrink or end in "…" inside the plate, Back is a steel button with the word Back.
V7. ☐ Settings: Learning tips and Send rule corrections show a metal switch that flips when tapped.
V8. ☐ Buttons look pressed while held; a selected choice (e.g. the current guidance level) is lit.
V9. ☐ Change the playmat (Profile → Playmats and Dice) → menus show that playmat behind them and its colour on buttons, plates and panels. Open the app offline afterwards → the chosen palette still shows (first open of a new palette needs internet once).
V10. ☐ The game and Table Tracker screens look as before apart from the buttons and dialogs.
V11. ☐ Turn the phone upright on any menu screen → it lays out upright; in a game or the Table Tracker the rotate message shows.

## Gameplay screen (visual rebuild, stage 2)
V12. ☐ iPhone, a game in progress, held sideways with the notch on the left, then on the right → the metal frame and playmat reach all four screen edges; no button or text sits under the notch, in the rounded corners or on the home bar.
V13. ☐ iPhone and iPad: your commander, name, "Commander · Tax", the die with your life, the status light and Lib sit at the bottom left; Grave, Exile, Tokens and Attach. below them each open that zone.
V14. ☐ Lose or gain life → the number on your die changes at once; an opponent's die does the same on their seat. Choose a different die (Profile → Playmats and Dice) → every die changes, the playmat does not.
V15. ☐ Status lights: green when healthy; give a player poison (Host Tools) → their light turns red; a "can't play lands this turn" effect → yellow. Tapping a light opens that player's details and does not move the seats.
V16. ☐ Tap a side opponent → they move to the centre with their battlefield; the old centre player goes to the side. Your own battlefield and hand stay put.
V17. ☐ Add mana (tap lands) → the mana well shows the count beside each symbol and the total; a two-colour choice shows its split symbol in the last cell; Board shows the whole pool.
V18. ☐ Turn controls on the two jewels: in main 1 Combat and End Turn; in combat Attack, Next Phase and End Turn (three: the left jewel splits in two); only legal ones show, empty jewels stay dark.
V19. ☐ Phone: the log shows the three newest lines, tapping Game Log opens the full log. iPad: the log shows more lines. Stack, Undo, Board, Table and Host Tools (or Challenge) work as before.
V20. ☐ A crowded board (10+ lands, many creatures, tokens) and a big hand → each area scrolls sideways; tapped cards lie sideways; counters and attachment marks stay on their cards.
V21. ☐ Five or six players → two opponents share each side slot, each with name, life and its own status light.
V22. ☐ Change the playmat to Ember and Frost → the gameplay frame, jewels and buttons change colour; the status light colours do not.
V23. ☐ Hosted game: the host's Table and Judge screens, and the Table Tracker, look and work as before.
V24. ☐ Battlefields (yours and the centre opponent's): no zone labels; creatures always take the widest part with the biggest cards; with no artifacts or planeswalkers those spaces vanish and the others grow.
V25. ☐ Lands show as piles of like lands ("Forest ×6", ready / tapped counts); tap a pile → its cards open, tap one → its detail and actions (tap for mana, abilities) work as before.
V26. ☐ Artifacts, lands (and enchantments when space is short) show as small tiles with art, name, counters and a tapped mark; tapping one opens the card.
V27. ☐ Both orientations: ATTACK / NEXT PHASE sit in the middle of their gem housings; HOME … PROFILE and COMMANDER COMPANION sit in the middle of their plates.

## Setup, rooms, online and account routes (visual rebuild, stage 3a)
V24. ☐ Guided Play / Free Play options: two panels ("Play on one device", "Play on separate devices"), a Back button under them; every row opens what it did before. Table Tracker options: "Local table" and "Shared table". On the iPhone the rows scroll inside the panel if they do not all fit; every row is easy to hit.
V25. ☐ Player Setup: a Players panel (one button per player, Add player, Remove, remote count) and a panel for the chosen player (name, deck, Saved decks / Precon catalog / Paste list, commanders, Advice, Playmat). Back, Deck Builder and Continue sit under them. Typing a name updates the player button and the panel title; the keyboard does not push the plate off screen.
V26. ☐ Saved decks, Precon catalog (search + list), Paste a deck list and View deck open as panels with Close (or Cancel and Use this list); a very long deck name ends in "..." and fits its button.
V27. ☐ Host Room and Host Device: Room code panel (code, Pair a nearby device, share QR) and Players panel (open seats, Remove); Start game is dim until two players are in. Join a Room: Room panel (code, Rejoin, Just watch, Scan QR, Paste pairing code) and Seat panel; the Join button still works.
V28. ☐ Online Games: your games on the left (Remove asks first), Join by code on the right, New online game under them. Online waiting room: Game code (with QR) and Players. A device that opens a game for the first time: "Which player are you?".
V29. ☐ Table Tracker setup (names, commander, playmat per player; Starting life in the Table panel), Join a Table (code and name; the seats appear after joining).
V30. ☐ Sign in / Sign up (from Settings or Welcome): "Your account" panel with Email then the code step; Send code / Confirm / Send a new code still work; Close returns.
V31. ☐ Change the playmat to Ember and Frost: all these routes take the colour; on the iPad the same screens are centred and larger.

## Profile, playmats, history, achievements, settings, rules, help (visual rebuild, stage 3b)
V32. ☐ Player Profile: two panels ("Your profile": avatar with upload, name, Most Played Deck, Achievements, Game History; "Profile tools": games / wins / win rate / decks, Playmats and Dice, Table Defaults) and Back. Editing the name still saves; the panel scrolls from the top if it is taller than the screen.
V33. ☐ Playmats and Dice: Playmats panel (thumbnails of all 33 mats, locked ones dim with a lock and how to earn them) and Life dice panel (Match playmat plus 33 dice); tap an unlocked one → it shows "In use" and the app colours change; the "Next playmat in N games" line sits under the thumbnails; Done closes.
V34. ☐ Game History (Recent games panel, Close) and Achievements (Level panel with bar, next reward, drawn rewards, game awards; "All achievements" list with Earned / Not yet; Close). Long lists scroll from the top.
V35. ☐ Settings: Guidance level (Coach / Assist / Rules only) and Preferences (Learning tips and Send rule corrections switches, Account, Backup, Dev report); Close. Switches show on/off art.
V36. ☐ Rules (Table rules before a game, Table Defaults, host Rules edit): Commander panel and Table options panel with switches, House rule chips still appear, and Who goes first? sits at the bottom of Table options. Cancel/Back and Save/Start still work. Table Defaults: Players on the left, house rules on the right.
V37. ☐ Help (Ask the Judge): Search rules panel (search box and topic chips) and Result panel; the dialog has the plain panel background, no striped judge background. Searching filters the results.
V50. ☐ iPhone game screen, every palette (change the playmat in Settings): the right-hand log column is the owner's game-log housing in that palette (the old baked column is gone, no leftover steel or black strip around it). Inside it: Game Log title and three entries, then Board / Table, then Stack / Undo sitting in the housing's two key slots; all four wear the log command keys (left and right), text centred. Press and hold each: the pressed look shows. With nothing to undo, Undo is dimmed. Every key is easy to tap and none triggers its neighbour. Host Tools sits just below, unchanged. Notch on the left and on the right: the column moves in with the safe area and nothing is cut. A palette's art may load a moment after you pick it. iPad and desktop unchanged.
V38. ☐ Change the playmat to Ember and Frost: all these routes take the colour; on the iPad the panels are taller and centred.

## In-game dialogs, Table Tracker, host Table View and Judge View (visual rebuild, stage 3d)
V39. ☐ Every popup of a game has the plate, one or two recessed panels and steel buttons (no old Back pill, no grey frame): opening hand, Discard, game log, stack, chat, Card ID (Find a card / Card), card detail (Card art / Rules text, abilities and Host tools still there), zone lists, land pile, player info (status light), your options, Cast / Play prompts, Are-you-sure questions, number and text pickers. Back is "Close" or Cancel; a prompt that must be answered has no Close.
V40. ☐ Choices during play (choose one / many / number / text / arrange / yes-no), table votes and requests, Declare attackers (creatures on the left with their own target chips, "All" buttons on the right) and Declare blockers: every control still works, tap targets are comfortable, long lists scroll from the top and card art and mana colours are unchanged.
V41. ☐ Host tools / Edit game: Players panel (life steppers, More...) and Game panel (turn, stack, cards tools); the sub-dialogs (player adjust, token, add any card, rules) match.
V42. ☐ Table Tracker: title plate, one framed card per player (name, life with - / +, status, counters, mana, tax, tracked cards), Game Log panel, steel buttons for Home / Next Turn / Undo / Settings / Profile and the bottom row; every popup (life, status, counters, Edit Players / Decks, Game Stats, Track a Card, Table Menu, End Game) uses the same frame. The host's Table / Judge switch works and the Judge panel keeps Reverse, Undo Last, Devices.
V43. ☐ Host device: Table View (one panel per player: name, life, commander, Counters / Graveyard / Exile / Command zone buttons, battlefield and lands cards that open their detail) and Judge View (Players panel, Plays panel with Reverse, Stack, Undo Last, Full Log); bottom row has Table / Judge, Game Log, Stack, Undo, Host Tools.
V44. ☐ All of V39-V43 on the iPad (panels taller, centred) and in Ember and Frost.
## Deck Builder (visual rebuild, stage 3c)
V32. ☐ Open the Deck Builder from the game side after choosing a playmat: the Deck Builder shows the same playmat behind it and the same palette (try Amethyst, Ember, Emerald); a reward mat shows its own picture.
V33. ☐ Header plate: the title reads Deck Builder on home, then Decks, Builder, Card Search, Buy List, Library, Profile, and the deck's name with a deck open; a very long deck name ends in "..." on the plate (full name in the deck's name box). Tapping the plate still goes to the Deck Builder home.
V34. ☐ Every button is a steel key and stays easy to tap (no key under about 36 px tall); the current page's top key and the chosen tab are lit; Delete keeps its red label; disabled keys are dimmed.
V35. ☐ iPhone held sideways: one header line (plate on the left, Home and icon keys on the right); upright: the plate on top, the keys four to a row with their labels. iPad portrait and landscape: plate in the middle, keys either side; nothing runs under the notch, rounded corners or home bar.
V36. ☐ Panels, the card window and pop-ups (Show all details, Fix, Export) have the metal frame with the crystal; text fields and pickers sit in recessed wells and the chosen value stays readable in the Card search filters.
V37. ☐ Upgrades: the power bar fills in the palette colour with the Budget / Mid / Apex marks where they were; Build stats bars, numbers and the bracket line read as before (no number changes).

## Deck Builder V3 skin (ChatGPT's V3 masters, installed over the stage 3c look)
V40. ☐ iPad and iPhone held sideways: Deck Builder header is the crest with the screen title (DECK BUILDER, Decks, Builder, a deck's name), steel nav keys, and a Home key with the house in the palette colour; the open page's key has a lit underline. Long deck names are cut short with ...; nothing overlaps the keys.
V41. ☐ Builder: all seven ways to start a deck (Generate from a commander, Decks you can build, Generate from cards, Load a precon, Import a text list, Empty Commander deck, Empty Standard deck) show flat recessed tiles with uppercase titles; each of the first five opens a dialog with the cut-steel frame, steel keys and square fields.
V42. ☐ Open deck: Duplicate, Share link, Compare, History, Delete deck and (after an edit) Undo are steel keys, Delete in rose; the Share link, Compare and History dialogs read cleanly and every key is at least 36 px tall.
V43. ☐ iPad Build sidebar and iPhone Build tab: fields are square wells, Regenerate upgrades is the lit (palette) key, the Group / Sort / Role choices are steel keys with the chosen one lit; the open tab is a lit recessed box with its count under the name.
V44. ☐ iPhone upright (390 wide): header keys four to a row with Home fully readable; tabs wrap to two rows; no sideways scroll.
V45. ☐ Choose Ember, then Gold: frames, keys and the lit key take the palette colour (no leftover purple), under Amethyst they match the V3 masters.

## Game plan read-out (Deck Builder, Build stats; roadmap 6b batch A)
P1. ☐ Open a built Commander deck → Build stats → "Game plan" → expect it closed, its title listing up to three plans (e.g. "Sacrifice into death triggers").
P2. ☐ Open it on iPhone (upright and sideways) and iPad → expect each plan with its enablers → payoffs line and two rows of card chips that wrap, no sideways scroll.
P3. ☐ Tap a card chip in the read-out → expect that card's window to open; its "Works with" names cards with the plan in brackets.
P4. ☐ Swap a card on Upgrades and come back → expect the read-out to follow the new list, and the deck score and upgrade picks to be the same as before this build.
P5. ☐ (batch B, if approved) Health pop-up and Fix menus on iPhone and iPad: a plan pick's reason chip (e.g. "Adds board wipes · spares your creatures", "… the thin side of the plan") wraps inside the row, the Swap button stays on screen.
P6. ☐ (batch C, if approved) A deck whose commander has little or no play data (e.g. Brago, King Eternal with a blink list) → Analyze this build → expect "Game plans in your cards" with "Blink for enters triggers" and its card count, and it first in "Suggested build"; Use the suggested build → the Build panel lists it, tapping it explains the plan, Mechanics list shows it under "Game plans in your cards"; on iPhone the long plan names wrap, no sideways scroll. A well-known commander (Teysa with EDHREC data) keeps its EDHREC themes in the suggestion.

## Lands helper and Fix ways (Deck Builder, owner 22 Nov)
LF1. ☐ iPhone (upright and sideways) and iPad: open a Commander deck that is several lands short (Show all details → Lands helper) → expect "Ways to fix lands" with 2-3 option cards: "Add basics" (e.g. +9 Forest, +2 Plains), then ramp options; each lists the cards to pull as tappable chips with a reason, and an "Or pull instead" line. Cards, chips and the "Make this change" button wrap inside the panel; nothing runs off the right edge and the panel scrolls.
LF2. ☐ Same deck, Fix window for Lands and for Ramp (Health → Fix): the option cards appear above "Or swap in one card"; every swap row ends with "Or pull instead: …". Tap a chip → that card's window opens. On a ramp-short deck the first option is named after the commander's precon and its cards carry the set chip.
LF3. ☐ "Make this change" on Add basics: a confirm opens; accept → the deck stays at 100 cards, the lands rise by the shortfall, the pulled cards are gone; Undo puts it all back.

## Swaps keep the upgrade list (owner, 22 Nov)
W1. ☐ iPhone and iPad, a precon on Upgrades: tap a row's card, then Swap in from the card window → expect the list to stay as it was (no Thinking…), that row to show the new card as In your deck and the old one with the red Replaced chip, its dearer picks still offered.
W2. ☐ Same deck: open a card from Card Search, Swap in with an Or take out instead card, and make a swap from a Fix menu → expect the list kept each time, and the card put in no longer offered on other rows.

## One measure for upgrades (owner, 22 Nov; UP.fixRef and UP.oneM approved 23 Nov; live in Build 121)
X1. ☐ iPhone and iPad, a precon on Upgrades: note the power bar and its Budget / Mid marks, make three swaps from rows, the card window and a Fix menu → expect the marks not to move and the bar to rise by about each swap's "+x power" chip (a chip is the bar change on the deck's own practice games; the bar replays them, so ±0.3 is normal). Regenerate → the marks may move once.
X2. ☐ Same deck (with UP.oneM on): every row, the card window and the Fix menus show only green "+x power" chips, and after a swap no row still offered shows a red one; the list's checking note clears within a few seconds on the phone.

## Monster Siege (/test)

S1. ☐ Open the test page in landscape on iPhone and iPad. The monster climbs with one hand on the frame as the other reaches, braces its feet, and carries a panel until throwing it.
S2. ☐ Watch the entire fight. Strikes meet their targets, the hero can drop and recover, and the battlefield restores after the speech bubble and leaves the hero’s note. Tap the battlefield mid-encounter to restore it immediately.
S3. ☐ Watch smash, bite and stomp on the bottom row. The monster never starts climbing until all nine bottom targets have broken. Watch the knees bend as the creature transfers weight between footholds.
S4. ☐ Watch the arms during overhead smash, claw swipe, a ledge grab and a hero strike. Shoulders and elbows rotate with constant limb lengths. A held panel rides in the monster’s claw until it flies, and the hero’s weapon stays in hand through the swing.
S5. ☐ Watch two lizard encounters for bites and tail contacts. Marsh Stalker and Frost Drake plant their front and rear feet, Ember Raptor stays on its rear legs, and Ironback plants its knuckles. Ogre, orc and troll encounters open with a punch and a kick. The back plates follow the body through each move.
S6. ☐ Let the encounter finish. The battlefield restores underneath the hero’s note. Refresh to verify the note stays, then dismiss it or start a new encounter to clear it.


## Game screen fit and alignment (owner, 21 Nov)
V46. ☐ Game screen, iPhone (notch left and right) and iPad: Grave / Exile / Tokens / Attach., Board / Table, the mana well, the tips pane and the hand title sit centred on their metal housings; Stack, Undo and Host Tools on their own key art.
V47. ☐ Top bar: no boxes behind the players' names and counts; long names or commander names shrink a little, then end in "…", never past the edge of their window; tapping a name's seat keeps the full name reachable (long press shows it).
V48. ☐ Tips pane (right of the mana well): one or two short lines that always fit; tap it → the full explanation, the tip and what you can do now.
V49. ☐ Mana well: only the colours you have, with their counts, and the total in a ring.

Reply with the numbers that failed and a screenshot.

S7. ☐ Let Monster Siege finish. Both characters and the speech bubble remain on screen. Refresh retains the scene, and tapping the battlefield or starting a new encounter clears it.

T1. ☐ iPhone, in a game: tap a card with a long name in your hand (e.g. "Ulamog, the Ceaseless Hunger of the Infinite Void"). The dialog title shrinks, then wraps to two lines inside its plate; it is never cut with "…". Short names keep their normal size.

V50. ☐ iPhone game screen, every palette (change the playmat in Settings): Stack and Undo wear the owner's log command keys (left and right, same width as Board and Table below, same palette colours); text stays centred on them. Press and hold each: the pressed look shows. With nothing to undo, Undo shows the dimmed key. The first time a palette is chosen offline-then-online its key art may load a moment later. iPad and desktop unchanged.

## Unsaved decks (build 125, V4)
- Generate a deck, then start another new deck: the Decks page lists both unsaved decks, each with Keep editing / Save deck / Discard; buttons fit on a phone and on an iPad, no overlap with the saved decks list.
- Swap a card in a generated deck and leave: the deck stays unsaved (not in My decks) until Save deck.
- Discard asks first and names the right deck.

## Buy List: Compare Options and Export Confirmed Purchases (V4)
- Deck's Buy tab: the top row reads "Compare Options: choices for each slot, not a cart" with Copy / Save .txt; under it "Confirmed Purchases: N cards to buy" with Export Confirmed Purchases; rows fit a phone width without overlap.
- Buy list page: "Copy Compare Options" and the Confirmed Purchases row; ticking decks changes the count; cards to pick by hand are listed under it.
- Export Confirmed Purchases copies the text and saves a .txt; pasting into TCGplayer Mass Entry adds the cards (printings with [SET] number land on that version).

## Deck-first home screen (V4, Phase 11/12)
- Home (iPhone and iPad landscape): plate, two jewels Build a Deck and My Decks with the crest between them, a row Collection / Card Search / Buy List, the separator, then a smaller row Play Game, Continue Game, Profile, Settings, Help. Everything fits with no scrolling; Continue Game is greyed out with no saved game.
- Build a Deck, My Decks, Collection, Card Search and Buy List each open the Deck Builder on that page (Builder, Decks, Library, Search, Buy); its Home button comes back to this screen.
- Play Game opens the mode choice; Continue Game resumes a saved game; Profile, Settings and Help work as before.
- Emulated 6 Dec (Chromium): 844x390, 667x375, 1180x820, 1133x744, 1366x1024 all buttons on screen, none overlapping; devices_ui.py identical to baseline (104/133 both).

## Test Deck (V4, Phase 12)
- Open a saved deck in the Deck Builder: the top row shows Test Deck (highlighted) after All decks; on a sideways phone the row scrolls sideways as before (Delete deck at its end).
- Test Deck opens the game's Player Setup, Guided Play: seat 1 is you with "✓ <deck name>" and its commander filled in; seat 2 says "Needs a deck" (pick with Saved decks / Precon catalog / Paste list). Back leaves setup as usual.
- An unsaved (generated) deck shows no Test Deck until Save deck. Play Game on the home screen still opens the mode choice as before.
- Emulated 6 Dec (Chromium): 393x852, 852x393, 1180x820: no sideways overflow, button inside the screen, setup fits, no page errors (v4reg ui.mjs S22-g..q, S23/S24 -db-test, -testsetup).
## Deck Architect: Build a Deck settings (V4 Phase 04, behind UP.arch until the screen is complete)
- Generate window with the Architect on: Start from presets, Strategy (Let the engine choose + options; Primary / Secondary), Budget (Unlimited, slider + $ box move together, Strict / Flexible, Out of pocket / Deck value, I own my commander), Cards you own 0-4, Advanced (Most per card, Card sets), Hard rules box with any clashes and their buttons.
- iPhone (portrait): one column, nothing cut off at the sides, five-step buttons and the slider easy to tap (36 px). Emulated: UI-V4-ARCH-02 pass.
- iPad landscape: settings on the left, Hard rules box on the right and stays in view while scrolling. Emulated: UI-V4-ARCH-02 pass.
- Strict $100 + owned only with a small library: the clash shows; Build is refused until a way out is chosen; the built deck has no unowned card and costs at most $100. Emulated: UI-V4-ARCH-01 pass.
- Advanced (folded; heading counts changed settings): rules by card type (type buttons, universe, set codes, 0-4, remove; Add a rule), card sets for the whole deck, colour emphasis per commander colour, 12 priorities with Maximize All, infinite combos Off / Allowed / Wanted, bracket, most per card, printings, when rules clash, cards it must include / leave out. iPhone with a rule open: fits the width (UI-V4-ARCH-02); every control reaches the built deck (UI-V4-ARCH-03).
- Your presets: type a name, Save as preset; it appears under Your presets; tapping it brings the settings back; Rename, Duplicate, Delete work; still there after reopening the app (profile version 2). Emulated: UI-V4-ARCH-04 pass.

## Printing chips (V4 Phase 08)
- Review tab of a Spider-Man deck: rows show small chips ("On theme", "Theme version +$x", "Cheaper printing −$x"); basics and cards with no theme printing show none. Chips wrap under the name and never widen the page.
- Tap a chip: the card window opens with "Use theme version · $x (+$y)" at the top of the printings, theme printings tagged, "Use all of Marvel" / "Only Spider-Man", and "Prices are daily market estimates (TCGplayer via Scryfall)." Tap Use theme version: the row says "On theme".
- Buy List, "Added by you": each row offers "Cheapest $x" / "On theme $y (+$z)"; the heading shows what on-theme printings add; Export puts "[SET] number" only on theme picks.
- Emulated 6 Dec (Chromium): 1300x900 and iPhone 393 wide, page width at most 392 with chips (printchips-ui.mjs PUI-01..15, merged with the Review branch).
## What's new sheet (V4, home screen)
- First home-screen open after an update: a "What's new" sheet slides up with the newest notes (whatsnew/notes.json), 2-4 lines, one "Got it" button; it fits the screen with no scrolling. Reopening the app does not show it again until a newer note ships. Emulated: iPhone 13, iPhone SE and iPad Pro 11 landscape, deck/tools/tests/suite/v4/whatsnew-ui.js pass.
- Help (Ask the Judge) has a "What's new" button next to Close that reopens the recent notes. Emulated: same test, pass.
- A brand-new player (welcome just finished) does not get the sheet. Emulated: same test, pass.
### Deck Architect: realistic budgets and Build another like this (6 Dec 2026, branch claude/project-thread-hn31gh)
- Generate window, Atraxa, strict $15: the hard-rules box names the commander's price and "at least about $30", with Build the cheapest deck / Show cheaper commanders / Raise the budget / I own my commander; the cheaper list's buttons fit on an iPhone.
- An over-budget draft shows the "Over your budget" banner under the top bar, full width, with Raise my budget and Cheaper commanders (checked by UI-V4-BUD-01).
- A saved deck's top bar has "Build another like this"; the Generate window opens with the "Recipe from …" box above Start from, and Advanced open (UI-V4-REC-01).

## Deck Architect: live card count per rule (V4, ideas/archcount)
- Advanced → add a rule: under it "N creatures in <commander>'s colours fit this rule", updated on each change (universe, set codes, card types, level). No set or universe yet: "all N … count".
- A rule too narrow for its types shows a "Too narrow" chip at once (Required: also the clash in Hard rules; lower levels: "too few to make it Required"). The whole-deck Card sets box and "Cards you own" show their counts too.
- Emulated 6 Dec (Chromium) 390x844 and 1180x820: UI-V4-ARCH-02 fits, count line wraps inside the panel.
- Lines with a "Show me" button go to that place (e.g. My Decks); buttons easy to tap. Emulated: same test, pass.
- Home screen: a "What's new" button bottom right, clear of the version text and the utility keys, always reopens the newest notes. Emulated: same test (iPhone SE tightest), pass.
## Simpler Deck Builder screens (V4 Phase 11)
- Top bar reads Home, Build a Deck, My Decks, Collection, Card Search, Buy List, Profile on iPad landscape; on phones Build, Decks, Collection (two cells, second row), Search, Buy, Profile, none cut off from 375 px up (320 px is tight, as before).
- The Deck Builder opens on My Decks (its old home page is gone). On phones the Continue card is at the top of My Decks; "How the Deck Builder works" folds open at the bottom. Back with nothing behind it goes to the app home.
- A saved deck's bar: All decks, Undo, Test Deck, More…; More opens Deck actions (Duplicate, Share link, Compare, History, Delete deck); Delete still asks first.
- Profile & Backups: player profile link and game record first, then name, tablemates, backup file; the header button says Deck Builder settings.
- Buy List screen: each deck's "Open in deck" opens that deck's Buy List tab; the tab's "All decks" goes back.
- Emulated 6 Dec (Chromium): 320, 375, 390, 430, 768, 820, 1024, 1180, 1366 widths, no page errors (UI-V4-NAV-01, UI-B116-01, UI-B117-01, UI-PROF-01, UI-B133-01).

## Test Deck against the practice bot (idea testbot, 7 Dec)
- [x] iPhone / iPad (emulated, tests/bot_ui.py): Player Setup seat shows "Played by" (Person / Practice bot); tab reads "Practice bot ✓ <precon>"
- [x] iPhone / iPad (emulated): a game against the bot runs 7 turns with the person's view only, no hand-off cover, no console errors
- [x] iPad (emulated, v4reg S24i-testsetup): Player Setup opened by Test Deck has no sideways overflow

## Version 1.0 (build 129, 7 Dec)
- [x] iPhone / iPad (emulated, v4reg ui.mjs S24i): Test Deck, Versions tab and Review screens fit without sideways overflow
- [ ] iPhone / iPad: home footer, game Settings and the Deck Builder each show exactly "1.0", and no build number anywhere
- [ ] iPhone / iPad: the What's new sheet after the update says 1.0 and its Show me buttons open Build, My Decks and Collection

## Phase 15 chunk 1: layout fixes (8 Dec, for 1.0.1)
- [x] iPhone SE held upright (320 and 375 px), Deck Builder: the top bar's Home, Build, Decks, Search, Collection, Buy, Profile all readable, none overlapping (emulated, tests/devices_ui.py, iPhone SE and SE 3rd gen)
- [x] iPhone SE held sideways, open a deck: every deck tab (Build … Collection) on screen, a second row of tabs if needed (emulated, same suite)
- [x] iPhone held sideways (home-screen app), game Settings: the right column clear of the notch (emulated 852x393 with 59 px side insets)
- [x] Phones upright, Upgrades: the Power / Tier / Price / Bracket strip sticks to the top as the page scrolls past it (emulated)

## Phase 15 chunk 2: tap sizes (8 Dec, for 1.0.1)
- [x] iPhone sideways (SE, SE 3rd gen, 15 Pro): Mode select, Settings, Profile and Player setup keys and fields at least 36 px tall; Table Tracker top keys too (emulated, tests/devices_ui.py)
- [x] iPad: dialogs unchanged (align_check 0 misses; keys keep their 50 px)
- [x] In a game on a phone: the top keys look the same and are easier to hit (36 px tap area, emulated probe)
- [x] Deck Builder on touch screens: theme chips, card chips and Unpopular pick 32 px with a 36 px tap area; the Health line 36 px
- [ ] Still small on phones (needs a layout change): the game board's packed keys (Stack, Undo, Board, Table, Grave/Tokens, Counters) and the Table Tracker player cards

## Phase 15 chunk 3: names (8 Dec, for 1.0.1)
- [x] Phone upright, Deck Builder top bar: Home, Build, My Decks, Search, Collection, Buy List, Profile; nothing clipped at 320, 375 and 393 px (emulated)
- [x] Play Game → the Guided Play panel's key says Guided Play (emulated, game_ui)

## Phase 15 chunk 5: iPad space (9 Dec, for 1.0.1)
- [x] iPad sideways: home screen jewels and keys larger, nothing off screen; mode select, Player setup, Profile fit (emulated, tests/devices_ui.py; align_check 0 misses)
- [x] iPhone 15 Pro sideways as a home-screen app (852x393, 59 px side insets): Deck Builder uses the full width between the notch areas (emulated)
- [ ] iPhone sideways, game board: End Turn reaches about 15 px into the right-hand corner band (visible; goes with the dense board layout question)

## Phase 15 chunk 6: device suite (9 Dec, for 1.0.1)
- [x] tests/devices_ui.py 679/679 on iPhone 15 Pro, SE 3rd gen, SE and iPad Pro 11, both ways (emulated; 107 known items on the phone game board and Tracker cards set aside, see KNOWN)
- [x] The release run (tools/suites.sh) includes the device suite

## Card search tab (next version, 12 Dec, branch claude/project-thread-rkftla)
- [x] iPhone SE / iPhone 15 Pro / iPad Pro 11 (emulated): a deck's Card search tab, its filter panel and result cards fit with no sideways overflow; every filter key is at least 30 px tall
- [ ] iPhone / iPad: tap Filters, pick Instant + Removal → only instant removal in the deck's colors; + Add on a card with an open slot puts it in the deck and the tab stays open

## Phase 15 phone board and Table Tracker (12 Dec)
- [x] iPhone SE 3rd gen and 15 Pro sideways, game: Grave / Exile / Tokens / Attach. keys in two equal rows, each at least 36 px; the coach line and the status light at least 36 px (emulated, tests/devices_ui.py)
- [x] iPhone sideways, Table Tracker with 4 players: every key on the cards at least 36 px; Log opens the log panel with Ask the Judge and Card ID, Log again closes it (emulated)
- [x] iPhone 15 Pro sideways, Table Tracker: the Table Tracker title is not covered by Undo (emulated)
- [ ] 4-inch iPhone SE (320 px tall sideways): board and tracker keys stay under 36 px (no room); listed as known in the device suite


## Cross-save sync (13 Dec, for 1.0.2)
- Phone and iPad signed in to one account: edit a deck on the iPad, swipe the app away; open the app on the phone: the edit is there and a short "updated from your other device" notice shows.
- Both devices changed while one was offline: opening either combines them (decks from both kept); no "Which profile to keep?" box.
- Sign in on a device that has its own save: notice "profiles are combined" with an Undo button (top of the screen, tappable); Undo puts the device's own save back.
- Settings → Account: status line under the email, Sync now button; offline it reads "Offline: saves when you are back online".

## 1.0.2 (13 Dec)
- Deck Builder ? (explain) buttons and the Upgrade settings sliders are 36 px tall on iPhone 15 Pro (both ways) and iPhone SE 3rd gen (devices_ui db-upgrades, db-build-stats, db-health-popup): 679/679.
- Build panel: Stay on theme slider with 5 notches above Regenerate; Upgrades tab: spend and most-a-card-may-cost sliders, Open slots box, New game plan alert.

## Your save (13 Dec, for 1.0.3)
- First launch on iPhone and iPad: "Your save" screen reads clearly; Continue with email, Not now (explains the device-only risk), "Already playing on another device? Link to it".
- Settings → Preferences starts with Your save: Save profile, Link another device, Sign in, Restore a copy…; no Advanced/profile key screen.
- Save profile shows the overwrite warning; on iPhone the share sheet opens for the file; "Saved online" notice with Undo.
- Link another device: QR + code fit on a phone held sideways; scanning the QR with the iPhone camera opens the app link (Safari tab) and links; in-app Scan its code works.
- Deck Builder → Profile: Your save panel, Save profile warning, Restore a copy.
- Settings → Your save: Restore a copy… and Sign out links are 40 px tall on phones held sideways (devices_ui settings, 13 Dec 1.0.3): 679/679.

- (14 Dec, rename) A deck's Decklist tab shows the Deck name box at the top on desktop, iPad and phone (emulated 1280, 820, 390 px); typing changes the header title; Enter/Done saves; More… > Rename opens the box with the name selected (phone keyboard opens).
- (14 Dec, simpler deck pages) Phone upright: deck tabs in two rows of three; deck button bar on one row; Decklist Group by / Sort by / Show drop-downs side by side; Build panel sections and drop-downs filled purple; Stay on theme slider shows "← Best build" and "All on theme →"; Upgrades shows Card by card / Whole-deck versions, Buy List shows Cards to buy / My collection (emulated 390, 820, 1280 px).
- (15 Dec, 1.0.9) Phone upright: the home screen shows its tall layout (no rotate screen); Play Game then asks to turn sideways; a game and the Table Tracker lock to landscape in the installed app. Deck pages: no explanation lines, buttons named for what they do (devices_ui 704/704).
- (20 Dec, Basic / Advanced Deck Builder) Build a Deck opens in Basic for a new player: Plan chips, Power (Casual / Focused / Max), Budget chips ($250 picked), Use my cards first and Stay on theme switches, no sliders; fits a phone upright and an iPad sideways (UI-V4-ARCH-02, emulated 390 and 1180 px). Advanced shows switches for theme, deck shape, combos, Never go over and owned cards, a Bracket drop-down and More settings (sets with Only for creatures, must include, leave out, your presets). Every card on theme shows the "leave out N cards most players run" warning with Loosen. A deck's Build panel: More creatures / artifacts / enchantments / instants and sorceries chips, Low curve, Must match and the two theme switches; Buy List has the On-theme printings switch for themed commanders.
- (22 Dec, combo diagrams) Deck Builder → a deck → Build stats: Your combos shows the best combo open (card tiles, Before you start, numbered steps, loop arrow, result), others and One card away open on a tap; How your cards work together draws left cards → what happens → right cards. Nothing runs past the frame (UI-COMBO-03, emulated 390, 820 and 1300 px).
- (23 Dec, circle diagrams) Build stats: a repeating combo is a circle of numbered boxes with arrows, cause then gold effect, Why it works below; web-slinging, blink, reanimate and sacrifice loops are circles; one-way effects are Cause, one straight arrow, Effect (down on a phone, across on an iPad or desktop).
- (25 Dec, 1.0.19) A stock Turtle Power deck reads about 60-75 power, not 0; Upgrades never offers The Ozolith or All Will Be One as a cut in a Heroes in a Half Shell counters deck; following the list ends in "This deck is optimized for its plan"; a card's pop-up says "Not an upgrade for this deck" when it would lower power.
- (24 Dec, upgrade pages) Deck → Upgrades: one swap per page, swipe left/right or Prev/Next, the counter follows; Swap stays on the page and marks it; Budget, sort and filters, Upgrades you've made and Excluded cards fold under it; View: List still lists all; a joke shows while upgrades load. iPad, iPhone upright and sideways, SE (emulated 1180, 820, 852, 393, 375 px: nothing outside its page). A slow app update ends in a "New version ready · Tap to update" button.
- (25 Dec, summary before you build) Build a Deck, bottom of the window: What this deck will do shows the plan and how it wins, four key cards (tap one to swap it, Undo swap), price, power and speed, up to two warnings, and a Use … instead button when two mechanics pull apart; the Generate button does not jump while the deck loads and opens the deck in about a second. A new deck's Decklist shows Does it match your plan? (emulated 390, 1024 and 1300 px).
- (26 Dec, taps stay put) Build a Deck, Basic and Advanced, scrolled down: every chip, switch, set and theme tap keeps the screen where it is, with no flash of the commander's picture; the same in a deck's Build panel and sliders. Emulated at phone 393, iPad upright 820 and iPad sideways 1180 (UI-TAP-01); before, every tap threw the window back to its top.
- (26 Dec, decks in Card search) Card Search "sol ring": "Own 1 · In <decks>" under the card; its window lists the decks as buttons that open them. Save or close a finished deck: Add this deck to your Collection? (Not now / Add N cards), once; later only the new cards; never for an unsaved or unfinished deck. Card window: I don't own this card On/Off, Find a replacement when On. Emulated 393 and 1180.
- (26 Dec, all strategies) Build a Deck, Basic and Advanced: Popular with <commander> chips, then All strategies, 12 categories that name what is inside; one opens to buttons with a line on what each does; a pick shows at the top, the category says 1 picked, and nothing jumps; no sideways scrolling on a phone upright.
- Generated deck page (27 Dec): iPad sideways and iPhone: the deck list shows at once, "Strategies compared" is folded and opens without overlapping text; the cards run in two columns on iPad.
- (27 Dec, card window) Tap a card in a deck: its picture shows first and large on an upright iPhone, with the deck buttons right under it; on iPad and sideways the buttons are beside it. Cheaper options: whole card names, Swap in on one line (emulated iPhone 15 Pro both ways, SE, iPad Pro 11).
- (27 Dec, Stay on theme slider) Build a Deck, Basic and Advanced: a Stay on theme slider with four stops (Best build, Creatures on theme, Mostly on theme, All on theme), each tap or drag names the stop and its one-line meaning under it; the only slider in Basic; the same slider on a deck's Build panel. Emulated at phone 393, iPad 1180 and 820 (UI-TAP-01: ticks keep the screen still).
- (26 Dec, Version history tab) A deck's tabs end with Version history: This deck now on top, then earlier versions, newest first, each with Brings back / Takes out, See all cards and Restore (asks first). Phone upright: seven tabs in a row of four and a row of three, nothing cut off. Emulated at 390, 320, 844x390, 568x320, 820, 1180 and 1366.
- (27 Dec, upgrade levels) Upgrades: every page has three buttons on top, Budget, Mid and Apex, each with a card name, price and power gain; tapping one shows that card on this page and the others without the screen jumping. Emulated at 1180x820 and 393 wide.
- (28 Dec, Health tab) A deck → Health: the first problem on screen (what’s wrong, why it matters, the recommended swap), Next goes to the following one, a swap that fixes it says so and moves on; the checks list sits beside it on an iPad and under it on a phone; eight tabs held upright are two rows of four; the tab shows the number of problems, red when urgent, a tick when healthy. No health line on Build stats or Upgrades; Check my deck and empty slots are on Health. An empty deck has no Health tab.
- (28 Dec, free copies) Collection: cards no deck uses show a green Free chip and the header counts them; deleting a deck says how many of its cards stay and become free; a deck Buy List row with a free copy says Use yours instead of Got it. Emulated at 393 and 1180x820.
- (28 Dec, Game plan) A deck's Build panel (Decklist on a phone) → Change game plan: what the cards do with counts, five picks in order with ↑ and ×, a sixth says why not, the search box finds a plan, nothing cut off sideways. Emulated at 390 and 1300 wide.
- (28 Dec, health agrees) A deck → Health: Lands and Colors never disagree about land count; a card window shows one price for its printing under the picture, in Price and on the printing. Emulated at 1180x780.
- (28 Dec, unsaved builds sync) Start a deck on the iPad without saving it, wait 10 seconds, open the app on the iPhone: My Decks lists it as an unsaved deck; edit it there and the iPad shows the edit; Confirm & Save on either makes it one deck on both. The bar reads Not in My Decks yet and nothing is cut off at 390 wide. Emulated at 390 and 768 wide.
- (28 Dec, card use) A deck → Health → Card use: each flagged card has its reason, Keep it, and one or two swaps with Swap on the right; nothing cut off; Keep it moves the card under Kept on purpose. Emulated at 1180x820 and 375 wide.
- (28 Dec) Turn the phone and the iPad upright on Profile, Settings, Help, Play Game and its setup screens: each lays out in one column, no rotate screen. Only a game and the Table Tracker still ask to turn sideways. iPhone sideways, Profile: name, most played deck, stats and all four tools (Playmats and Dice, Table Defaults, Achievements, Game History) show with no scrolling.
- (28 Dec, Health as cards) A deck → Health → a check that needs fixing: four fix cards a page (two by two on a phone and in the iPad column), arrows and swipe turn the page, page 2 ends in More; More fills the whole screen and scrolls; under the fix, the deck’s own cards have their own arrows. Emulated at 375x667, 834x1194 and 1194x834.
- (28 Dec) iPhone sideways: Settings, Help, setup, room, online and profile dialogs show Back or Close at the top left, the other keys at the top right, and the panels reach the bottom of the screen.
- (28 Dec, mana warning) A deck well over its lands and ramp total: an amber box above the tabs says how many over, with Trim it and Ignore on one line, nothing cut off; gone on the Health tab and after Ignore. Emulated at 375x667, 852x393 and 1194x834.
- (28 Dec, deck steps) Build a Deck: Main plan, Payoff, Mechanics, Build, with card art on every tile, the strip of cards above the buttons on a phone and Your deck beside the steps on an iPad; nothing cut off sideways, Next and Back always in reach, every old setting on Build. A deck → Change game plan: the same first three steps with how many of your cards do each. Emulated at 390 wide, 834x1194 and 1194x834.
- (28 Dec, money to spend) A deck → Upgrades: the Money to spend box and slider sit above the upgrades; type 50 and Done: the plan lists each card, its price, the total and what is left, nothing cut off; Apply makes the swaps and the money left goes down. Emulated at 390x844, 844x390 and 1180x820.
- (28 Dec, one price) The same deck on the iPhone and the iPad, both open for a minute: the same dollar total and the same deck code (More…). Emulated at 390 wide.
- (29 Dec, Try a card) Play Game → Free Play → Try a card: Deadpool is ready in your hand; search a creature, put it on the opponent's battlefield, Start; cast Deadpool: the exchange question shows every creature with its text; after it both cards carry ⇄ and their windows show the text they have now. Nothing cut off. Emulated at 844x390 and 1180x820.
- (29 Dec, as it enters) Play Game → Free Play → Try a card: cast Primal Clay, Seal of the Guildpact and Shimatsu the Bloodcloaked: each asks its question, the list scrolls, Confirm waits for the right number, and the card window shows the choice. Emulated on a phone and an iPad.
- (30 Dec, attack taxes) Play Game → Free Play → Try a card: put Ghostly Prison on the opponent's battlefield, declare two attackers at them: "Pay {4}?" shows in the usual choice window; Pay taps the mana and both attack; Don't pay keeps only untaxed attackers; Cancel lets you declare again. Norn's Annex offers mana or 2 life each. Uses the existing choice window (node tests b370 only; not emulated on a device yet).
- (31 Dec, multicolor lands) A Peter Parker deck short of lands: Health → Lands, and the Lands window's Option 1 is "Add multicolor lands" with the lands as buttons; the Health heading's problems and steps add up. Emulated in UI-MULTIC-01.
- (31 Dec, loading messages) Close the app fully, open it and tap a deck straight away: the deck shows at once, a small box at the bottom says "Opening …" with the step, the page scrolls meanwhile, and the box goes when the upgrades are ready. New upgrade picks: "Regenerating…" with a spinner shows at once. Emulated on phone and iPad sizes.
- (31 Dec, owned cards in use) Health tab fix cards: an owned card whose copy is in another deck shows its price and "Yours is in <deck>" instead of "You own this". Emulated at 393 and 1180x820.
- (2 Jan, compare swaps) A deck → Upgrades → Compare swaps: a suggested card, the deck list scrolling under it, Deck power before and after, the two cards side by side and What changes; tap another card in the list and the numbers follow; nothing cut off sideways. Card search (the deck's tab and the top bar) → a card → Compare. Decklist search: a card's whole name shows just that card, other names offer cards to add. Emulated on iPhone 13 upright and sideways, iPad Pro 11 and 1300x900.
