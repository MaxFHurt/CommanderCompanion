// ===== What a game plan gives you (owner, 28 Dec: "Reanimator should have a benefit to reanimation. Like enter the battlefield. But for
// this deck it would need to be enter the battlefield effects that damage opponents or heal or choose chaos. But let's say it was a +1/+1
// counter etb deck that needs to be able to be assembled ... if you pick something like token generation you should be able to pick what
// tokens") =====
// A plan's loop says how it runs; its payoffs say what for. PAYS are the kinds, read from what a card does when a creature enters or dies:
// its own trigger, or one that watches your other creatures (Impact Tremors, Blood Artist), since both pay on every return.
// Token kinds are read from the token itself: Treasure, Food, Clue ..., the creature type, or a copy.
const PAYS = {
  hurt: {label: 'Hurt opponents', re: /\b(?:opponents?|players?|controller) (?:each )?loses? [^.\n]*life|\blose(?:s)? half (?:their|his or her) life|damage[^.\n]* to (?:each opponent|any (?:other )?target|target (?:player|opponent)|each player|each other player|that player|one, two, or three targets|up to|any number of|its controller)|damage divided as you choose/i},
  heal: {label: 'Gain life', re: /\byou gain [^.\n]*life|\byou (?:each )?gain\b|\byour life total becomes/i},
  hand: {label: 'Attack hands', re: /(?:opponent|player)s?\b[^.\n]*\b(?:discards?|exiles? [^.\n]*from (?:their|his or her) hand)|\bplayer reveals (?:their|his or her) hand/i},
  board: {label: 'Destroy their board', re: /\b(?:destroy|exile) (?:up to [^.\n]{1,12} )?(?:other )?(?:target|all|each|another target)(?! (?:cards?\b|creature cards?\b))(?![^.\n]*graveyard)[^.\n]*|(?:opponent|player)s?\b[^.\n]*\bsacrifices? |gets? -\d+\/-\d+|gets? -x\/-x|damage[^.\n]* to (?:up to one |another |each |any |one or two )?(?:other )?(?:target )?creature|return (?:up to [^.\n]{1,10} )?(?:target|each|all) [^.\n]*(?:nonland|creature|permanent)[^.\n]*to (?:its|their) owner(?:'s|s'|s’|’s) hands?/i},
  chaos: {label: 'Cause chaos', re: /\bat random\b|\bflip (?:a|two|x|\w+) coins?\b|\broll (?:a|two|x|\w+) (?:d\d+|six-sided)|\bexchange control\b|\bgains? control of\b|\beach player (?:shuffles|returns|exiles|reveals|puts|chooses)|\bfor each player, choose\b|\bchaos ensues\b|\bcascade\b/i},
  counters: {label: '+1/+1 counters', re: /\+1\/\+1 counters?\b|\bproliferate\b/i},
  tokens: {label: 'Make tokens', re: /\bcreates? [^.\n]*\btokens?\b|\binvestigate\b|\bamass\b|\bpopulate\b/i},
  draw: {label: 'Draw cards', re: /\byou (?:may )?draw\b|(?:^|[,.] |then |and )(?:you may )?draw (?:a|two|three|x|that many|cards)\b|\bput (?:one|two|that card|it) [^.\n]*into your hand|\binvestigate\b|\bsearch your library for [^.\n]*\binto your hand/i},
  mana: {label: 'Get mana', re: /\btreasure\b|\bsearch your library for [^.\n]*\bland|\badd (?:\{|one|two|three|x|that much)|\buntap (?:up to )?[^.\n]*lands?/i}
};
// What sets a plan's payoffs off: the words of the trigger, for each plan that has one. A plan that is its own payoff (control, combo,
// annoy the whole table) asks nothing.
const PAY_EVENTS = {
  enter: /\b(?:enters?|entered|dies?|is put into a graveyard from the battlefield)\b/i,
  dies: /\b(?:dies?|sacrificed?s?|put into a graveyard from the battlefield)\b/i,
  life: /\byou gain (?:or lose )?life|\bgain life\b/i,
  land: /\blands?\b[^,\n]*\b(?:enters?|entered)\b|\bplay a land\b/i,
  cast: /\byou cast\b|\bcast or copy\b/i,
  counter: /\bcounters?\b[^,\n]*\b(?:put|placed|removed)\b|\bput [^,\n]*counters?\b/i,
  attack: /\battacks?\b|\bcombat damage\b|\bblocked\b/i,
  discard: /\bdiscards?\b/i,
  draw: /\b(?:draws?|discards?)\b/i,
  artifact: /\bartifacts?\b[^,\n]*\b(?:enters?|put into|leaves?)|\bsacrifice (?:an|another|one or more) (?:artifact|token|clue|food|treasure)|\bcast an artifact/i,
  enchant: /\benchantments?\b[^,\n]*\benters?\b|\bcast an enchantment|\bconstellation\b/i
}, PAY_OF = {
  reanimator: 'enter', etb: 'enter', clones: 'enter', big: 'enter', legends: 'enter', tokens: 'enter', sacrifice: 'dies', graveyard: 'enter', lifegain: 'life', lands: 'land', spells: 'cast',
  exile: 'cast', counters: 'counter', aggro: 'attack', saboteurs: 'attack', voltron: 'attack', forced: 'attack', vehicles: 'attack', discard: 'discard', wheels: 'draw', artifacts: 'artifact', enchantments: 'enchant'
};
const PAY_TRIG = /\b(?:when|whenever|at) ([^,\n]*?), ?([^\n]*(?:\n[•+][^\n]*)*)/gi,
  // in the enter and dies plans: a trigger on lands, equipment or an opponent's permanent is another game
  PAY_SKIP = /\b(?:lands?|artifacts?|enchantments?|auras?|equipment) (?:you control )?(?:enters|entered)|opponents? control|\benters? tapped\b/i;
// What card c pays when event ev happens: {kinds, self: as it arrives or dies itself, watch: for your other creatures}, sets of PAYS keys
function payRead(c, ev) {
  if (!c._pay || c._pay.o !== c.o) c._pay = {o: c.o, m: {}};
  if (c._pay.m[ev]) return c._pay.m[ev];
  const o = (c.o || '').replace(/\([^)]*\)/g, ''),
    own = ev === 'enter' || ev === 'dies',
    r = {kinds: new Set(), self: new Set(), watch: new Set()};
  for (const m of o.matchAll(PAY_TRIG)) {
    if (!PAY_EVENTS[ev].test(m[1]) || (own && PAY_SKIP.test(m[1]))) continue;
    const others = /\b(?:another|a|one or more|other|each|nontoken) (?:[^,\n]*\b)?(?:creatures?|permanents?|tokens?)\b/i.test(m[1]),
      self = /\bthis (?:creature|permanent|enchantment|artifact|vehicle)\b|^~|\bor another\b/i.test(m[1]) || !others,
      does = m[2].replace(/\bprevent [^.\n]*/gi, '');
    for (const k in PAYS) if (PAYS[k].re.test(does)) {
      r.kinds.add(k);
      self && r.self.add(k);
      others && r.watch.add(k);
    }
  }
  return (c._pay.m[ev] = r);
}
// Token kinds a card makes, by the name on the token: 'Treasure', 'Zombie', 'copy'
const TOK_THINGS = ['Treasure', 'Food', 'Clue', 'Blood', 'Map', 'Powerstone', 'Gold', 'Junk', 'Incubator', 'Role', 'Lander', 'Mutagen'],
  TOK_CRE = /\bcreates? [^.\n]*?((?:[A-Z][\w'’-]+ )+)(?:artifact |enchantment |legendary |snow )*creature tokens?/g;
function tokRead(c) {
  if (c._tok && c._tok.o === c.o) return c._tok.k;
  const o = c.o || '', k = new Set();
  TOK_THINGS.forEach(t => new RegExp('\\b' + t + ' tokens?\\b').test(o) && k.add(t));
  if (/\binvestigates?\b/i.test(o)) k.add('Clue');
  if (/\bamass(?:es)?\b/i.test(o)) k.add('Army');
  for (const m of o.matchAll(TOK_CRE)) m[1].trim().split(/\s+/).forEach(w => !/^(?:X|Create|Creates|The|A)$/.test(w) && k.add(w));
  if (/\btokens? that(?:'s| are|’s) (?:a )?cop(?:y|ies)\b/i.test(o)) k.add('copy');
  c._tok = {o: c.o, k};
  return k;
}
// Kinds of chaos, asked for when a plan or a payoff is chaos
const CHAOS_KINDS = {
  rnd: {label: 'Random effects', re: /\bat random\b|\bchaos ensues\b|\bshuffles?\b[^\n]*\breveals?\b|\bfor each player, choose\b/i},
  luck: {label: 'Coin flips and dice', re: /\bflips? [^.\n]*\bcoins?\b|\brolls? [^.\n]*(?:\bd\d+|\bdi(?:e|ce)\b)/i},
  swap: {label: 'Swaps and stolen cards', re: /\bexchange control\b|\bgains? control of\b/i},
  free: {label: 'Surprise free spells', re: /\bcascade\b|\bdiscover \d|\bexiles? [^\n]*\btop [^\n]*\bwithout paying\b/i}
};
const chaosHas = (c, L) => L.some(k => CHAOS_KINDS[k].re.test((c.o || '').replace(/\([^)]*\)/g, '')));
// How the deck wins (deck.win): n finishers that do it join the first plan's shares (stratFloor); '' leaves it to the engine
const WINS = {
  drain: {label: 'Slow drain', n: 6, did: c => !tags(c).land && /\beach (?:opponent|other player) loses\b|damage to each (?:opponent|other player|player)\b/i.test(c.o || '')},
  combat: {label: 'Combat', n: 6, did: c => !tags(c).land && (['anthems', 'extracombats', 'unblocked'].some(k => pickFit(c, k) >= 1))},
  combo: {label: 'One big combo', n: 5, did: c => !tags(c).land && (tags(c).roles.has('tutor') || matchAim(c, 'combo', '') >= 1)}
};
