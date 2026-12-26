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
  reanimator: {label: 'Reanimator', tag: ['reanimator'], fit: c => (AIM_TEXT.reanimator(c) ? 1 : /Creature/.test(frontType(c)) && c.cmc >= 7 ? 0.7 : 0)},
  selfmill: {label: 'Fill your graveyard', tag: ['self-mill', 'dredge'], re: /\byou mill\b|(?:^|[.,:—\n] ?|then |may )mills? (?:a|two|three|four|five|six|x|\d+) cards?|put (?:the rest|the top [^.]*|them|those cards) into your graveyard|\bsurveil \d|\bdredge\b/im},
  discard: {label: 'Hand disruption (discard)', tag: ['discard'], re: /\b(?:opponents?|players?) (?:\w+ ){0,3}discards?\b|(?:opponent|player)(?:['’]s)? (?:reveals? (?:their|his or her) hand|hand and choose)|look at target (?:opponent|player)['’]s hand/i},
  selfdiscard: {label: 'Discard your own cards', tag: ['self-discard', 'madness', 'looting'], re: /whenever you discard|\bmadness\b|\bdiscard (?:a|two|three|x|\d+|your|any number of|one or more) (?:[a-z]+ )?(?:cards?|hand)\b/i},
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
  pingers: {label: 'Small repeated damage', tag: ['pingers'], re: /\{T\}[^:\n]*: [^.]*deals? (?:1|2|x) damage|whenever [^.]*, [^.]*deals? (?:1|2|that much) damage/i},
  groupslug: {label: 'Hurt every player (group slug)', tag: ['group-slug'], re: /each (?:player|opponent) (?:loses?|sacrifices)|damage to (?:each|that) (?:player|opponent)|at the beginning of each player's [^.]*(?:damage|loses?)/i},
  grouphug: {label: 'Help every player (group hug)', tag: ['group-hug'], re: /each (?:other )?player (?:may )?(?:draws?|puts?|creates?|gains?|untaps?|searches)|(?:each player|players)[^.]*\badditional (?:card|land|mana)|(?:target|each) opponent (?:draws?|gains?|creates?)|whenever a player taps a land for mana/i},
  chaos: {label: 'Random effects', tag: ['chaos'], re: /\bat random\b|\bflips? (?:a|two|x|\w+) coins?\b|\brolls? [^.]*\b(?:die|dice|d\d+)\b|chosen randomly|each player [^.]*(?:reveals|exiles) (?:the top|cards from the top)/i},
  coins: {label: 'Coin flips', tag: ['coin-flip'], re: /\bflips? [^.]*\bcoins?\b|\bcoin flips?\b/i},
  monarch: {label: 'Monarch and initiative', tag: ['monarch'], re: /\bmonarch\b|\bthe initiative\b/i},
  dungeon: {label: 'Dungeons', tag: ['dungeon'], re: /\bdungeons?\b|\bthe initiative\b/i},
  donate: {label: 'Give opponents bad cards', tag: ['donate'], re: /(?:target|an|that|another) (?:opponent|player) gains control of|under (?:target|an|that) (?:opponent|player)['’]s control|target opponent creates|exchange control/i},
  snow: {label: 'Snow', tag: ['snow'], re: /\bsnow\b|\{S\}/i, type: /\bSnow\b/, land: true},
  colorless: {label: 'Colorless', tag: ['colorless'], re: /\bcolorless (?:spells?|creatures?|cards?|permanents?)\b|\bdevoid\b/i, fit: c => (!(c.ci || []).length && !tags(c).land && c.cmc >= 3 ? 0.7 : 0)},
  devotion: {label: 'Devotion', tag: ['devotion'], re: /\bdevotion\b/i, fit: c => ((String(c.m || '').match(/\{([WUBRG])\}(?=.*\{\1\})/g) || []).length >= 2 ? 0.7 : 0)}
};
// reminder text is not what a card is about ("(Damage dealt by this creature also causes you to gain that much life.)")
const pkText = c => String(c.o || '').replace(/\([^)]*\)/g, ' ');
const isPick = a => Object.prototype.hasOwnProperty.call(PICKS, a);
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
    v = (P.type && P.type.test(t)) || (P.re && P.re.test(P.not ? o.split('\n').filter(l => !P.not.test(l)).join('\n') : o)) ? 1 : 0;
    if (!v && P.fit) v = P.fit(c);
    if (!v && P.kw && P.kw.test(o)) v = 0.7;
  }
  M[key] = {o: c.o, t: c.t, v};
  return v;
}
// Every strategy by category. A key is a PICKS strategy or a THEMES one; [key, label] gives a THEMES strategy the name shown here, as
// its combined name ("Lifegain / drain", "Enter-the-battlefield / blink") is split into separate strategies.
const STRAT_GROUPS = [
  {id: 'combat', label: 'Attack', keys: ['aggro', 'attack', 'extracombats', ['voltron', 'Voltron (one huge creature)'], 'evasion', 'flying', 'anthems', 'infect', 'ninjutsu']},
  {id: 'creatures', label: 'Creatures', keys: ['etb', 'flicker', ['tokens', 'Tokens / go wide'], 'clones', 'big', 'weenies', 'legends', 'defenders', 'deathtouch', 'fight', 'morph', 'mutate']},
  {id: 'counters', label: 'Counters', keys: ['counters', 'proliferate', 'kwcounters', 'minus', 'energy', 'modified']},
  {id: 'life', label: 'Life', keys: ['lifegained', 'lifedrain', 'selfdamage']},
  {id: 'grave', label: 'Graveyard and sacrifice', keys: ['sacrifice', ['graveyard', 'Graveyard'], 'reanimator', 'selfmill', 'selfdiscard']},
  {id: 'disrupt', label: 'Disrupt opponents', keys: ['discard', 'counterspells', 'removal', ['stax', 'Slow everyone down (stax)'], 'landkill', 'bounce', 'mill', 'theft', 'drawpunish', 'goad', 'donate']},
  {id: 'damage', label: 'Direct damage', keys: ['burn', 'pingers', 'groupslug']},
  {id: 'spells', label: 'Spells', keys: ['spells', 'storm', 'copy', 'cheat', 'xspells', 'flash', 'extraturns', 'combo', ['control', 'Control']]},
  {id: 'permanents', label: 'Artifacts and enchantments', keys: ['artifacts', 'equipment', 'vehicles', 'treasure', 'food', 'clues', 'enchantments', 'auras', 'sagas', 'walkers']},
  {id: 'mana', label: 'Lands and mana', keys: ['landfall', ['lands', 'Lands matter'], 'bigmana', 'untap', 'snow', 'colorless', 'devotion']},
  {id: 'cards', label: 'Cards in hand and library', keys: [['draw', 'Draw lots of cards'], 'wheels', 'handsize', 'topdeck', 'toolbox', 'exile', 'cycling']},
  {id: 'table', label: 'Politics and luck', keys: ['grouphug', 'pillowfort', 'monarch', 'voting', 'chaos', 'dice', 'coins', 'dungeon']}
];
// THEMES strategies that stand for more than one of the list's: never offered under their combined name
const STRAT_SPLIT = {lifegain: ['lifegained', 'lifedrain'], blink: ['etb', 'flicker']};
const stratLabel = k => (isPick(k) ? PICKS[k].label : (THEMES[k] || {label: k}).label);
// An EDHREC theme's name in plain words, where its own says little to a new player (owner, 26 Dec: "chaos doesn't help a player choose")
const TAG_PLAIN = {
  etb: 'Enter the battlefield', chaos: 'Random effects', discard: 'Hand disruption (discard)', 'group-slug': 'Hurt every player (group slug)',
  'group-hug': 'Help every player (group hug)', stax: 'Slow everyone down (stax)', prison: 'Lock opponents out (prison)', hatebears: 'Small creatures that slow opponents',
  wheels: 'Wheels (everyone gets a new hand)', voltron: 'Voltron (one huge creature)', lifedrain: 'Life drain', pingers: 'Small repeated damage',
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
// A strategy the player picked is really in the deck (26 Dec). Measured: +1/+1 counters picked for Gonti, or hand disruption for
// Valgavoth, brought one such card, because the commander's own play data outweighs a strategy its players do not build. A finished
// build holds at least UP.stratMin cards of the first picked strategy and UP.stratMin2 of each other one that is read from card text;
// the rest of the deck is built as before. The best such cards the rules allow (goalRank) take the weakest slots that serve none of
// the picks: never a required, locked or protected card, a critical staple, a winning combo's piece, a land, or a job at or under its
// count. Strategies with this commander's own play data, and decks whose strategy the player did not pick, are left alone.
// Returns the names of the share (kept through the later finishes: nd.stratKeep).
function stratFloor(d, own, keep) {
  if (!UP.stratMin || !d.aimLocked || d.format !== 'commander') return [];
  const aims = (d.aims || []).slice(0, AIM_PICK_MAX),
    text = aims.filter(a => isPick(a) || (THEMES[a] && THEMES[a].re));
  if (!text.length) return [];
  const fits = (c, a) => matchAim(c, a, d.tribe) >= 0.7,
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
      pool = goalRank(d, a, LIB.filter(c =>
        !have.has(c._n) && !dis.has(c._n) && !tags(c).land && fits(c, a) && legalIn(c, 'commander') && c.ci.every(z => ctx.ident.includes(z)) &&
        (ctx.cap === Infinity || underCap(c.p, d.tier || 'budget')) && mustOk(c, d) && !(own && own.size && !own.has(c._n)))),
      A = analyze(d),
      spare = {},
      n = rows().filter(r => fits(r.c, a)).length;
    // few cards of these colours do it (life drain in red and white: 39): only the better quarter of them, not every weak one
    let need = Math.min(a === aims[0] ? UP.stratMin : UP.stratMin2, Math.ceil((pool.length + n) / 4)) - n;
    for (const r in A.roles) spare[r] = A.roles[r] - A.T[r];
    const cuts = rows()
      .filter(r => !r.e.l && !kept.has(r.c._n) && !CORE.has(r.c._n) && !combo.has(r.c._k) && !text.some(x => fits(r.c, x)) && !(sgOn(d) && sgStr(r.c) >= UP.sGuard))
      .map(r => ({c: r.c, s: baseScore(r.c, d, ctx).s}))
      .sort((x, y) => x.s - y.s);
    for (const r of cuts) {
      if (need <= 0 || !pool.length) break;
      const jobs = [...tags(r.c).roles].filter(j => j in spare);
      // a job at its count goes only to a card that does the job too
      const i = pool.findIndex(c => jobs.every(j => spare[j] > 0 || tags(c).roles.has(j)) && (!b || (c.p || 0) <= Math.max(r.c.p || 0, b / 60)));
      if (i < 0) continue;
      const add = pool.splice(i, 1)[0];
      jobs.forEach(j => spare[j]--);
      [...tags(add).roles].forEach(j => j in spare && spare[j]++);
      cutCard(d, r.c.n, 1);
      addCard(d, add.n, 1);
      need--;
    }
    // the share is kept whole: the cards that were there before as well as the ones just added
    goalRank(d, a, rows().map(r => r.c).filter(c => fits(c, a))).slice(0, a === aims[0] ? UP.stratMin : UP.stratMin2).forEach(c => out.includes(c.n) || out.push(c.n));
  }
  return out;
}
