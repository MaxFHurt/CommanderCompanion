// ===== What the deck will do (owner, 25 Dec: "at the bottom where a player confirms ... a short message that explains a summary
// of what the selected mechanics will produce") =====
// A few plain sentences above Generate this deck, read from the mechanics picked: what the first one does (it leads the build),
// what the others add, how the first two that work together do so, and how such a deck usually wins. Words a new player knows.
// A mechanic is an EDHREC theme ('edh:<slug>'), a text theme (THEMES) or a game plan ('plan:<chain>'); all three read one table.
// SUM_DO: key: [what you do, how it usually wins (when the mechanic itself is a way to win)]; both follow "you" / "win by".
const SUM_DO = {
  tokens: ['fill the board with creature tokens', 'attacking with a wide army'],
  counters: ['grow your creatures with +1/+1 counters', 'attacking with creatures too big to block well'],
  sacrifice: ['sacrifice your own creatures for value', 'draining opponents as creatures die'],
  graveyard: ['use your graveyard as a second hand', ''],
  reanimator: ['bring huge creatures back from your graveyard early', 'attacking with huge creatures ahead of schedule'],
  spells: ['cast lots of instants and sorceries', 'turning every spell into damage or value'],
  storm: ['cast many spells in a single turn', 'one explosive turn full of spells'],
  artifacts: ['fill the board with artifacts that power each other up', ''],
  treasure: ['make Treasure tokens for extra mana', ''],
  food: ['make Food tokens for extra value', ''],
  clues: ['make Clue tokens to draw extra cards', ''],
  vehicles: ['attack with Vehicles crewed by your creatures', 'attacking with Vehicles'],
  equipment: ['arm your creatures with Equipment', 'attacking with well-armed creatures'],
  enchantments: ['play lots of enchantments that reward each other', ''],
  auras: ['make a creature huge with Auras', 'attacking with one huge creature'],
  lifegain: ['get rewarded for gaining life', 'outlasting opponents or draining their life'],
  lifedrain: ['drain life from your opponents', 'draining everyone to zero'],
  lands: ['play extra lands for rewards', ''],
  voltron: ['make one creature huge, often your commander', 'attacking with that one creature'],
  blink: ['reuse the abilities creatures have when they enter', ''],
  recast: ['return your creatures to your hand to cast them again', ''],
  bounce: ['return permanents to their owners’ hands', ''],
  burn: ['deal damage straight to your opponents', 'burning opponents out'],
  aggro: ['attack early and often', 'attacking before opponents set up'],
  extracombats: ['attack more than once in a turn', 'taking extra attacks in one turn'],
  extraturns: ['take extra turns', 'taking several turns in a row'],
  control: ['answer what your opponents play', 'staying in control until a late finisher lands'],
  counterspells: ['counter your opponents’ spells', ''],
  draw: ['draw far more cards than anyone else', ''],
  wheels: ['make everyone swap their hand for new cards', ''],
  discard: ['make opponents discard their cards', ''],
  selfdiscard: ['discard your own cards for value', ''],
  handsize: ['get rewarded for a full hand', ''],
  drawpunish: ['punish opponents for drawing cards', 'damaging opponents with every card they draw'],
  mill: ['put opponents’ libraries into their graveyards', 'emptying opponents’ libraries'],
  flying: ['attack with creatures that fly', 'attacking over the top of blockers'],
  evasion: ['attack with creatures that are hard to block', 'attacking past blockers'],
  defenders: ['build a wall of high-toughness creatures', 'turning all that toughness into damage'],
  goad: ['force opponents to attack each other', 'letting opponents wear each other down'],
  untap: ['untap your permanents to use them again', ''],
  theft: ['use your opponents’ cards against them', 'beating opponents with their own cards'],
  stax: ['slow everyone down with rules that hurt them more than you', 'taking over while opponents are stuck'],
  voting: ['profit from making the table vote', ''],
  clones: ['copy the best creatures on the table', ''],
  big: ['play huge creatures', 'attacking with huge creatures'],
  weenies: ['play many small, cheap creatures', 'attacking with many small creatures'],
  kwcounters: ['put ability counters, such as flying, on your creatures', ''],
  countersany: ['collect counters of every kind', ''],
  proliferate: ['add more to every counter you already have', ''],
  cheat: ['cast extra spells for free', ''],
  topdeck: ['play cards from the top of your library', ''],
  infect: ['give opponents poison counters', 'giving opponents ten poison counters'],
  minus: ['shrink creatures with -1/-1 counters', ''],
  pillowfort: ['make yourself hard to attack', ''],
  grouphug: ['give the whole table extra cards and mana', ''],
  groupslug: ['punish every player for normal plays', 'wearing the whole table down'],
  chaos: ['make games unpredictable with random effects, swaps and surprises', ''],
  dice: ['roll dice for bonuses', ''],
  coins: ['flip coins for big effects', ''],
  legends: ['play legendary and other historic cards that reward each other', ''],
  walkers: ['use several planeswalkers every turn', 'reaching their strongest abilities'],
  bigmana: ['make far more mana than your opponents', ''],
  xspells: ['pour your mana into spells that grow with it', 'one giant spell'],
  combo: ['put together cards that win on the spot', 'completing a combo'],
  toolbox: ['search your library for the right card at the right time', ''],
  midrange: ['play strong cards at every stage of the game', 'building a lead one strong card at a time'],
  goodstuff: ['play the strongest cards in your colors', 'out-powering the table'],
  tempo: ['get ahead before opponents settle in', 'attacking while opponents catch up'],
  commander: ['build everything around your commander', ''],
  cycling: ['trade cards for new ones by cycling', ''],
  energy: ['save up energy for strong effects', ''],
  exile: ['play cards from exile', ''],
  copy: ['copy your own spells', ''],
  sagas: ['play Sagas that tell their story again and again', ''],
  morph: ['surprise opponents with face-down creatures', ''],
  monarch: ['become the monarch for an extra card each turn', ''],
  dungeon: ['explore dungeons for rewards', ''],
  landkill: ['destroy lands to slow opponents down', ''],
  etb: ['play creatures that do something when they enter', ''],
  attack: ['get a bonus each time you attack', 'attacking every turn'],
  selfdamage: ['pay your own life for power', ''],
  pingers: ['deal damage a little at a time, every turn', 'wearing opponents down with steady damage'],
  mutate: ['merge creatures into one with many abilities', 'attacking with your merged creature'],
  politics: ['make deals with the table', ''],
  modified: ['improve creatures with counters, Equipment and Auras', 'attacking with improved creatures'],
  flash: ['play your cards on opponents’ turns', ''],
  snow: ['play snow cards that reward each other', ''],
  colorless: ['play powerful colorless cards', ''],
  devotion: ['play cards full of one color’s mana symbols for big payoffs', ''],
  anthems: ['make your whole team stronger', 'attacking with a boosted team'],
  deathtouch: ['use creatures that destroy whatever they fight', ''],
  ninjutsu: ['sneak Ninjas in when an attack gets through', 'landing hit after hit'],
  donate: ['give opponents cards they do not want', ''],
  selfmill: ['put your own cards into your graveyard to use from there', ''],
  removal: ['destroy or exile what opponents play', 'staying in control until your own threats land'],
  fight: ['make your creatures fight opponents’ creatures', ''],
  // the rest of the plans a player can pick (owner, 28 Dec; engine/strats.js)
  manaramp: ['get more mana than the table early', ''],
  cheatplay: ['put huge creatures into play without paying for them', 'attacking with huge creatures ahead of schedule'],
  pod: ['trade each creature for a better one from your library', ''],
  castgrave: ['cast cards a second time from your graveyard', ''],
  delirium: ['fill your graveyard to switch on stronger effects', ''],
  fling: ['throw your biggest creatures at opponents', 'throwing one huge creature at an opponent'],
  blood: ['make Blood tokens to trade cards you do not need', ''],
  leaves: ['get rewarded when your cards leave the battlefield', ''],
  keywords: ['share abilities such as flying and trample across your team', 'attacking with a team that has every ability'],
  multicolor: ['play cards of many colors that reward each other', ''],
  haste: ['attack with creatures the turn they arrive', 'attacking before opponents can react'],
  prowess: ['grow your creatures by casting spells', 'attacking with creatures your spells made huge'],
  saboteurs: ['get rewarded each time your creatures hit a player', ''],
  alone: ['attack with one boosted creature at a time', 'landing one big attacker each turn'],
  myriad: ['attack every opponent at the same time', 'attacking the whole table at once'],
  lure: ['choose how opponents have to block', ''],
  enrage: ['get rewarded when your creatures are hurt', ''],
  indestructible: ['play creatures that cannot be destroyed', ''],
  lifeswap: ['swap or reset life totals', 'swapping a low life total for a high one'],
  allcounters: ['collect and multiply counters of every kind', ''],
  experience: ['collect experience counters that never go away', ''],
  timecounters: ['wait a few turns for strong cards at a low price', ''],
  radiation: ['give opponents rad counters that cost them life and cards', 'wearing opponents down with radiation'],
  modular: ['move counters between your artifact creatures', 'attacking with one huge artifact creature'],
  hexed: ['stop opponents from doing what they want', 'taking over while opponents are locked out'],
  stun: ['tap opponents’ creatures and keep them tapped', ''],
  curses: ['put Curses on your opponents', 'letting your Curses wear opponents down'],
  annoy: ['make every turn a little worse for your opponents', 'wearing the whole table down'],
  cantrips: ['play cheap spells that replace themselves', ''],
  convoke: ['use your creatures to pay for spells', ''],
  kicker: ['pay extra for a bonus on your spells', ''],
  modal: ['play flexible spells that do what you need', ''],
  miracles: ['set up the top of your library for huge cheap spells', ''],
  adventures: ['use one card twice, first as a spell and then as a creature', ''],
  lessons: ['cast Lessons that reward each other', ''],
  affinity: ['use artifacts to make your spells cheaper', ''],
  eggs: ['use small artifacts that draw a card when they go', ''],
  shrines: ['build a row of Shrines that power each other up', 'letting your Shrines do more each turn'],
  rooms: ['unlock Rooms for one effect after another', ''],
  battles: ['attack Battles to flip them into something better', ''],
  transform: ['play cards that turn into stronger ones', ''],
  landanimate: ['turn your lands into creatures', 'attacking with your lands'],
  basics: ['get rewarded for playing many basic lands', ''],
  gates: ['collect Gates that reward each other', ''],
  deserts: ['use Deserts for extra value', ''],
  chromatic: ['change what color or type cards are', ''],
  seconddraw: ['get rewarded for drawing extra cards each turn', ''],
  hellbent: ['get rewarded for an empty hand', ''],
  activated: ['use abilities on your cards again and again', ''],
  triggers: ['make your abilities happen twice', ''],
  upkeep: ['collect value at the start and end of every turn', ''],
  fog: ['cancel combat damage or turn it back on attackers', ''],
  phasing: ['make cards vanish until they are safe or useful', ''],
  amass: ['grow one big Army', 'attacking with a huge Army'],
  populate: ['copy your best tokens', 'attacking with copies of your best token'],
  explore: ['explore for lands and bigger creatures', ''],
  connive: ['trade weak cards for better ones while your creatures grow', ''],
  crimes: ['get rewarded for targeting opponents and their cards', ''],
  party: ['gather a Cleric, Rogue, Warrior and Wizard', 'attacking with a full party'],
  ltcring: ['let the Ring make one creature stronger and stronger', ''],
  firebend: ['make mana by attacking', ''],
  waterbend: ['use your creatures and artifacts to pay for water abilities', ''],
  airbend: ['send cards away for a while, yours or theirs', ''],
  speed: ['reach top speed for stronger effects', ''],
  devoid: ['play Eldrazi and the cards that support them', 'attacking with Eldrazi'],
  incubate: ['make Incubators that turn into creatures', ''],
  attractions: ['visit Attractions and use stickers', ''],
  manycopies: ['play many copies of the same card', 'attacking with a crowd of the same creature'],
  creatureless: ['win with hardly any creatures', ''],
  vanilla: ['reward creatures that have no abilities', 'attacking with boosted simple creatures'],
  banding: ['attack and block in bands so you choose the damage', '']
};
// Names that mean one of the rows above: EDHREC slugs, text themes and game plans
const SUM_AS = {
  'go-wide': 'tokens', populate: 'tokens', amass: 'tokens',
  'plus-1-plus-1-counters': 'counters', 'counters-matter': 'countersany', 'modified-creatures': 'modified',
  aristocrats: 'sacrifice', 'self-mill': 'graveyard', dredge: 'graveyard', flashback: 'graveyard',
  spellslinger: 'spells', cantrips: 'spells', prowess: 'spells', 'spell-copy': 'copy', affinity: 'artifacts',
  enchantress: 'enchantments', 'lands-matter': 'lands', landfall: 'lands', 'land-destruction': 'landkill',
  'extra-combats': 'extracombats', 'extra-turns': 'extraturns', 'card-draw': 'draw', 'self-discard': 'selfdiscard', madness: 'selfdiscard',
  unblockable: 'evasion', 'toughness-matters': 'defenders', 'forced-combat': 'goad', 'tap-untap': 'untap',
  hatebears: 'stax', prison: 'stax', stompy: 'big', 'power-matters': 'big', cascade: 'cheat', discover: 'cheat',
  'minus-1-minus-1-counters': 'minus', 'pillow-fort': 'pillowfort', 'group-hug': 'grouphug', 'group-slug': 'groupslug',
  'die-roll': 'dice', 'coin-flip': 'coins', historic: 'legends', legendary: 'legends', planeswalkers: 'walkers',
  ramp: 'bigmana', 'big-mana': 'bigmana', 'mana-rocks': 'bigmana', 'mana-dorks': 'bigmana', 'x-spells': 'xspells',
  'good-stuff': 'goodstuff', 'commander-matters': 'commander', 'attack-triggers': 'attack', 'self-damage': 'selfdamage',
  'impulse-draw': 'exile',
  flicker: 'blink', lifegained: 'lifegain',
  steal: 'theft', taxes: 'stax', forced: 'goad', freecast: 'cheat', safe: 'pillowfort', richmana: 'bigmana', smalls: 'weenies', libtop: 'topdeck',
  votes: 'voting', tapping: 'untap', unblocked: 'evasion', milling: 'mill', tempoplay: 'tempo'
};
// A text theme or game plan whose key means something else than the EDHREC theme of that name
const SUM_OWN = {'plan:discard': 'selfdiscard', enchantments: 'enchantments'};
// EDHREC's creature-type themes (their slugs); the words come from the theme's own name
const SUM_TYPE = new Set(
  ('dragons elves zombies humans vampires angels goblins eldrazi dinosaurs wizards demons faeries pirates cats merfolk elementals phyrexians knights birds rats ' +
    'slivers ninjas hydras soldiers spirits allies assassins squirrels warriors shapeshifters horrors dwarves saprolings insects spiders mutants rogues dogs ' +
    'clerics wolves frogs rabbits wraiths bears heroes villains werewolves myr snakes artificers gods thopters orcs beasts treefolk halflings sphinxes otters ' +
    'constructs oozes fungi robots golems samurai giants bats tyranids apes wurms lizards mice turtles devils lhurgoyfs raccoons skeletons time-lords monkeys ' +
    'monks scarecrows necrons plants druids minotaurs crabs illusions borg horses advisors nightmares unicorns kithkin phoenixes daleks praetors archers avatars ' +
    'detectives cybermen rebels gorgons drakes gnomes astartes whales moonfolk pegasi satyrs shamans foxes goats griffins mercenaries sharks atogs elders ' +
    'berserkers elephants klingons barbarians officers specters cephalids kor nobles bards fractals symbiotes ogres minions shades crocodiles sea-creatures').split(' ')
);
// How two mechanics help each other, by their keys in alphabetical order; 'type' is any creature type
const SUM_PAIR = {
  'sacrifice+tokens': 'The tokens are what you sacrifice.',
  'sacrifice+treasure': 'Treasures are easy to sacrifice and pay for your spells.',
  'graveyard+sacrifice': 'What you sacrifice comes back from the graveyard to be used again.',
  'reanimator+sacrifice': 'What you sacrifice comes back from the graveyard to be used again.',
  'lifegain+sacrifice': 'Deaths can gain you life while opponents lose it.',
  'food+sacrifice': 'Food gives you something to sacrifice besides creatures.',
  'food+lifegain': 'Eating Food sets off your life-gain rewards.',
  'counters+tokens': 'The counters turn small tokens into real threats.',
  'counters+lifegain': 'Gaining life can add counters to your creatures.',
  'counters+proliferate': 'Each extra counter makes your creatures bigger.',
  'counters+infect': 'The +1/+1 counters make each poisonous hit count for more.',
  'infect+proliferate': 'Once an opponent is poisoned, you can add more without attacking.',
  'evasion+infect': 'Creatures that are hard to block deliver the poison.',
  'evasion+voltron': 'Being hard to block makes sure the big hit lands.',
  'counters+type': 'The counters make the whole team bigger.',
  'tokens+type': 'Tokens of the same type get the same boosts.',
  'aggro+tokens': 'The tokens give you more attackers every turn.',
  'anthems+tokens': 'Every boost counts once for each token.',
  'extracombats+tokens': 'Each extra attack uses your whole army again.',
  'lands+tokens': 'Extra lands can bring extra creatures with them.',
  'graveyard+lands': 'Lands in your graveyard can be played again.',
  'bigmana+lands': 'The extra lands also give you the mana for big plays.',
  'big+bigmana': 'The extra mana gets your huge creatures out early.',
  'bigmana+xspells': 'The more mana you make, the bigger those spells get.',
  'burn+spells': 'Many of your spells also deal damage.',
  'draw+spells': 'The extra cards keep the spells coming.',
  'copy+spells': 'Copies give you each spell twice.',
  'spells+tokens': 'Casting spells can also make creatures.',
  'spells+storm': 'Cheap spells set up the big turn.',
  'artifacts+treasure': 'Treasures count as artifacts too.',
  'artifacts+equipment': 'Equipment counts as artifacts too.',
  'equipment+voltron': 'The Equipment is what makes that creature huge.',
  'auras+voltron': 'The Auras are what make that creature huge.',
  'auras+enchantments': 'Auras count as enchantments too.',
  'enchantments+voltron': 'Auras help that creature and count as enchantments.',
  'graveyard+selfdiscard': 'What you discard stays useful in your graveyard.',
  'reanimator+selfdiscard': 'Discarding is how the big creatures get into your graveyard.',
  'graveyard+reanimator': 'A full graveyard gives you more creatures to bring back.',
  'draw+selfdiscard': 'Extra cards give you plenty to discard.',
  'blink+clones': 'Copies use those enter abilities too.',
  'clones+etb': 'Copies use those enter abilities too.',
  'blink+etb': 'Each creature’s enter ability can be used many times.',
  'goad+pillowfort': 'Opponents fight each other while you stay safe.',
  'drawpunish+wheels': 'Each new hand punishes your opponents.',
  'discard+wheels': 'Each new hand also throws the old one away.',
  'lifedrain+lifegain': 'Draining opponents also gains you life.',
  'combo+toolbox': 'Searching your library finds the combo.'
};
// One picked mechanic: {key, does, win}
function sumRead(a, tribe) {
  // a plan reads as the mechanic at its heart, under its own id (packs.js)
  if (isPackAim(a)) return Object.assign(sumRead(packCore(packId(a)), tribe), {id: a});
  const own = !isEdhAim(a),
    s = String(a).replace(/^(edh|plan):/, ''),
    lab = aimLabel(a, tribe);
  if (a === 'tribal' || (!own && SUM_TYPE.has(s))) {
    const many = a === 'tribal' ? '' : lab;
    return {
      key: 'type',
      id: many || 'tribal',
      does: many ? 'build a team of ' + many + ' that make each other stronger' : 'build a team of ' + (tribe || 'one creature type') + ' creatures that make each other stronger',
      win: many ? 'attacking with your ' + many : 'attacking with that team'
    };
  }
  const key = SUM_OWN[a] || SUM_AS[s] || s,
    r = SUM_DO[key];
  return r ? {key, id: key, does: r[0], win: r[1]} : {key: '', id: a, does: 'play cards built around ' + lab, win: ''};
}
const sumList = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]);
// The summary of the mechanics in order of priority: {does, also, fit, win}, each a sentence or ''. null with none. o.apart: the
// play data says two of them pull apart, so nothing is said of how they fit; o.good: they share most of their key cards; o.win:
// the ways to win read from the deck built ahead (engine/goal.js goalRead).
function planSummary(aims, tribe, o) {
  o = o || {};
  const R = [];
  (aims || []).forEach(a => {
    const r = sumRead(a, tribe);
    if (!R.some(x => x.id === r.id)) R.push(r); // Sacrifice and Aristocrats say the same thing: once
  });
  if (!R.length) return null;
  let fit = '';
  if (!o.apart) {
    for (let j = 1; j < R.length && !fit; j++) for (let i = 0; i < j && !fit; i++) fit = SUM_PAIR[[R[i].key, R[j].key].sort().join('+')] || '';
    if (!fit && o.good && R.length > 1) fit = 'They work well together.';
  }
  return {
    does: 'You ' + R[0].does + '.',
    also: R.length > 1 ? 'You also ' + sumList(R.slice(1).map(r => r.does)) + '.' : '',
    fit,
    win: sumWin(WIN_WAY[o.how] || (R.find(r => r.win) || {win: ''}).win, o.win)
  };
}
const sumFront = n => cbFront(n).split(',')[0];
// the way to win the player picked (engine/payoffs.js WINS)
const WIN_WAY = {drain: 'draining every opponent a little each turn', combat: 'attacking with your whole team', combo: 'putting together one big combo'};
// How it wins: the plan's own way, and what the deck built ahead really holds for it (a complete combo, finishers …)
function sumWin(way, routes) {
  const by = k => (routes || []).find(r => r.kind === k),
    c = by('combo'),
    f = by('finisher') || by('drain') || by('threats') || by('commander'),
    names = r => sumList(r.cards.slice(0, 2).map(sumFront));
  if (!routes) return way ? 'You usually win by ' + way + '.' : '';
  if (way) return 'You win by ' + way + (c ? ', or with the combo ' + c.cards.map(sumFront).join(' + ') : f ? ', helped by ' + names(f) : '') + '.';
  if (c) return 'You win with the combo ' + c.cards.map(sumFront).join(' + ') + (f ? ', or with ' + names(f) : '') + '.';
  return f ? 'You win with ' + names(f) + '.' : '';
}
// ----- Do the picked mechanics work together? (engine/goal.js goalFit, from each theme's own decks) -----
// Theme pages read only to compare: kept apart from EDH.tmap, which the generator builds with.
const FITM = {key: '', m: {}, busy: ''};
const fitMap = t => (EDH.tmap && EDH.tmap[t]) || (FITM.key === EDH.key && FITM.m[t]) || null;
// {good, apart: [a, b], swap}: every pair fits; the later pick that fits none of the others and the one it is furthest from; a theme
// this commander's players build that fits the rest. null until the pages are in, or when the picks are not play-data themes.
function fitRead(c, mech) {
  if (EDH.key !== c.n || EDH.state !== 'ok' || mech.length < 2) return null;
  if (FITM.key !== EDH.key) Object.assign(FITM, {key: EDH.key, m: {}, busy: ''});
  const L = mech.map(aimSlug).filter((t, i, A) => t && A.indexOf(t) === i);
  if (L.length < 2) return null;
  const miss = L.filter(t => !fitMap(t));
  if (miss.length) return fitLoad(miss), null;
  const f = (a, b) => goalFit(fitMap(a), fitMap(b)),
    row = L.map((t, i) => L.map((u, j) => (i === j ? null : f(t, u))));
  let bad = -1;
  for (let i = L.length - 1; i > 0 && bad < 0; i--) {
    const v = row[i].filter(x => x != null);
    if (v.length && Math.max(...v) < GOAL_APART) bad = i;
  }
  if (bad < 0) return {good: L.every((t, i) => row[i].every((x, j) => i === j || (x != null && x >= GOAL_GOOD)))};
  const rest = L.filter((t, i) => i !== bad),
    from = L.map((t, i) => i).filter(i => i !== bad).sort((i, j) => (row[bad][i] == null ? 9 : row[bad][i]) - (row[bad][j] == null ? 9 : row[bad][j]))[0],
    // a better match: among the themes its players build most, the first that fits every other pick and says something new
    ids = new Set(L.map(t => sumRead('edh:' + t, '').id)),
    alts = (EDH.tags || []).slice(0, 10).map(t => t.slug).filter(t => !L.includes(t) && !ids.has(sumRead('edh:' + t, '').id)),
    need = alts.filter(t => !fitMap(t) && FITM.m[t] !== false);
  if (need.length) fitLoad(need);
  const swap = alts.filter(fitMap).map(t => ({t, v: Math.min(...rest.map(u => f(t, u) || 0))})).filter(x => x.v >= GOAL_GOOD).sort((p, q) => q.v - p.v)[0];
  return {good: false, apart: ['edh:' + L[bad], 'edh:' + L[from]], swap: swap && !need.length ? 'edh:' + swap.t : ''};
}
function fitLoad(L) {
  const k = EDH.key + '|' + L.join();
  if (FITM.busy === k) return;
  FITM.busy = k;
  const name = EDH.key,
    slug = edhSlug(name);
  Promise.all(L.map(t => readTheme(slug, t).then(m => FITM.key === name && (FITM.m[t] = m || false)))).then(() => {
    if (FITM.busy === k) FITM.busy = '';
    genAheadShow();
  });
}
// ----- The deck built ahead (ui/storage.js genPrefetch, GENP): key cards, what to expect, tradeoffs -----
const aheadNow = () => GENP.nd && GENP.nd.commander === S.gen.cmd && GENP.read;
const usdS = v => '$' + (v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(v ? 2 : 0));
const SUM_COL = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
// What hurts such a deck, by the lead mechanic: said when the deck itself shows nothing worse
const SUM_RISK = {
  tokens: 'A board wipe sets you back.', type: 'A board wipe sets you back.', counters: 'A board wipe sets you back.', big: 'A board wipe sets you back.', weenies: 'A board wipe sets you back.',
  graveyard: 'Cards that empty graveyards hurt it.', reanimator: 'Cards that empty graveyards hurt it.',
  voltron: 'Losing that one creature sets you back.', auras: 'Losing that one creature sets you back.', equipment: 'Cards that destroy artifacts hurt it.',
  artifacts: 'Cards that destroy artifacts hurt it.', treasure: 'Cards that destroy artifacts hurt it.', enchantments: 'Cards that destroy enchantments hurt it.',
  infect: 'Poison makes you a target early.', stax: 'Slowing everyone down makes you a target.', groupslug: 'Punishing everyone makes you a target.',
  combo: 'One well-timed answer can stop the combo.', storm: 'One well-timed answer can stop your big turn.', walkers: 'Attacks on your planeswalkers slow you down.'
};
// A mechanic the deck could not fill: under 60% of the cards its players' decks run for it
const goalThin = x => x.want >= 5 && x.have < 0.6 * x.want;
// Up to two short warnings, worst first, each read from the deck built ahead
function sumTrade(r, nd, tribe) {
  const out = [],
    b = nd.contract && nd.contract.budget,
    usd = b && b.limit === 'total' ? +b.total : 0;
  r.mech.filter(goalThin).forEach(x => out.push('Only ' + x.have + ' ' + aimLabel(x.a, tribe) + ' card' + (x.have === 1 ? '' : 's') + ' fit; most of these decks run about ' + x.want + '.'));
  if (usd && EDH.key === nd.commander && EDH.map) {
    const inD = new Set(nd.cards.map(e => (find(e.n) || {})._n)),
      own = ownSet(nd);
    let n = 0;
    EDH.map.forEach((x, k) => {
      const c = x.inc >= 0.4 && IDX.get(k);
      if (c && !inD.has(c._n) && !own.has(c._n) && c.p > Math.max(3, usd / 20)) n++;
    });
    if (n > 1) out.push('Your $' + usd + ' budget leaves out ' + n + ' popular cards.');
  }
  if (r.colors >= 3 && r.landUsd >= 25 && r.landUsd >= 0.35 * r.price) out.push(SUM_COL[r.colors] + ' colors need pricey lands: ' + usdS(r.landUsd) + ' of the ' + usdS(r.price) + '.');
  if (r.stuck >= 0.1) out.push('You miss a color you need in ' + Math.round(100 * r.stuck) + '% of test games.');
  if (r.turn >= 11) out.push('It takes a while to win.');
  const k = r.aims.length && SUM_RISK[sumRead(r.aims[0], tribe).key];
  if (!out.length && k) out.push(k);
  return out.slice(0, 2);
}
const sumTurn = t => (t > JG.turns ? 'Slow to win' : 'Wins around turn ' + t);
function aheadHtml(st) {
  if (GENP.off === 'search') return '<p class="note" style="margin:8px 0 0">Cards, price and power show once the plans have been compared.</p>';
  if (GENP.off) return '';
  const r = aheadNow(),
    g = S.gen;
  // the same space while the deck is being built, so the button below does not move under a finger
  if (!r)
    return (
      '<div class="cbp sumk wait" aria-hidden="true">' + '<span class="cbt"><i></i><b>&nbsp;</b></span>'.repeat(GOAL_KEYS) + '</div><div class="row sumx"><span class="chip">Choosing the cards…</span></div>'
    );
  const wait = !GENP.fresh,
    nd = GENP.nd,
    T = sumTrade(r, nd, nd.tribe || st.tribe),
    sw = g.keyOpen && r.keys.includes(g.keyOpen) && !wait ? genSwapList(g.keyOpen) : null;
  return (
    '<div class="cbp sumk' + (wait ? ' wait' : '') + '" role="group" aria-label="Key cards. Tap one to swap it">' +
    r.keys.map(n => sumTile(n, 'gen-key', g.keyOpen === n ? ' cmd' : '', g.keyOpen === n)).join('') +
    '</div>' +
    (sw
      ? '<div class="sumsw"><div class="row"><span class="lab" style="margin:0">Swap ' + esc(sumFront(g.keyOpen)) + ' for</span><button class="btn sm" data-act="card" data-n="' + esc(g.keyOpen) + '">Read card</button></div>' +
        (sw.length ? '<div class="cbp sumk">' + sw.map(n => sumTile(n, 'gen-keyswap', '')).join('') + '</div>' : '<p class="note" style="margin:0">No other card fits this plan and budget as well.</p>') +
        '</div>'
      : '') +
    '<div class="row sumx">' +
    (wait
      ? '<span class="chip">Updating the deck…</span>'
      : '<span class="chip">' + usdS(r.price) + (libCount() ? ' to buy' : '') + '</span>' + (r.power != null ? '<span class="chip">Power ' + Math.round(r.power) + ' of 100</span>' : '') + '<span class="chip">' + sumTurn(r.turn) + '</span>') +
    ((g.swaps || {}).list && g.swaps.list.length ? '<button class="btn sm" data-act="gen-keyundo">Undo ' + (g.swaps.list.length === 1 ? 'swap' : 'swaps') + '</button>' : '') +
    '</div>' +
    (T.length && !wait ? '<p class="note sumt">⚠ ' + esc(T.join(' ')) + '</p>' : '')
  );
}
function sumTile(n, act, cls, on) {
  const c = find(n);
  return (
    '<button class="cbt' + cls + '" data-act="' + act + '" data-n="' + esc(n) + '"' + (on != null ? ' aria-expanded="' + !!on + '"' : '') + '>' + cbArt(c) + '<b>' + esc(sumFront(n)) + '</b></button>'
  );
}
// What may take a key card's place, inside the budget the deck has left
function genSwapList(n) {
  const nd = GENP.nd,
    own = ownSet(nd),
    b = nd.contract && nd.contract.budget,
    left = b && b.limit === 'total' ? Math.max(+b.total - GENP.read.price, 0.1 * b.total) : Infinity; // the rebuild saves elsewhere for a slightly dearer card
  return goalSwaps(nd, n, 3, {own, room: left});
}
// A swap is written into the contract: the old card is left out, the new one must be in; the deck is built again around it.
function genKeySwap(from, to) {
  const g = S.gen,
    k = archK(),
    drop = (L, n) => (L || []).filter(x => norm(x) !== norm(n));
  g.swaps = g.swaps && g.swaps.cmd === g.cmd ? g.swaps : {cmd: g.cmd, list: []};
  g.swaps.list.push({from, to});
  k.required = drop(k.required, from).concat(drop([to], from));
  k.excluded = drop(k.excluded, to).concat([from]);
  k.preset = 'custom';
  g.keyOpen = '';
}
function genSwapsUndo() {
  const g = S.gen,
    k = g.k,
    L = (g.swaps && g.swaps.list) || [];
  if (k && L.length) {
    const to = new Set(L.map(x => norm(x.to))),
      from = new Set(L.map(x => norm(x.from)));
    k.required = (k.required || []).filter(n => !to.has(norm(n)));
    k.excluded = (k.excluded || []).filter(n => !from.has(norm(n)));
  }
  g.swaps = null;
  g.keyOpen = '';
}
function sumAct(act, n) {
  const g = S.gen;
  if (act === 'gen-key') {
    if (!GENP.fresh) return;
    g.keyOpen = g.keyOpen === n ? '' : n;
    return genAheadShow();
  }
  if (act === 'gen-keyswap') genKeySwap(g.keyOpen, n);
  else if (act === 'gen-keyundo') genSwapsUndo();
  else if (act === 'gen-fitswap') {
    const [a, b] = String(n).split('|'),
      i = g.mech.indexOf(a);
    if (i >= 0) g.mech.splice(i, 1, b);
  }
  openGenerate();
}
// The box above Generate this deck. Nothing picked: the plans the engine starts from, once this commander's play data is in.
function planSumHtml(c, st) {
  const g = S.gen,
    picked = (g.mech || []).length > 0,
    loaded = EDH.key === c.n && EDH.state === 'ok';
  if (g.swaps && g.swaps.cmd !== c.n) genSwapsUndo(); // another commander: its swaps go with it
  const aims = picked ? g.mech : loaded ? (EDH.tags || []).slice(0, 3).map(t => 'edh:' + t.slug) : [],
    fit = picked ? fitRead(c, g.mech) : null,
    r = GENP.fresh && !GENP.off && aheadNow(),
    // a picked mechanic whose play data did not load is not in the deck: it is named, not promised
    lost = picked && r ? g.mech.filter(a => !GENP.nd.aims.includes(a)) : [],
    s = planSummary(lost.length ? GENP.nd.aims : aims, st.tribe, {apart: !!(fit && fit.apart), good: !!(fit && fit.good), win: r ? r.win : null, how: picked && WINS[g.win] ? g.win : ''}),
    lab = a => aimLabel(a, st.tribe),
    ahead = UP.arch ? aheadHtml(st) : '';
  if (!s && !ahead) return '<div id="gen-sum" hidden></div>';
  return (
    '<div class="tip" id="gen-sum" style="display:block"><b><small>' +
    (picked || r ? 'What this deck will do' : 'What this deck will likely do') +
    '</small></b>' +
    (s ? '<div style="margin-top:4px">' + esc([s.does, s.also, s.fit, s.win].filter(Boolean).join(' ')) + '</div>' : '') +
    (lost.length ? '<p class="sumfit">⚠ ' + esc(lost.map(lab).join(' and ')) + ' could not be loaded, so this deck leaves ' + (lost.length > 1 ? 'them' : 'it') + ' out. Try again in a moment.</p>' : '') +
    (fit && fit.apart
      ? '<div class="sumfit"><span>⚠ ' + esc(lab(fit.apart[0]) + ' pulls a different way from ' + lab(fit.apart[1]) + ': few decks run both.') + '</span>' +
        (fit.swap ? '<button class="btn sm" data-act="gen-fitswap" data-n="' + esc(fit.apart[0] + '|' + fit.swap) + '">Use ' + esc(lab(fit.swap)) + ' instead</button>' : '') +
        '</div>'
      : '') +
    ahead +
    '</div>'
  );
}
// Redraw the box alone (the deck built ahead is ready, or a theme page came in): the rest of the window keeps its place.
function genAheadShow() {
  const el = $('#gen-sum'),
    c = find((S.gen || {}).cmd);
  if (!el || !c || $('#modal').hidden) return;
  const stay = rdHold($('#modal')); // the box grows when the deck is ready: what the player is reading below it stays put
  el.outerHTML = planSumHtml(c, detectStrategy(c));
  const lv = $('#fl-live');
  if (lv) lv.outerHTML = flowLive();
  stay();
}
// ----- Does it match? (owner, 25 Dec): the finished deck against what the window promised -----
// d.goal = goalRead of the deck as built. A build that did not come from the deck shown ahead is read on the background core after.
function goalKeep(nd) {
  if (GENP.read && GENP.nd && cardsSig(GENP.nd) === cardsSig(nd)) return void (nd.goal = JSON.parse(JSON.stringify(GENP.read)));
  if (!wkGet()) return;
  const sig = cardsSig(nd);
  wkSend({kind: 'finish', nd: JSON.parse(JSON.stringify(nd)), go: false, own: [...ownSet(nd)]}).then(f => {
    if (!f || !f.read || cardsSig(nd) !== sig) return; // changed meanwhile: the deck it was read from is gone
    nd.goal = f.read;
    persistSoon();
    if (cur() === nd && !$('#modal:not([hidden])')) render();
  });
}
const GOALC = new Map(); // deck id -> {sig, turn}: the test games, once per card list
// [{ok, text}]: one row for each thing promised, as the deck stands now
function goalRows(d) {
  const G = d.goal,
    tribe = d.tribe || '',
    aims = (d.aims || []).filter(a => !isEdhAim(a) || EDH.tmap[a.slice(4)]), // no theme page, nothing to count from
    out = [],
    names = new Set(d.cards.map(e => (find(e.n) || {})._n)),
    sig = cardsSig(d),
    add = (ok, text) => out.push({ok, text});
  aims.forEach(a => {
    const x = goalCount(d, a),
      was = G.mech.find(y => y.a === a),
      need = x.want >= 5 ? Math.ceil(0.6 * x.want) : was ? Math.floor(0.75 * was.have) : 0;
    add(x.have >= need, aimLabel(a, tribe) + ': ' + (x.have >= need ? '' : 'only ') + x.have + ' card' + (x.have === 1 ? '' : 's') + (x.want >= 5 ? ' (these decks run about ' + x.want + ')' : ''));
  });
  const W = winCheck(d).routes,
    was = G.win.find(r => r.kind === 'combo');
  if (was) add(W.some(r => r.kind === 'combo'), W.some(r => r.kind === 'combo') ? 'A winning combo is in' : 'The combo ' + was.cards.map(sumFront).join(' + ') + ' is no longer complete');
  else if (G.win.length) add(W.length > 0, W.length ? 'It has a clear way to win' : 'No clear way to win left');
  const gone = G.keys.filter(n => !names.has((find(n) || {})._n));
  if (G.keys.length) add(!gone.length, gone.length ? 'Key cards missing: ' + gone.map(sumFront).join(', ') : 'All ' + G.keys.length + ' key cards are in');
  const b = d.contract && d.contract.budget,
    usd = b && b.limit === 'total' ? +b.total : 0,
    now = deckCost(d, ownSet(d)),
    top = usd ? usd * 1.1 : G.price * 1.1 + 5;
  add(now <= top + 0.005, 'Price: ' + usdS(now) + (now <= top + 0.005 ? '' : ', planned ' + usdS(usd || G.price)));
  // the power once its Apex build is ready (the page redraws then); before that it reads on a stand-in
  const e = analyze(d).size >= 90 && DBINFO.complete && apexFor(d) ? evalFor(d) : null,
    pw = e ? powerOf(d, e).pw : null;
  if (pw != null && G.power != null) add(pw >= G.power - 5, 'Power: ' + Math.round(pw) + (pw >= G.power - 5 ? '' : ', planned ' + Math.round(G.power)));
  let t = GOALC.get(d.id);
  if (!t || t.sig !== sig) GOALC.set(d.id, (t = {sig, turn: judgeGames(d, GOAL_GAMES, 1).median}));
  add(t.turn <= G.turn + 1, sumTurn(t.turn) + (t.turn <= G.turn + 1 ? '' : ', planned turn ' + G.turn));
  return out;
}
function goalHtml(d) {
  // the mechanics are counted from this commander's play data: nothing is said until it is in
  if (!d.goal || d.format !== 'commander' || !d.cards.length) return '';
  if ((d.aims || []).some(isEdhAim) && !(EDH.key === d.commander && EDH.state === 'ok')) return '';
  let R;
  try {
    R = goalRows(d);
  } catch (e) {
    console.warn('Does it match? could not be read:', e);
    return '';
  }
  const no = R.filter(r => !r.ok);
  return (
    '<details class="grp goal" id="goal"' + (S.goalOpen ? ' open' : '') + '><summary><span class="lab" style="margin:0">Does it match your plan?</span><span class="chip ' + (no.length ? 'warn">' + no.length + ' of ' + R.length + ' fell short' : 'good">Yes') + '</span>' +
    (no.length ? '<span class="note">' + esc(no[0].text) + '</span>' : '') +
    '</summary><ul>' +
    R.map(r => '<li class="' + (r.ok ? 'ok' : 'no') + '"><i>' + (r.ok ? '✓' : '!') + '</i><span>' + esc(r.text) + '</span></li>').join('') +
    '</ul></details>'
  );
}
document.addEventListener('toggle', ev => ev.target && ev.target.id === 'goal' && (S.goalOpen = ev.target.open), true);
