// ===== Strategies a player can pick (owner, 26 Dec: "Each strategy needs to represented", "It needs categories, like hand disruption") =====
// The Generate window used to offer only the ten themes a commander's players build most and what its text suggests, so Enter the
// battlefield or +1/+1 counters were missing for a commander nobody builds that way. STRAT_GROUPS lists every strategy by category.
// PICKS: strategies read only when a player picks them. They are kept out of THEMES on purpose: tags(), detectStrategy and the
// scores of decks that do not name them read exactly what they read before. Each: label, tag (its EDHREC themes, best first: used
// instead when this commander's players build it), re (a card that does it), kw (a card that helps it, 0.7), type (card types that
// are it), fit (its own test), land (lands count too).
const PK_ETB = /\bwhen(?:ever)? [^.\n]{1,80}\benters?\b(?! tapped)|\bentering(?: the battlefield)? causes? [^.]*trigger/i,
  PK_FLICK = /exile [^.]*\b(?:then return|return (?:it|that card|those cards|them))\b|exile [^.]*\.[^.]*\breturns? (?:it|that card|those cards|them|the exiled cards?) to the battlefield/i;
const PICKS = {
  etb: {label: 'Enter the battlefield', tag: ['etb'], fit: c => (/Creature|Enchantment|Artifact|Planeswalker/.test(frontType(c)) && PK_ETB.test(pkText(c)) ? 1 : PK_FLICK.test(pkText(c)) ? 0.7 : 0)},
  flicker: {label: 'Blink', tag: ['blink', 'flicker'], re: PK_FLICK, fit: c => (/Creature/.test(frontType(c)) && PK_ETB.test(pkText(c)) ? 0.7 : 0)},
  bounce: {label: 'Bounce', tag: ['bounce'], re: /returns? [^.]*\b(?:target|all|each|another|up to|a|two|three|x)\b[^.]* to (?:its|their) owners?['’]s? hands?/i},
  lifegained: {label: 'Lifegain', tag: ['lifegain'], re: /\byou (?:would )?gain(?:ed)?\b[^.]*\blife\b|\bgains? (?:\d+|x|that much|twice that much) life\b(?! .*opponent)|\blifelink\b|\bor more life\b|\byour life total\b/i, not: /^[^\n]*(?:target opponent|each opponent|its controller|that player) gains? \w+ life[^\n]*$/i},
  lifedrain: {label: 'Life drain', tag: ['lifedrain'], re: /\b(?:opponents?|players?) (?:who [^.]{1,40} )?(?:each )?loses? [^.]*\blife\b|whenever an opponent loses life|\bextort\b/i},
  selfdamage: {label: 'Pay life for power', tag: ['self-damage'], re: /\bpay (?:\d+|x|half your|any amount of) life\b|\byou lose (?:\d+|x|that much|half your) life\b|whenever you (?:lose|pay) life|deals? \d+ damage to you\b/i},
  reanimator: {label: 'Reanimator', tag: ['reanimator'], re: /creature cards?\b[^.\n]*\bfrom [^.\n]*graveyards?[^.\n]*(?:on)?to the battlefield|onto the battlefield[^.\n]*creature cards? (?:from|in) [^.\n]*graveyards?|creature cards?\b[^.\n]*graveyard[^\n]*(?:return|put) (?:the chosen card|it|them|that card|those cards|this card) (?:on)?to the battlefield|dies, return (?:it|that card|this card|them) to the battlefield|creature (?:spells|cards) (?:from|in) your graveyard|\b(?:unearth|encore|embalm|eternalize|persist|undying)\b(?! \w+ —)/i, fit: c => (AIM_TEXT.reanimator(c) ? 1 : /Creature/.test(frontType(c)) && c.cmc >= 7 ? 0.7 : 0)},
  selfmill: {label: 'Fill your graveyard', tag: ['self-mill', 'dredge'], re: /\byou mill\b|(?:^|[.,:—\n] ?|then |may )mills? (?:a|two|three|four|five|six|x|\d+) cards?|put (?:the rest|the top [^.]*|them|those cards) into your graveyard|\bsurveil \d|\bdredge\b/im},
  discard: {label: 'Hand disruption (discard)', tag: ['discard'], re: /\b(?:opponents?|players?) (?:\w+ ){0,3}discards?\b|(?:opponent|player)(?:['’]s)? (?:reveals? (?:their|his or her) hand|hand and choose)|look at target (?:opponent|player)['’]s hand/i, land: true, fit: c => (discards(c).opp ? 0.7 : 0)},
  selfdiscard: {label: 'Discard your own cards', tag: ['self-discard', 'madness', 'looting'], re: /whenever you discard|\bmadness\b|\bdiscard (?:a|two|three|x|\d+|your|any number of|one or more) (?:[a-z]+ )?(?:cards?|hand)\b/i, not: /\bward—discard/i, land: true, fit: c => (discards(c).self ? 1 : 0)},
  wheels: {label: 'Wheels (everyone gets a new hand)', tag: ['wheels'], re: /each player (?:may )?(?:discards?|shuffles) (?:their|his or her) hand|discards? (?:their|your|his or her) hand[^.]*(?:,|\.)? ?(?:then )?draws?/i, kw: /whenever (?:an opponent|a player|you) (?:draws?|discards?)\b/i},
  drawpunish: {label: 'Punish drawing cards', re: /whenever (?:an opponent|a player|another player) draws|(?:opponents?|players?) (?:can't draw|draws?) [^.]*(?:loses?|damage)|each (?:player|opponent) draws/i},
  landkill: {label: 'Land destruction', tag: ['land-destruction'], re: /destroy (?:target|all|up to \w+ target|x target) [^.]*\blands?\b|(?:each|target|that|an) (?:player|opponent) sacrifices [^.]*\blands?\b/i},
  counterspells: {label: 'Counterspells', tag: ['counterspells'], fit: c => (tags(c).roles.has('counter') ? 1 : /can't be countered|whenever [^.]*\bcountered\b/i.test(c.o || '') ? 0.7 : 0)},
  removal: {label: 'Removal and board wipes', fit: c => (tags(c).roles.has('removal') || tags(c).roles.has('wipe') ? 1 : 0)},
  fight: {label: 'Fight', tag: ['fight'], re: /\bfights?\b|deals? damage equal to its power to (?:target|another target|up to one target|any other target)/i},
  proliferate: {label: 'Proliferate', tag: ['proliferate'], re: /\bproliferate/i, kw: /\b(?:poison|charge|loyalty|energy|experience|oil|\+1\/\+1) counters?\b/i},
  energy: {label: 'Energy', tag: ['energy'], re: /\{E\}|energy counters?/i, land: true},
  modified: {label: 'Improved creatures (modified)', tag: ['modified-creatures'], re: /\bmodified\b|\bequip\b|enchant creature|\+1\/\+1 counters?/i},
  treasure: {label: 'Treasure', tag: ['treasure'], re: /\bTreasures?\b/i},
  food: {label: 'Food', tag: ['food'], re: /\bFoods?\b/},
  clues: {label: 'Clues', tag: ['clues'], re: /\bClues?\b|\binvestigates?\b/i},
  vehicles: {label: 'Vehicles', tag: ['vehicles'], re: /\bVehicles?\b|\bcrews?\b/i, type: /\bVehicle\b/},
  equipment: {label: 'Equipment', tag: ['equipment'], re: /\bEquipment\b|equipped creature/i, type: /\bEquipment\b/},
  auras: {label: 'Auras', tag: ['auras'], re: /\bAuras?\b|\benchanted creature\b/i, type: /\bAura\b/},
  sagas: {label: 'Sagas', tag: ['sagas'], re: /\bSagas?\b|\blore counters?\b/i, type: /\bSaga\b/},
  storm: {label: 'Storm (many spells in one turn)', tag: ['storm'], re: /\bstorm\b|spells? (?:you(?:['’]ve)? )?cast (?:this|before it this|that) turn|whenever you cast (?:a|an|your (?:second|third))[^.]*spell|(?:instant|sorcery) [^.]*costs? \{\d\} less|^add (?:\{[WUBRGC]\}){3}/im},
  copy: {label: 'Copy your spells', tag: ['spell-copy'], re: /\bcop(?:y|ies) (?:target|that|it|the|each|of target|of that)[^.]*\b(?:spells?|instant|sorcery|it)\b|copy (?:it|that spell)|\breplicate\b|\bcasualty\b|\bmagecraft\b/i},
  flash: {label: 'Play on opponents’ turns (flash)', tag: ['flash'], re: /(?:^|\n|, )flash\b|as though (?:it|they) had flash|during (?:each |an )?opponents?['’]s? turn/im},
  extraturns: {label: 'Extra turns', tag: ['extra-turns'], re: /\bextra turns?\b/i},
  exile: {label: 'Play cards from exile', tag: ['exile', 'impulse-draw'], re: /exile the top [^.]*\.[^\n]*\byou may (?:play|cast)\b|(?:cast|play) [^.]*\bfrom exile\b|\b(?:foretell|plot|suspend|adventure)\b/i},
  cycling: {label: 'Cycling', tag: ['cycling'], re: /cycling\b|\bcycles?\b/i, land: true},
  handsize: {label: 'Keep a full hand', tag: ['hand-size'], re: /no maximum hand size|(?:number of )?cards in your hand|(?:seven|five|four) or more cards in (?:your )?hand/i},
  toolbox: {label: 'Search for the right card (toolbox)', tag: ['toolbox'], fit: c => (tags(c).roles.has('tutor') ? 1 : 0)},
  landfall: {label: 'Landfall', tag: ['landfall'], re: /\blandfall\b|whenever (?:a|one or more) lands? [^.]*\benters?\b|additional lands?\b|search your library for [^.]*\blands? (?:cards?)?[^.]*battlefield/i, kw: /put [^.]*\bland cards?\b[^.]*onto the battlefield/i},
  walkers: {label: 'Planeswalkers', tag: ['planeswalkers'], re: /\bplaneswalkers? (?:you control|spells?|cards?)\b|\bloyalty (?:counters?|abilit)/i, type: /\bPlaneswalker\b/},
  extracombats: {label: 'Extra combats', tag: ['extra-combats'], re: /additional combat phase/i, kw: /whenever [^.]{1,60}\battacks?\b|\bdouble strike\b/i},
  attack: {label: 'Attack triggers', tag: ['attack-triggers'], re: /whenever (?!enchanted player)[^.]{1,60}\battacks?\b(?! you)|\b(?:myriad|melee|battalion|annihilator|exalted)\b|if [^.]*attacking[^.]*trigger/i},
  anthems: {label: 'Boost your whole team', tag: ['anthems'], re: /creatures you control (?:get|gain|have) |creatures you control with [^.]*\bget \+/i},
  deathtouch: {label: 'Deathtouch', tag: ['deathtouch'], re: /\bdeathtouch\b/i, kw: /\bfights?\b|deals? 1 damage/i},
  ninjutsu: {label: 'Ninjutsu', tag: ['ninjutsu', 'ninjas'], re: /\bninjutsu\b|\bNinjas?\b/, type: /\bNinja\b/, kw: /can't be blocked/i},
  mutate: {label: 'Mutate', tag: ['mutate'], re: /\bmutates?\b/i},
  morph: {label: 'Face-down creatures', tag: ['morph'], re: /\bface-down (?:creatures?|permanents?|spells?|cards? you control)\b|\bturned? [^.]*face up\b|\b(?:mega)?morph\b|\bdisguise\b|\bmanifest\b|\bcloak\b/i},
  pingers: {label: 'Chip away at life (small repeated damage)', tag: ['pingers'], re: /\{T\}[^:\n]*: [^.]*deals? (?:1|2|x) damage|whenever [^.]*, [^.]*deals? (?:1|2|that much) damage/i},
  groupslug: {label: 'Hurt every player (group slug)', tag: ['group-slug'], re: /each (?:player|opponent) (?:loses?|sacrifices)|damage to (?:each|that) (?:player|opponent)|at the beginning of each player's [^.]*(?:damage|loses?)/i},
  grouphug: {label: 'Help every player (group hug)', tag: ['group-hug'], re: /each (?:other )?player (?:may )?(?:draws?|puts?|creates?|gains?|untaps?|searches)|(?:each player|players)[^.]*\badditional (?:card|land|mana)|(?:target|each) opponent (?:draws?|gains?|creates?)|whenever a player taps a land for mana/i},
  chaos: {label: 'Chaos (random effects, swaps, surprises)', tag: ['chaos'], re: /\bat random\b|\bflips? (?:a|two|x|\w+) coins?\b|\brolls? [^.]*\b(?:die|dice|d\d+)\b|chosen randomly|each player [^.]*(?:reveals|exiles) (?:the top|cards from the top)|\bexchanges?\b|(?:change|changes|choose new) (?:the )?targets?\b[^.]*(?:target spell|of target|that spell|with a single target)/i, kw: /(?:opponent|player) gains control of|players? each reveal|each player (?:may )?(?:discards?|shuffles?) (?:their|his or her) (?:hand|graveyard)|exiles? cards from the top of (?:their|his or her|your) library until|goad all|each creature attacks each/i},
  coins: {label: 'Coin flips', tag: ['coin-flip'], re: /\bflips? [^.]*\bcoins?\b|\bcoin flips?\b/i},
  monarch: {label: 'Monarch and initiative', tag: ['monarch'], re: /\bmonarch\b|\bthe initiative\b/i},
  dungeon: {label: 'Dungeons', tag: ['dungeon'], re: /\bdungeons?\b|\bthe initiative\b/i},
  donate: {label: 'Give opponents bad cards', tag: ['donate'], re: /(?:target|an|that|another) (?:opponent|player) gains control of|under (?:target|an|that) (?:opponent|player)['’]s control|target opponent creates|exchange control/i},
  snow: {label: 'Snow', tag: ['snow'], re: /\bsnow\b|\{S\}/i, type: /\bSnow\b/, land: true},
  colorless: {label: 'Colorless', tag: ['colorless'], re: /\bcolorless (?:spells?|creatures?|cards?|permanents?)\b|\bdevoid\b/i, fit: c => (!(c.ci || []).length && !tags(c).land && c.cmc >= 3 ? 0.7 : 0)},
  devotion: {label: 'Devotion', tag: ['devotion'], re: /\bdevotion\b/i, fit: c => ((String(c.m || '').match(/\{([WUBRG])\}(?=.*\{\1\})/g) || []).length >= 2 ? 0.7 : 0)},
  // ----- every other plan Commander players build (owner, 28 Dec: "We need to cover all like ideas not just categories for Deadpool"):
  // EDHREC's list of themes read against this one; what is left out has under about 200 decks, is a creature type, or is one card
  manaramp: {label: 'Ramp (mana ahead of time)', tag: ['ramp', 'mana-dorks', 'mana-rocks'], fit: c => (tags(c).roles.has('ramp') ? 1 : 0)},
  cheatplay: {label: 'Put big creatures into play for free', tag: ['sneak-attack', 'polymorph', 'primal-surge'], re: /put (?:a|an|any number of|up to \w+|that|it|all)[^.]*\b(?:creature|permanent|dragon|eldrazi)s?\b[^.]*(?:from (?:your hand|among them|it)|card)[^.]*onto the battlefield|reveals? cards from the top [^.]*creature card[^\n]*onto the battlefield/i},
  pod: {label: 'Trade creatures up (Birthing Pod)', tag: ['birthing-pod'], re: /sacrifice (?:a|another) creature[^\n]*search your library for a creature card/i, kw: /when [^.]{1,60} dies, (?:you may )?(?:search|return|draw|create)/i},
  castgrave: {label: 'Cast from your graveyard', tag: ['flashback', 'mayhem', 'retrace'], re: /\b(?:flashback|escape|retrace|jump-start|disturb|aftermath|mayhem|harmonize|unearth|embalm|eternalize|encore)\b|(?:cast|play) [^.]*from your graveyard|this card from your graveyard/i},
  delirium: {label: 'Full graveyard (delirium, threshold, descend)', tag: ['delirium', 'descend'], re: /\b(?:delirium|threshold|descended?|undergrowth|spell mastery|fathomless descent)\b|(?:number of|for each|seven or more|four or more) (?:[a-z]+ ){0,5}cards? (?:types )?(?:among cards )?in your graveyard/i},
  fling: {label: 'Throw your creatures (fling)', tag: ['fling'], re: /(?:sacrifice [^.]*creature|sacrificed creature)[^\n]*damage[^\n]*power|damage equal to the sacrificed creature's power|when [^.]{1,60} dies, it deals damage equal to its power/i},
  blood: {label: 'Blood tokens', tag: ['blood'], re: /\bBlood tokens?\b/},
  leaves: {label: 'Leaves the battlefield', tag: ['ltb-effects', 'evoke', 'warp'], re: /\bleaves? the battlefield\b(?! under)|\bevoke\b|\bwarp\b|\brevolt\b|\bvoid —/i},
  commander: {label: 'Your commander is the plan', tag: ['commander-matters'], re: /\bcommanders?\b(?! tax| damage| identity|['’]s color)/i, not: /color identity/i},
  keywords: {label: 'Share keywords (flying, trample and more)', tag: ['keywords'], re: /(?:flying|first strike|vigilance|trample|haste|lifelink|deathtouch|hexproof|indestructible)(?:, [a-z ]+){2,}/i},
  multicolor: {label: 'Multicolored cards', tag: ['multicolor-matters'], re: /\bmulticolored\b|\bfor each color\b|all colors\b|each of its colors|\bconverge\b/i, fit: c => (new Set(String(c.m || '').match(/[WUBRG]/g) || []).size >= 3 ? 0.7 : 0)},
  haste: {label: 'Haste', tag: ['haste'], re: /creatures? [^.]*(?:have|has|gains?) (?:[a-z +/0-9]+(?:,| and) )*haste/i, kw: /\bhaste\b/i},
  prowess: {label: 'Creatures that grow from spells (prowess)', tag: ['prowess', 'heroic'], re: /\bprowess\b|\bheroic\b|\bvalor?iant\b|whenever you cast [^.]*(?:noncreature|instant or sorcery|spell that targets)[^.]*, [^.]*(?:gets? \+|\+1\/\+1 counter)/i},
  saboteurs: {label: 'Combat damage rewards', tag: ['saboteurs', 'freerunning'], re: /whenever [^.]*deals? combat damage to (?:a|an|one or more|target|that|each)? ?(?:player|opponent)/i, kw: /can't be blocked|\bdouble strike\b/i},
  alone: {label: 'Attack with one creature (exalted)', tag: ['exalted'], re: /\bexalted\b|\battacks? alone\b/i},
  myriad: {label: 'Myriad (attack everyone at once)', tag: ['myriad'], re: /\bmyriad\b|for each opponent[^.]*token[^.]*attacking|whenever [^.]*attacks?[^.]*create [^.]*token[^.]*attacking/i},
  lure: {label: 'Force blocks (lure)', tag: ['lure'], re: /(?:must be blocked|able to block [^.]* do so|blocks? (?:it|this creature|[^.]*) (?:this turn )?if able|\bprovoke\b)|whenever [^.]*becomes blocked/i},
  enrage: {label: 'Get hurt for value (enrage)', tag: ['enrage'], re: /\benrage\b|whenever [^.]*(?:creature|~|[A-Z]\w+)[^.]* is dealt damage|deals? \d+ damage to each creature/i},
  indestructible: {label: 'Indestructible', tag: ['indestructible'], re: /\bindestructible\b/i, kw: /destroy all (?:creatures|permanents|nonland)/i},
  lifeswap: {label: 'Swap life totals', tag: ['life-exchange'], re: /exchange (?:life totals|[^.]*life total)|life totals? becomes?|\blife total\b[^.]*equal/i},
  allcounters: {label: 'Counters of every kind', tag: ['counters-matter', 'charge-counters', 'oil-counters'], re: /\bcounters? of any kind|each kind of counter|\bmove [^.]*counters?\b|\bproliferate\b|(?:charge|oil|quest|study|verse|age) counters?\b|twice that many [^.]*counters/i},
  experience: {label: 'Experience counters', tag: ['experience-counters'], re: /\bexperience counters?\b/i, kw: /\bproliferate\b/i},
  timecounters: {label: 'Suspend and time counters', tag: ['time-counters', 'suspend'], re: /\btime counters?\b|\bsuspend(?:ed)?\b|\bvanishing\b|\btime travel\b|\bimpending\b/i, kw: /\bproliferate\b/i},
  radiation: {label: 'Rad counters', tag: ['rad-counters'], re: /\brad counters?\b/i, kw: /\bproliferate\b|each (?:player|opponent) mills/i},
  stun: {label: 'Lock creatures down (tap and stun)', tag: ['stun'], re: /\bstun counters?\b|(?:doesn't|don't) untap during (?:its|their) controllers?['’]|\btap (?:target|all|up to|each|x target) [^.]*creatures?\b/i},
  fog: {label: 'Stop combat damage (fog)', tag: ['turbo-fog', 'aikido'], re: /prevent (?:all|the next|that) [^.]*damage|\bdeflect|damage [^.]*(?:is|would be) dealt to you[^.]*instead|deals that much damage to/i},
  phasing: {label: 'Phasing', tag: ['phasing'], re: /\bphases? (?:out|in)\b|\bphasing\b/i},
  curses: {label: 'Curses', tag: ['curses'], re: /\bCurses?\b|\benchant(?:ed)? player\b/, type: /\bCurse\b/},
  politics: {label: 'Deals and politics', tag: ['politics', 'villainous-choice'], re: /\btempting offer\b|\bwill of the council\b|council's dilemma|\bjoin forces\b|\bparley\b|villainous choice|each opponent (?:may|chooses|faces)|(?:target|an|that) opponent (?:chooses|may)|attacks? (?:one of your opponents|another player|a player other than you)|each player (?:chooses|may)/i},
  hexed: {label: 'Prison (lock opponents out)', tag: ['prison', 'hatebears'], re: /(?:players?|opponents?|permanents|spells|lands?)[^.\n]* (?:can't|don't untap|cost \{?\w\}? ?more)|enters? tapped[^.]*opponents|opponents control enter tapped|unless (?:they|that player|its controller) pays?/i},
  // a table menace (owner, 28 Dec: "more than anything I'm looking to inconvenience other players"): cards that make every opponent's
  // turn worse again and again, whatever the way: a tax, a toll, a forced choice, attack, discard or sacrifice
  annoy: {label: 'Annoy the whole table', re: /whenever (?:an opponent|a player|another player|a creature an opponent controls|one or more (?:opponents|players))[^.\n]*,[^\n]*(?:loses?|damage|discards?|sacrifices?|unless|you (?:may )?(?:draw|create|gain))|at the beginning of (?:each (?:opponent|player|other player)['’]s|each|enchanted player's) [^\n]*(?:loses?|damage|discards?|sacrifices?|goad)|(?:each|enchanted|target) (?:opponent|player)[^.\n]* unless (?:they|that player)|(?:opponents|players|spells your opponents cast|creatures your opponents control)[^.\n]* (?:can't|cost \{?\w\}? more|enter tapped)|villainous choice|\bgoad/i, kw: /each (?:opponent|other player|player) (?:discards?|sacrifices?|loses? \w+ life)/i},
  cantrips: {label: 'Cheap card-draw spells (cantrips)', tag: ['cantrips'], fit: c => (/Instant|Sorcery/.test(frontType(c)) && c.cmc <= 2 && /\bdraw (?:a|two|three|x) cards?\b/i.test(c.o || '') ? 1 : 0), kw: /whenever you cast (?:or copy )?(?:a|an) [^.]*(?:instant|noncreature)/i},
  adventures: {label: 'Adventures', tag: ['adventures'], re: /\bAdventures?\b/, fit: c => (/Adventure/.test(c.t || '') ? 1 : 0)},
  lessons: {label: 'Lessons', tag: ['lessons'], re: /\bLessons?\b|\blearn\b/, type: /\bLesson\b/},
  convoke: {label: 'Creatures pay for spells (convoke)', tag: ['convoke'], re: /\bconvoke\b|tap (?:an|two|three|x|any number of) untapped creatures? you control/i},
  kicker: {label: 'Kicker', tag: ['kicker', 'offspring'], re: /\b(?:multi)?kick(?:er|ed)\b|\boffspring\b|\bkicks\b/i},
  modal: {label: 'Choose-one spells (modal)', tag: ['modal-spells'], re: /\bchoose (?:one|two|three|one or both|one or more|up to \w+) —|\bspree\b|\bescalate\b|\bentwine\b|\bmodal\b/i},
  miracles: {label: 'Miracles', tag: ['miracle'], re: /\bmiracle\b/i, kw: /put [^.]*on top of your library|look at the top/i},
  seconddraw: {label: 'Draw a second card each turn', tag: ['second-draw'], re: /draws? (?:your|their) (?:second|third) card|drawn two or more cards|draws? [^.]*except the first/i},
  hellbent: {label: 'Empty hand', tag: ['hellbent'], re: /\bhellbent\b|no cards in hand|one or fewer cards in (?:your )?hand|discard your hand/i},
  activated: {label: 'Activated abilities', tag: ['activated-abilities'], re: /\bactivated? abilit(?:y|ies)\b|activate abilities|abilities [^.]*cost (?:up to )?\{?\w\}? less/i},
  triggers: {label: 'Double your triggers', tag: ['triggered-abilities'], re: /triggers? an additional time|\btriggered abilit(?:y|ies)\b/i},
  upkeep: {label: 'Upkeep and end step value', tag: ['extra-upkeeps'], re: /additional (?:upkeep|beginning|end) (?:step|phase)/i, kw: /at the beginning of (?:your|each) (?:upkeep|end step)/i},
  affinity: {label: 'Affinity (artifacts make spells cheaper)', tag: ['affinity', 'improvise'], re: /\baffinity\b|\bimprovise\b|\bmetalcraft\b|for each artifact you control/i, fit: c => (/Artifact/.test(frontType(c)) && c.cmc <= 1 ? 0.7 : 0)},
  eggs: {label: 'Small artifacts that replace themselves (eggs)', tag: ['eggs', 'cheerios'], fit: c => (/Artifact/.test(frontType(c)) && c.cmc <= 2 && /sacrifice (?:this artifact|~|it)[^\n]*draw a card|put into a graveyard from the battlefield, draw/i.test(c.o || '') ? 1 : /Artifact/.test(frontType(c)) && !c.cmc ? 0.7 : 0), re: /whenever (?:an|another) artifact [^.]*(?:graveyard|leaves)|whenever you (?:cast|sacrifice) an artifact|return [^.]*artifact cards? [^.]*graveyard/i},
  shrines: {label: 'Shrines', tag: ['shrines'], re: /\bShrines?\b/, type: /\bShrine\b/, kw: /legend rule|\bconstellation\b/i},
  rooms: {label: 'Rooms', tag: ['rooms'], re: /\bRooms?\b|\bunlock\b|\bEerie\b/, type: /\bRoom\b/},
  battles: {label: 'Battles', tag: ['battles'], re: /\bbattles?\b(?!field)|\bdefense counters?\b/i, type: /\bBattle\b/},
  transform: {label: 'Cards that transform', tag: ['transform', 'day-night', 'craft'], re: /\btransform(?:s|ed)?\b|\b(?:daybound|nightbound)\b|\bcraft with\b|day becomes night/i},
  attractions: {label: 'Attractions and stickers', tag: ['attractions', 'stickers'], re: /\bAttractions?\b|\bstickers?\b/i, kw: /\brolls? [^.]*\b(?:die|dice|d\d+)\b/i},
  landanimate: {label: 'Lands that fight', tag: ['land-animation', 'earthbending'], re: /lands?\b[^.]* (?:becomes?|are|is) (?:a |an )?[^.]*creatures?|\bearthbends?\b|land creatures?|\bawaken\b/i, land: true},
  deserts: {label: 'Deserts', tag: ['deserts'], re: /\bDeserts?\b/, type: /\bDesert\b/, land: true},
  gates: {label: 'Gates', tag: ['guildgates'], re: /\bGates?\b/, type: /\bGate\b/, land: true},
  basics: {label: 'Basic lands (Swamps, Forests and so on)', tag: ['swamps-matter', 'islands-matter', 'forests-matter', 'mountains-matter', 'plains-matter'], re: /(?:number of|for each) (?:basic )?(?:Swamps?|Islands?|Forests?|Mountains?|Plains|basic land)|(?:Swamps?|Islands?|Forests?|Mountains?|Plains) you control|\bdomain\b|whenever (?:a|an) (?:Swamp|Island|Forest|Mountain|Plains)|enchanted (?:Swamp|Island|Forest|Mountain|Plains)|basic lands? you control/},
  modular: {label: 'Modular (counters on artifact creatures)', tag: ['modular'], re: /\bmodular\b|artifact creatures?[^.]*\+1\/\+1 counters?|\+1\/\+1 counters? on [^.]*artifact/i},
  ltcring: {label: 'The Ring tempts you', tag: ['the-ring'], re: /\bthe Ring\b|\bRing-bearer\b/},
  party: {label: 'Party (Cleric, Rogue, Warrior, Wizard)', tag: ['party'], re: /\bparty\b|Cleric, Rogue, Warrior/, kw: /\bchangeling\b/i},
  crimes: {label: 'Crimes and outlaws', tag: ['crime', 'outlaws'], re: /\bcommits? a crime\b|\boutlaws?\b/i, fit: c => (/Creature/.test(frontType(c)) && /\b(?:Assassin|Mercenary|Pirate|Rogue|Warlock)\b/.test(frontType(c)) ? 0.7 : 0)},
  connive: {label: 'Connive', tag: ['connive'], re: /\bconnives?\b/i, kw: /whenever you (?:draw|discard)/i},
  explore: {label: 'Explore', tag: ['explore'], re: /\bexplores?\b/i, not: /explore the dungeon/i},
  amass: {label: 'Amass (one growing Army)', tag: ['amass'], re: /\bamass(?:ed|es)?\b|\bArm(?:y|ies)\b/},
  populate: {label: 'Copy your tokens (populate)', tag: ['populate'], re: /\bpopulate\b|cop(?:y|ies) of [^.]*\btokens?\b|twice that many[^.]*tokens/i},
  incubate: {label: 'Incubate', tag: ['incubate'], re: /\bincubates?\b|\bIncubator\b/i},
  firebend: {label: 'Firebending', tag: ['firebending'], re: /\bfirebending\b/i, kw: /whenever [^.]*attacks?[^.]*add \{R\}/i},
  waterbend: {label: 'Waterbending', tag: ['waterbending'], re: /\bwaterbend(?:ing)?\b/i},
  airbend: {label: 'Airbending', tag: ['airbending'], re: /\bairbends?(?:ing)?\b/i},
  speed: {label: 'Speed (start your engines)', tag: ['speed'], re: /\bstart your engines\b|\bmax speed\b|\byour speed\b/i},
  devoid: {label: 'Devoid and Eldrazi drones', tag: ['devoid', 'annihilator'], re: /\bdevoid\b|\bannihilator\b|\bEldrazi (?:Spawn|Scion)\b|\bprocess(?:or)?\b/i},
  manycopies: {label: 'Many copies of one card', tag: ['rat-colony', 'hare-apparent', 'dragons-approach', 'slime-against-humanity', 'shadowborn-apostles', 'persistent-petitioners', 'relentless-rats', 'tempest-hawk', 'templar-knights'], re: /any number of cards named|cards? named|same name/i},
  creatureless: {label: 'Hardly any creatures', tag: ['creatureless', 'blue-moon'], re: /destroy all creatures|noncreature spells? you|if you control no creatures/i, type: /^(?:Legendary )?Planeswalker/},
  vanilla: {label: 'Creatures with no abilities', tag: ['vanilla'], re: /with no abilities/i, fit: c => (/Creature/.test(frontType(c)) && !(c.o || '').trim() ? 0.7 : 0)},
  chromatic: {label: 'Change colors and types', tag: ['color-hack', 'type-hack'], re: /becomes? the (?:color|creature type|basic land type)|(?:is|are) (?:the chosen|every) (?:color|type|creature type)|change the text|of the creature type of your choice/i},
  banding: {label: 'Banding', tag: ['banding'], re: /\bbanding\b|bands with/i},
  tempoplay: {label: 'Get ahead early (tempo)', tag: ['tempo', 'delver'], re: /return target [^.]*to its owner's hand|counter target [^.]*unless/i, fit: c => (/Creature/.test(frontType(c)) && c.cmc <= 2 && /\b(?:flying|can't be blocked|flash|prowess)\b/i.test(c.o || '') ? 0.7 : 0)},
  midrange: {label: 'Balanced (midrange)', tag: ['midrange', 'rock', 'zoo'], fit: c => (/Creature/.test(frontType(c)) && c.cmc >= 3 && c.cmc <= 5 && /\bwhen(?:ever)?\b[^\n]*(?:draw|destroy|exile|create|search|return)/i.test(c.o || '') ? 0.7 : 0)},
  // ----- strategies of the list above whose own reader misses many of the cards their players run: read by that reader first (base),
  // then wider. Only a player picks these, so a deck whose strategy the app reads by itself is scored as before.
  steal: {base: 'theft', label: 'Theft', tag: ['theft'], re: /gain control of|\b(?:opponent|player)(?:['’]s)? [^\n]*exiles? [^\n]*\byou may (?:play|cast)\b|you don't own|from (?:an opponent|that player|target opponent|target player|their|each opponent)['’]?s? (?:library|graveyard|hand)[^\n]*(?:under your control|you may (?:play|cast))|exile[^\n]*(?:mana of any type|as though it were mana)/i},
  taxes: {base: 'stax', label: 'Slow everyone down (stax)', tag: ['stax'], re: /can't (?:cast|attack|untap|activate|search|draw|play)[^.\n]*(?:more than|unless|except)|spells? [^.]*costs? \{?\w\}? ?more|don't untap during|enters? (?:the battlefield )?tapped\b[^.]*(?:opponents|players)|(?:opponents|players)[^.\n]*(?:can't|enter tapped)/i},
  forced: {base: 'goad', label: 'Goad (force opponents to attack)', tag: ['forced-combat'], re: /\bgoad(?:s|ed)?\b|attacks? each (?:combat|turn) if able|attack a player other than you/i},
  freecast: {base: 'cheat', label: 'Free spells (cascade, discover)', tag: ['cascade', 'discover'], re: /\bcascade\b|\bdiscover \w+|without paying (?:its|their|that spell's|this spell's) mana cost/i},
  safe: {base: 'pillowfort', label: 'Hard to attack (pillow fort)', tag: ['pillow-fort'], re: /(?:attack|attacks) you\b|attacking you\b|prevent all [^.]*damage[^.]*to you|can't attack|you have (?:hexproof|shroud|protection)/i},
  richmana: {base: 'bigmana', label: 'Big mana', tag: ['big-mana', 'tron'], re: /add (?:[^.\n]*\{[WUBRGC]\}){3}|additional \{?\w\}|(?:double|twice|three times) [^.]*mana|adds? (?:one|an amount of|that much|x) (?:additional )?mana|add [^.]*for each|unspent mana/i, fit: c => (c.cmc >= 8 ? 0.7 : 0)},
  smalls: {base: 'weenies', label: 'Many small creatures', tag: ['weenies'], re: /(?:power|mana value) (?:2|3) or less|creatures? you control get \+/i},
  libtop: {base: 'topdeck', label: 'Top of library', tag: ['topdeck', 'scry', 'surveil'], re: /top (?:card|\w+ cards) of your library|\bscry\b|\bsurveil\b|on top of your library/i},
  votes: {base: 'voting', label: 'Voting', tag: ['voting'], re: /\bvotes?\b|council's dilemma|will of the council|each player (?:secretly )?chooses/i},
  tapping: {base: 'untap', label: 'Tap and untap', tag: ['tap-untap'], re: /\{Q\}|\buntap (?:target|all|each|another|up to|it|this|that|two|x)\b|becomes? (?:un)?tapped|\{T\}, tap |tapped creatures? you control/i},
  unblocked: {base: 'evasion', label: 'Hard to block', tag: ['unblockable', 'menace', 'landwalk', 'skulk', 'horsemanship'], re: /can't (?:be blocked|block)|\b(?:menace|skulk|fear|intimidate|shadow|horsemanship|\w+walk)\b/i, kw: /deals? combat damage to a player/i},
  milling: {base: 'mill', label: 'Mill opponents', tag: ['mill'], re: /\bmills? (?!four cards, put)|puts? the top [^.]*librar[^.]*graveyard/i}
};
// reminder text is not what a card is about ("(Damage dealt by this creature also causes you to gain that much life.)")
const pkText = c => String(c.o || '').replace(/\([^)]*\)/g, ' ');
const isPick = a => Object.prototype.hasOwnProperty.call(PICKS, a);
// The cards players of a strategy run far more than others do, that its reader above does not see (strat-cards.js, made by
// tools/strat-cards.mjs from EDHREC's theme pages)
const STRATC = new Map();
function stratCards(key) {
  let s = STRATC.get(key);
  if (!s) STRATC.set(key, (s = new Set(typeof STRAT_CARDS !== 'undefined' && STRAT_CARDS[key] ? STRAT_CARDS[key].split('|').map(norm) : [])));
  return s;
}
function pickFit(c, key) {
  // the answer depends only on the card's text and type: kept on the card, as matchAim keeps a creature type's
  const M = c._strat || (c._strat = {}),
    h = M[key];
  if (h && h.o === c.o && h.t === c.t) return h.v;
  const P = PICKS[key],
    o = pkText(c),
    t = frontType(c);
  let v = 0;
  if (P.land || !tags(c).land) {
    if (P.base) v = tags(c).th[P.base] || 0; // the strategy's own reader first
    if (v < 1) v = (P.type && P.type.test(t)) || (P.re && P.re.test(P.not ? o.split('\n').filter(l => !P.not.test(l)).join('\n') : o)) ? 1 : v;
    if (!v && P.fit) v = P.fit(c);
    if (!v && P.kw && P.kw.test(o)) v = 0.7;
    if (v < 0.7 && stratCards(key).has(c._n)) v = 0.7; // what its players run, though the text does not say why (strat-cards.js)
  }
  M[key] = {o: c.o, t: c.t, v};
  return v;
}
// Every strategy by category. A key is a PICKS strategy or a THEMES one; [key, label] gives a THEMES strategy the name shown here, as
// its combined name ("Lifegain / drain", "Enter-the-battlefield / blink") is split into separate strategies.
const STRAT_GROUPS = [
  {id: 'combat', label: 'Attack', keys: ['aggro', 'attack', 'extracombats', ['voltron', 'Voltron (one huge creature)'], 'unblocked', 'saboteurs', 'flying', 'haste', 'anthems', 'infect', 'ninjutsu', 'myriad', 'alone', 'prowess', 'lure', 'banding']},
  {id: 'creatures', label: 'Creatures', keys: ['etb', 'flicker', 'leaves', ['tokens', 'Tokens / go wide'], 'populate', 'clones', 'big', 'cheatplay', 'pod', 'smalls', 'midrange', 'legends', 'commander', 'keywords', 'defenders', 'deathtouch', 'indestructible', 'fight', 'enrage', 'party', 'morph', 'mutate', 'manycopies', 'vanilla', 'creatureless']},
  {id: 'counters', label: 'Counters', keys: ['counters', 'proliferate', 'allcounters', 'kwcounters', 'minus', 'energy', 'experience', 'timecounters', 'radiation', 'modified', 'modular']},
  {id: 'life', label: 'Life', keys: ['lifegained', 'lifedrain', 'selfdamage', 'lifeswap']},
  {id: 'grave', label: 'Graveyard and sacrifice', keys: ['sacrifice', ['graveyard', 'Graveyard'], ['reanimator', 'Reanimation (cards that bring creatures back)'], 'castgrave', 'selfmill', 'delirium', 'selfdiscard', 'fling', 'blood']},
  {id: 'disrupt', label: 'Disrupt opponents', keys: ['annoy', 'discard', 'counterspells', 'removal', 'taxes', 'hexed', 'landkill', 'bounce', 'tempoplay', 'stun', 'milling', 'steal', 'drawpunish', 'donate', 'curses']},
  {id: 'damage', label: 'Direct damage', keys: ['burn', 'pingers', 'groupslug']},
  {id: 'spells', label: 'Spells', keys: ['spells', 'storm', 'copy', 'cantrips', 'freecast', 'xspells', 'flash', 'extraturns', 'convoke', 'kicker', 'modal', 'miracles', 'adventures', 'lessons', 'combo', ['control', 'Control']]},
  {id: 'permanents', label: 'Artifacts and enchantments', keys: ['artifacts', 'affinity', 'eggs', 'equipment', 'vehicles', 'treasure', 'food', 'clues', 'enchantments', 'auras', 'sagas', 'shrines', 'rooms', 'walkers', 'battles', 'transform']},
  {id: 'mana', label: 'Lands and mana', keys: ['manaramp', 'richmana', 'landfall', ['lands', 'Lands matter'], 'landanimate', 'basics', 'gates', 'deserts', 'tapping', 'multicolor', 'chromatic', 'snow', 'colorless', 'devotion']},
  {id: 'cards', label: 'Cards in hand and library', keys: [['draw', 'Draw lots of cards'], 'seconddraw', 'wheels', 'handsize', 'hellbent', 'libtop', 'toolbox', 'exile', 'cycling', 'activated', 'triggers', 'upkeep']},
  {id: 'table', label: 'Politics and luck', keys: ['chaos', 'forced', 'politics', 'grouphug', 'safe', 'fog', 'phasing', 'monarch', 'votes', 'dice', 'coins', 'dungeon']},
  {id: 'named', label: 'Named mechanics', keys: ['amass', 'explore', 'connive', 'crimes', 'ltcring', 'firebend', 'waterbend', 'airbend', 'speed', 'devoid', 'incubate', 'attractions']}
];
// THEMES strategies that stand for more than one of the list's: never offered under their combined name
const STRAT_SPLIT = Object.assign({lifegain: ['lifegained', 'lifedrain'], blink: ['etb', 'flicker']}, Object.fromEntries(Object.keys(PICKS).filter(k => PICKS[k].base).map(k => [PICKS[k].base, [k]])));
// Other names players look a strategy up by, besides its EDHREC themes' names (the search box, ui/gameplan.js)
const STRAT_ALSO = {
  annoy: ['menace inconvenience punish punisher torment nuisance'], pingers: ['chip damage ping steady'],
  chaos: ['coin dice random swap exchange text redirect'], lifegained: ['life gain heal'], lifedrain: ['drain loses life bleed'], sacrifice: ['aristocrats sac outlet death triggers dies'],
  reanimator: ['reanimate resurrect bring back'], flicker: ['blink flicker'], steal: ['theft steal gain control'], taxes: ['stax tax'], hexed: ['prison lock hatebears'], safe: ['pillow fort propaganda'],
  forced: ['goad'], smalls: ['weenie small'], big: ['stompy fatties power matters'], flying: ['fliers'], walkers: ['superfriends planeswalker'], discard: ['hand disruption'], selfdiscard: ['madness looting rummage'],
  castgrave: ['flashback escape jump start unearth mayhem'], freecast: ['cascade discover free'], infect: ['poison toxic'], spells: ['spellslinger instants sorceries'], voltron: ['equipment auras commander damage'],
  unblocked: ['evasion unblockable menace shadow'], exile: ['impulse foretell plot'], grouphug: ['group hug'], groupslug: ['group slug'], landkill: ['armageddon mld'], legends: ['legendary historic'], enchantments: ['enchantress constellation'],
  tapping: ['tap untap'], untap: ['tap untap'], kwcounters: ['keyword counters'], drawpunish: ['wheels punisher nekusar'], fling: ['throw'], fog: ['turbofog'], toolbox: ['tutor search'], creatureless: ['no creatures'], manycopies: ['rat colony relentless rats hare apparent dragons approach shadowborn apostle'],
  clones: ['copy copies duplicate token copies'], copy: ['copy copies duplicate fork'],
  tokens: ['go wide army'], counters: ['+1/+1'], minus: ['-1/-1'], draw: ['card advantage'], manaramp: ['ramp mana rocks dorks'], richmana: ['big mana ramp tron'], transform: ['double faced day night werewolf'], votes: ['council'], donate: ['give away gift'], libtop: ['scry surveil top deck']
};
const stratLabel = k => (isPick(k) ? PICKS[k].label : (THEMES[k] || {label: k}).label);
// An EDHREC theme's name in plain words, where its own says little to a new player (owner, 26 Dec: "chaos doesn't help a player choose")
const TAG_PLAIN = {
  etb: 'Enter the battlefield', chaos: 'Chaos (random effects, swaps, surprises)', discard: 'Hand disruption (discard)', 'group-slug': 'Hurt every player (group slug)',
  'group-hug': 'Help every player (group hug)', stax: 'Slow everyone down (stax)', prison: 'Lock opponents out (prison)', hatebears: 'Small creatures that slow opponents',
  wheels: 'Wheels (everyone gets a new hand)', voltron: 'Voltron (one huge creature)', lifedrain: 'Life drain', pingers: 'Chip away at life (small repeated damage)',
  enchantress: 'Enchantments', stompy: 'Big creatures', aristocrats: 'Aristocrats (death triggers)', 'self-mill': 'Fill your graveyard',
  'self-discard': 'Discard your own cards', 'self-damage': 'Pay life for power', donate: 'Give opponents bad cards', weenies: 'Small creatures',
  storm: 'Storm (many spells in one turn)', toolbox: 'Search for the right card (toolbox)', 'spell-copy': 'Copy your spells', exile: 'Play cards from exile',
  'impulse-draw': 'Play cards from exile this turn', anthems: 'Boost your whole team', 'modified-creatures': 'Improved creatures (modified)', 'coin-flip': 'Coin flips',
  'die-roll': 'Dice rolling', 'forced-combat': 'Force opponents to attack', 'hand-size': 'Keep a full hand', morph: 'Face-down creatures', unblockable: 'Unblockable',
  'pillow-fort': 'Pillow fort (hard to attack)', 'good-stuff': 'Strongest cards (good stuff)', midrange: 'Balanced (midrange)', tempo: 'Get ahead early (tempo)', topdeck: 'Top of library'
};
const tagLabel = t => TAG_PLAIN[t.slug] || t.label;
// a strategy's EDHREC themes, best first
const stratTags = k => (isPick(k) ? PICKS[k].tag || [] : [TAG_OF[k]].filter(Boolean).concat({enchantments: ['auras'], spells: [], sacrifice: ['sacrifice'], tokens: ['go-wide'], big: ['power-matters'], defenders: ['toughness-matters'], legends: ['historic']}[k] || []));
// Fewer decks than this built around a theme say little about it: the strategy is read from the cards' own text instead
const STRAT_TAG_MIN = 100;
// What picking a strategy puts in the deck's plans: this commander's own play data for it when enough players build it, else its text
function stratAim(k, cmd) {
  if (cmd && EDH.key === cmd.n && EDH.state === 'ok')
    for (const s of stratTags(k)) {
      const t = (EDH.tags || []).find(x => x.slug === s);
      if (t && t.count >= STRAT_TAG_MIN) return 'edh:' + s;
    }
  return k;
}
// The strategy an EDHREC theme is, '' for one the list does not have (creature types, good stuff …)
function stratOfTag(slug) {
  for (const g of STRAT_GROUPS) for (const x of g.keys) {
    const k = Array.isArray(x) ? x[0] : x;
    if (stratTags(k)[0] === slug) return k;
  }
  return '';
}
// Every strategy for a commander: [{id, label, items: [{k, aim, label}]}]
function stratCatalog(cmd) {
  return STRAT_GROUPS.map(g => ({
    id: g.id,
    label: g.label,
    items: g.keys
      .map(x => (Array.isArray(x) ? {k: x[0], label: x[1]} : {k: x, label: stratLabel(x)}))
      .filter(x => isPick(x.k) || (THEMES[x.k] && (!THEMES[x.k].v2 || UP.newTh.includes(x.k))))
      .map(x => Object.assign(x, {aim: stratAim(x.k, cmd)}))
  }));
}
// Who a card makes discard (owner, 31 Dec: "count any card that discards towards discard game plans"): self, you (looters, rummagers,
// connive, Blood tokens, costs) or opp, an opponent (told, made to choose, or paying a ward); a symmetrical card is both. A card whose discard is only
// part of what it does (Torment of Hailfire, a ward) counts for hand disruption at 0.7, so Thoughtseize still comes first. A card that only
// discards itself (cycling, channel) is neither: Cycling is a plan of its own. Nor is one that stops you from discarding.
const DISC_WHO = /\b(you|opponents?|players?|they|controllers?|friends?|foes?)\b/gi;
function discards(c) {
  if (c._disc && c._disc.o === c.o) return c._disc;
  const o = c.o || '',
    r = {o, self: /\bconnives?\b/i.test(o) || /\bBlood tokens?\b/.test(o), opp: false},
    text = o.replace(/\([^)]*\)/g, '').replace(/(?:can't|causes?|would) (?:cause )?you to discard|discard (?:this card|another card named)/gi, '');
  for (const s of text.split(/\n|(?<=\.)["”]? /)) {
    if (/\bward—discard/i.test(s)) {
      r.opp = true;
      continue;
    }
    for (const m of s.matchAll(/\bdiscard(s|ed|ing)?\b/gi)) {
      const before = s.slice(0, m.index),
        who = ((before.match(DISC_WHO) || []).pop() || '').toLowerCase(),
        end = (m[1] || '').toLowerCase();
      if (end === 's') {
        // "target player draws two cards, then discards two" is a looter you point at yourself
        if (/target player draws/i.test(before)) r.self = true;
        else if (who !== 'you' || /\b(?:he|she|it|who)\b[^,]*$/i.test(before)) (r.opp = true), /\beach (?:player|friend)\b(?! who can't)(?!.*\bopponent)/i.test(before) && (r.self = true);
      } else if (end === 'ed') {
        if (/\byou(?:['’]ve)? (?:cycled or )?$/i.test(before)) r.self = true;
        else if (/\b(?:opponents?|players?)(?: has)? $/i.test(before)) r.opp = true;
      } else if (/\b(?:opponents?|players?|they|controllers?)(?: (?!you\b)\w+){0,3} $/i.test(before)) r.opp = true;
      else r.self = true;
    }
  }
  return (c._disc = r);
}
// ----- Cards that feed a plan without being the plan (owner, 28 Dec, Trading Post in his reanimator deck: "clearly a misread. It's
// perfect for reanimater") -----
// matchAim answers "is this card one of the plan's own cards": a reanimation spell, or for an EDHREC theme a card on its page. An
// outlet that discards the creature you want back, or sacrifices one again and again, was read as nothing. FEED_* find those two
// jobs in any card's text. The card window reads them (verdict and "Does"); scores and builds still go by matchAim alone.
const FEED_SAC = /(?:^|\n|["“”—•] ?)[^:\n"“”]*\bsacrifices? (?:a|an|another|x|one or more|any number of|two|three)\b[^:.\n"“”]*\b(?:creatures?|permanents?)\b[^:.\n"“”]*:|(?:whenever|at the beginning of|when)\b[^.\n]*, you may (?:pay [^.\n]* and )?sacrifice (?:a|another|any number of) [^.\n]*\b(?:creatures?|permanents?)\b/i,
  FEED_DISCARD = /(?:^|\n|["“”—•(] ?)[^:\n"“”]*\bdiscard (?:a|x|two|three|one or more|any number of) (?:(?:creature|nonland|permanent|black|red|blue|green|white) )*cards?\b[^:.\n"“”]*:|(?:^|\n|["“”—•(] ?)[^:.\n"“”]*\bdiscard your hand\b[^:.\n"“”]*:|additional cost to cast this spell, discard (?:a|x|two|your|one or more)\b(?! land)|\b(?<!s )draw (?:a|two|three|four|x|that many|\d+) cards?[^.\n]*(?:,| and|\.) (?:then |if you do, )?discard (?:a|two|three|that many|x|your) (?:cards?|hand)\b|\byou may discard (?:a|two|up to \w+|any number of|your) (?:creature )?(?:cards?|hand)\b|(?:^|[\n,—•:] ?)discard (?:a|two|up to \w+|any number of|your|all the) (?:cards?|hand)(?: in your hand)?(?:, then|\. if you do,) draw\b|\byour hand, (?:then )?discard a\b|(?:upkeep|attacks), (?:you may )?discard (?:a card|all the cards)|\bor discard a card\b(?=[^\n]*\bdraw|\.)/i;
// Other jobs that feed a plan (owner, 28 Dec, on Pain 101 in the same deck: "tailored for this type of deck"): a creature that comes
// back when it dies, copies of a creature, or a copied trigger is another enter effect; a filled graveyard, or a card got back from it,
// feeds reanimation; creature tokens are fodder; damage or losses for every opponent annoy the whole table.
const FEED_RETURN = /dies(?: this turn)?,[^.\n]*\breturn (?:it|that card|this card|them)\b[^.\n]*to the battlefield|\b(?:undying|persist)\b(?! \w+ —)/i,
  FEED_COPIES = /\btokens? that(?:'s| are|’s) (?:a )?cop(?:y|ies) of (?:another )?(?:target |that |each |a |the )?(?:nontoken |chosen )?creatures?\b|(?:target|that) creature[^\n]*\btokens? that are copies of that creature|copy target (?:activated or )?triggered ability|triggers? an additional time/i,
  FEED_RECUR = /return [^.\n]*creature cards? from your graveyard to your hand|whenever [^.\n]*cards? leaves? your graveyard/i,
  FEED_WHEEL = /each player (?:may )?discards? (?:their|his or her) hand|\bupkeep, discard (?:two|three) cards/i,
  FEED_FODDER = /\bcreates? (?:two|three|four|five|x|that many|a number of|\d+) [^.\n]*creature tokens?|(?:for each [^.\n]*|whenever [^.\n]*|at the beginning of [^.\n]*|:[^.\n]*)\bcreates? an? [^.\n]*creature token/i,
  FEED_LEAVES = /whenever (?:a|another|one or more)[^.,\n]*(?:creatures?|permanents?)[^.,\n]* leaves? the battlefield/i,
  // a copied permanent spell comes in as a token copy (Spider-Verse in a Clones / copies deck)
  FEED_COPYPERM = /\bcopy (?:it|that spell|target [^.\n]*spell)\b[^\n]*\bpermanent spell|\bcopy (?:target |that |a |each )?(?:creature|permanent) spell/i,
  FEED_TABLE = /damage to each (?:opponent|other player|player)\b|noncombat damage to an opponent|each (?:opponent|other player) (?:loses|sacrifices|discards|exiles)|two target players each[^\n]*lose life|target opponent gains control of|attacks? each combat if able/i;
const feeds = c => {
  if (c._feed && c._feed.o === c.o) return c._feed;
  const o = c.o || '',
    t = re => re.test(o);
  return (c._feed = {o: c.o, sac: t(FEED_SAC), dis: t(FEED_DISCARD) || t(FEED_WHEEL), back: t(FEED_RETURN), copies: t(FEED_COPIES), recur: t(FEED_RECUR), mill: PICKS.selfmill.re.test(o), fodder: t(FEED_FODDER), leaves: t(FEED_LEAVES), table: t(FEED_TABLE), copyperm: t(FEED_COPYPERM)});
};
// What each job does for a plan, in words that finish "For <plan>, it …"
const FEED_FOR = {
  reanimator: [['dis', 'puts creatures from your hand in the graveyard to bring back'], ['sac', 'sacrifices creatures so they can come back again'], ['back', 'brings a creature back when it dies'], ['mill', 'fills your graveyard'], ['recur', 'rewards or gets back creatures in your graveyard']],
  sacrifice: [['sac', 'gives you a way to sacrifice creatures'], ['back', 'brings a sacrificed creature back'], ['fodder', 'makes creatures to sacrifice'], ['leaves', 'pays you when a creature leaves']],
  etb: [['back', 'makes a creature enter again when it dies'], ['copies', 'gives you an enter effect again']],
  selfdiscard: [['dis', 'discards your own cards']],
  clones: [['copyperm', 'copies creatures and other permanents as you cast them']],
  annoy: [['table', 'hurts or disrupts your opponents']]
};
Object.assign(FEED_FOR, {graveyard: FEED_FOR.reanimator, aristocrats: FEED_FOR.sacrifice, fling: FEED_FOR.sacrifice, blink: FEED_FOR.etb, flicker: FEED_FOR.etb, 'self-discard': FEED_FOR.selfdiscard, madness: FEED_FOR.selfdiscard, delirium: FEED_FOR.selfdiscard, castgrave: FEED_FOR.selfdiscard, groupslug: FEED_FOR.annoy, 'group-slug': FEED_FOR.annoy});
// Plans that do a card's enter effect again by themselves: a reanimation spell in an enter-the-battlefield deck
const FEED_ETB = new Set(['etb', 'blink', 'flicker']);
// How a card that is not one of plan a's own cards serves it, in words; '' when it does not. a: a deck plan (strategy or edh: theme).
// An EDHREC theme only counts the cards on its page, the ones many of its players run; a card whose text plainly does the plan serves
// it too, however few decks have found it (Pain 101 and Aberrant Return in edh:reanimator).
function aimFeed(c, a) {
  const k = isEdhAim(a) ? a.slice(4) : isPackAim(a) ? packCore(packId(a)) : a,
    f = feeds(c),
    w = (FEED_FOR[k] || []).filter(x => f[x[0]]).map(x => x[1]);
  if (isEdhAim(a) && !w.length) {
    const s = stratOfTag(k) || STRAT_GROUPS.flatMap(g => g.keys.map(x => (Array.isArray(x) ? x[0] : x))).find(x => stratTags(x).includes(k));
    if (s && (isPick(s) || THEMES[s]) && !FEED_PLAIN.has(s) && matchAim(c, s, '') >= 0.7) return 'does just that';
  }
  if (!w.length && FEED_ETB.has(k) && matchAim(c, 'reanimator', '') >= 1) return 'brings a creature back to enter again';
  return w.slice(0, 2).join(' and ');
}
// More cards of a Clones / copies deck (owner, 28 Dec: "Cards that copy abilities should count in clone decks as on plan"): they copy an
// activated or triggered ability (Strionic Resonator), make one trigger again (Panharmonicon), have the abilities of other cards (Necrotic
// Ooze), become a copy, or copy a permanent spell, whose copy is a token (Spider-Verse). Not "except it has this ability" on a copy, not
// reminder text, and not a card that repeats only one creature type's or one mechanic's triggers. Read by matchAim for the plan alone, so
// no commander is offered the plan for having Panharmonicon's text.
const COPY_ABIL =
    /\bcopy (?:up to \w+ |any number of )?(?:target|all(?: other)?|the next|each(?: other)?|another target) (?:[^.\n"]*\b)?(?:activated|triggered|loyalty)\b[^.\n"]*\babilit(?:y|ies)\b|\bcopy (?:that|this|the)(?: spell or| activated| triggered| loyalty)? ability\b|\babilit(?:y|ies)\b(?! of a mana)[^\n"]{0,200}\bcopy it\b/i,
  ABIL_AGAIN = /\btriggers? (?:an additional time|twice|(?:two|three|that many) additional times)\b/i,
  ABIL_ALL = /\b(?:has|have|gains?) (?:all|each) (?:other )?(?:(?:activated|triggered|loyalty)(?: and (?:activated|triggered))? )?abilit(?:y|ies) of\b/i,
  COPY_SELF = /\bbecomes? a copy of\b/i,
  ABIL_NARROW = /\b(?:dungeons?|rooms?|shrines?|sagas?)\b/i;
function copiesMore(c) {
  if (c._cm && c._cm.o === c.o) return c._cm.v;
  const o = (c.o || '').replace(/\([^)]*\)/g, ''),
    again = o.split('\n').some(l => ABIL_AGAIN.test(l) && !ABIL_NARROW.test(l)) && !foreignTribe(c),
    v = !tags(c).land && (COPY_ABIL.test(o) || again || ABIL_ALL.test(o) || COPY_SELF.test(o) || !!feeds(c).copyperm);
  c._cm = {o: c.o, v};
  return v;
}
// Kinds of cards nearly every deck runs: a theme page says more about these than the text does
const FEED_PLAIN = new Set(['artifacts', 'enchantments', 'spells', 'aggro', 'control', 'draw', 'manaramp', 'richmana', 'removal', 'midrange', 'triggers', 'activated', 'legends', 'tribal', 'combo']);

// A strategy the player picked is really in the deck (26 Dec). Measured: +1/+1 counters picked for Gonti, or hand disruption for
// Valgavoth, brought one such card, because the commander's own play data outweighs a strategy its players do not build. A finished
// build holds at least UP.stratMin cards of the first picked strategy and UP.stratMin2 of each other one that is read from card text;
// the rest of the deck is built as before. The best such cards the rules allow (goalRank) take the weakest slots that serve none of
// the picks: never a required, locked or protected card, a critical staple, a winning combo's piece, a land, or a job at or under its
// count. Strategies with this commander's own play data, and decks whose strategy the player did not pick, are left alone.
// Returns the names of the share (kept through the later finishes: nd.stratKeep).
function stratFloor(d, own, keep) {
  if (!UP.stratMin || !d.aimLocked || d.format !== 'commander') return [];
  const aims = d.aims || [],
    picks = aims.filter(a => isPick(a) || isPackAim(a) || (THEMES[a] && THEMES[a].re)),
    // a plan with several parts holds a share of each (packs.js); its own job is filled first
    text = picks.flatMap(a => (isPackAim(a) ? packParts(a).map((p, i) => ({a, i, n: p[1]})).filter(p => p.n) : [{a}]));
  // how it wins (payoffs.js WINS): a few finishers, held like a part of the first plan
  if (picks.length && d.win && WINS[d.win]) text.push({a: aims[0], w: WINS[d.win], n: WINS[d.win].n});
  if (!text.length) return [];
  // with parts, as with more than five plans, nearly every card serves one of the shares
  const many = picks.length > 5 || picks.some(isPackAim);
  // the plans share the deck: up to five hold their full share, more split what those five would hold, at least three cards each
  const each = picks.length > 5 ? Math.max(3, Math.floor((4 * UP.stratMin2) / (picks.length - 1))) : UP.stratMin2;
  const share = u => {
    if (u.w) return u.n;
    // the first plan, and each one the player marked as a main plan too (d.aimMain: how many of the first ones are)
    const at = aims.indexOf(u.a), top = !at;
    if (at && at < (d.aimMain || 1)) return u.i == null ? Math.round(0.8 * UP.stratMin) : Math.ceil(0.8 * u.n);
    if (u.i == null) return top ? UP.stratMin : each;
    // a plan further down holds a smaller package of the same make-up, its own job rounded up
    return top ? u.n : Math[u.i ? 'floor' : 'ceil']((u.n * each * 1.25) / packParts(u.a).reduce((n, p) => n + p[1], 0));
  };
  // a Clones / copies share is made of cards that copy cards; the ones that copy abilities are on plan and stay, but don't stand in for them
  // (measured: they took the place of 2 to 6 of the 16 clones)
  const own1 = (c, u) => fits(c, u) && (u.a !== 'clones' || !!tags(c).th.clones || COPY_SELF.test(c.o || ''));
  const fits = (c, u) => (u.w ? u.w.did(c) : u.i == null ? matchAim(c, u.a, d.tribe) >= 0.7 : packDoes(c, u.a).includes(u.i)),
    rows = () => d.cards.map(e => ({e, c: find(e.n)})).filter(r => r.c && !tags(r.c).land),
    kept = new Set((keep || []).concat((d.contract && d.contract.required) || []).map(norm)),
    combo = new Set(),
    out = [],
    b = d.contract && d.contract.budget && d.contract.budget.limit === 'total' ? +d.contract.budget.total : +((d.budget || {}).total || 0);
  if (COMBOS.list.length) combosOf(d, ctxOf(d).ident).full.filter(x => x.win).forEach(x => x.keys.forEach(k => combo.add(k)));
  for (const a of text) {
    const ctx = ctxOf(d),
      have = new Set(d.cards.map(e => norm(e.n)).concat([d.commander, d.partner].filter(Boolean).map(norm))),
      dis = new Set((d.dismissed || []).map(norm)),
      pool = goalRank(d, a.a, LIB.filter(c =>
        !have.has(c._n) && !dis.has(c._n) && !tags(c).land && own1(c, a) && legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) &&
        (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget')) && mustOk(c, d) && !(own && own.size && !own.has(c._n)))),
      A = analyze(d),
      spare = {},
      n = rows().filter(r => own1(r.c, a)).length;
    // few cards of these colours do it (life drain in red and white: 39): only the better quarter of them, not every weak one
    let need = Math.min(share(a), Math.ceil((pool.length + n) / 4)) - n;
    for (const r in A.roles) spare[r] = A.roles[r] - A.T[r];
    const cuts = rows()
      .filter(r => !r.e.l && !kept.has(r.c._n) && !CORE.has(r.c._n) && !combo.has(r.c._k) && (many || !text.some(x => fits(r.c, x))) && !(sgOn(d) && sgStr(r.c) >= UP.sGuard))
      .map(r => ({c: r.c, s: baseScore(r.c, d, ctx).s, on: many ? text.filter(x => fits(r.c, x)) : []}))
      .sort((x, y) => !!x.on.length - !!y.on.length || x.s - y.s);
    const cnt = many ? new Map(text.map(x => [x, rows().filter(r => fits(r.c, x)).length])) : null;
    for (const r of cuts) {
      if (need <= 0 || !pool.length) break;
      // with more than five plans nearly every card serves one: a card leaves only when each plan it serves has more than its share
      if (r.on.some(x => x === a || cnt.get(x) <= share(x))) continue;
      const jobs = [...tags(r.c).roles].filter(j => j in spare);
      // a job at its count goes only to a card that does the job too
      const i = pool.findIndex(c => jobs.every(j => spare[j] > 0 || tags(c).roles.has(j)) && (!b || (c.p || 0) <= Math.max(r.c.p || 0, b / 60)));
      if (i < 0) continue;
      const add = pool.splice(i, 1)[0];
      jobs.forEach(j => spare[j]--);
      [...tags(add).roles].forEach(j => j in spare && spare[j]++);
      cutCard(d, r.c.n, 1);
      addCard(d, add.n, 1);
      if (cnt) (r.on.forEach(x => cnt.set(x, cnt.get(x) - 1)), text.forEach(x => fits(add, x) && cnt.set(x, cnt.get(x) + 1)));
      need--;
    }
    // the share is kept whole: the cards that were there before as well as the ones just added
    goalRank(d, a.a, rows().map(r => r.c).filter(c => own1(c, a))).slice(0, share(a)).forEach(c => out.includes(c.n) || out.push(c.n));
  }
  aims.filter(isPackAim).forEach(a => packTrim(d, a, aims.indexOf(a) < (d.aimMain || 1) ? 1 : 0.5, {ok: c => legalIn(c, 'commander') && mustOk(c, d) && !(own && own.size && !own.has(c._n)), held: r => r.e.l || kept.has(r.c._n) || CORE.has(r.c._n) || combo.has(r.c._k) || out.includes(r.c.n) || (sgOn(d) && sgStr(r.c) >= UP.sGuard), b}));
  return out;
}

// ----- Does the deck do its main plan? (owner, 28 Dec, after playing his reanimator Deadpool: "I had a ton of mana and didn't find many
// reanimating spells") -----
// A plan's own cards (matchAim) and the cards that feed it (aimFeed) count alike everywhere else: a Reanimator deck with sixteen "Reanimator
// cards" held six that return a creature, and nothing said so. PLAN_DOES names the job itself for the plans where the two differ: did = the
// card does it, want = how many the deck needs when the player picked the plan, few = the least when the plan came from EDHREC (there the
// commander's own players set it: the play rates of such cards on the theme's page). Measured on the theme pages we have: 3 to 8 reanimation
// cards, 3 to 5 sacrifice outlets. Eight in 99 cards: one by turn 7 in 72% of games (three: 37%).
const REANIM_DOES =
  /\b(?:return|put)s?\b[^.]*\b(?:creature|permanent)(?:,? (?:and\/or|or|and) \w+)? cards?\b[^.]*\bgraveyards?\b[^.]*\b(?:on)?to the battlefield|\benchanted creature card (?:on)?to the battlefield|puts all cards they exiled this way onto the battlefield|creature cards? in (?:your|a) graveyard[^]*\breturn (?:the chosen|that|those|them) ?(?:cards?)? to the battlefield/i;
const PLAN_DOES = {
  reanimator: {did: c => { const o = (c.o || '').replace(/\([^)]*\)/g, ''); return REANIM_DOES.test(o) || EXILE_BACK.test(o); }, want: 8, few: 5, one: 'card that brings creatures back', many: 'cards that bring creatures back'},
  sacrifice: {did: c => feeds(c).sac, want: 4, few: 3, one: 'card that sacrifices creatures', many: 'cards that sacrifice creatures'}
};
const planJobDid = (c, k) => {
  const m = c._pd && c._pd.o === c.o ? c._pd : (c._pd = {o: c.o});
  return k in m ? m[k] : (m[k] = !tags(c).land && !!PLAN_DOES[k].did(c));
};
// The main plan's count: {k, a, want, have, did, one, many}; null when the first plan has no job of its own to count. Fewer are asked
// for where the colors have few such cards.
function planJob(d) {
  if (!UP.planDo || !d || d.format !== 'commander') return null;
  const a = (d.aims || [])[0],
    tag = a && isEdhAim(a) ? a.slice(4) : '',
    k = !a ? '' : isPackAim(a) ? packCore(packId(a)) : !tag ? a : PLAN_DOES[tag] ? tag : stratOfTag(tag) || (tag === 'aristocrats' ? 'sacrifice' : '');
  if (!Object.prototype.hasOwnProperty.call(PLAN_DOES, k)) return null;
  const P = PLAN_DOES[k],
    did = c => planJobDid(c, k),
    id = ctxOf(d).ident,
    picked = d.aimAuto === false || !!d.aimLocked,
    pg = tag && (EDH.tmap || {})[tag];
  let want = P.want;
  if (!picked && pg) {
    let n = 0;
    (pg.map || pg).forEach((x, key) => {
      const c = IDX.get(key);
      if (c && did(c)) n += x.inc != null ? x.inc : +x || 0;
    });
    want = Math.max(P.few, Math.min(P.want, Math.round(n * 1.2)));
  } else if (!picked) want = P.few;
  want = Math.min(want, Math.ceil(planJobPool(k, id) / 4));
  if (!want) return null;
  return {k, a, want, did, one: P.one, many: P.many, have: d.cards.reduce((n, e) => { const c = find(e.n); return n + (c && did(c) ? 1 : 0); }, 0)};
}
// how many cards of these colors do the job, among those people play
let PLAN_POOL = {lib: null, m: new Map()};
function planJobPool(k, id) {
  if (PLAN_POOL.lib !== LIB || PLAN_POOL.n !== LIB.length) PLAN_POOL = {lib: LIB, n: LIB.length, m: new Map()};
  const key = k + '|' + id.slice().sort().join('');
  if (!PLAN_POOL.m.has(key)) PLAN_POOL.m.set(key, LIB.reduce((n, c) => n + (c.r && c.r < 6000 && legalIn(c, 'commander') && c.ci.every(z => id.includes(z)) && planJobDid(c, k) ? 1 : 0), 0));
  return PLAN_POOL.m.get(key);
}
