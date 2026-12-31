// ===== V4 build contract and profile versions (V4 Phase 02, owner 6 Dec 2026) =====
// The build contract is the one record of what the player asked for: strategy, budget, colours, sets, creature types,
// required and excluded cards. In Phase 02 it is only READ from the deck's existing fields (contractOf), so nothing the
// generator, upgrades or Fix menus do changes; later phases move them onto it. A deck may carry `d.contract` (written by the
// Deck Architect, Phase 04): its parts override what the old fields say.
//
// Profile versions: `profile.v` says which migrations a saved profile has had. migrateProfile runs the missing steps in
// order, each one only ADDING fields, so an older app reading a newer profile still finds everything it knows. The game
// side (src/data/deck-builder.js) reads only profile.decks, which no step removes or reshapes.
const PROFILE_V = 2;
const PROFILE_STEPS = [
  // 0 -> 1 (V4 Phase 02): unsaved generated decks kept side by side (`drafts`), outside `decks` so the game side never lists
  // them in player setup. Nothing else changes.
  p => {
    if (!Array.isArray(p.drafts)) p.drafts = [];
  },
  // 1 -> 2 (V4 Phase 04): the player's own Deck Architect presets ({id, name, k: contract settings, at}). Nothing else changes.
  p => {
    if (!Array.isArray(p.presets)) p.presets = [];
  }
];
// Bring a saved profile up to PROFILE_V in place; returns the number of steps run. A profile from a newer app is left as it is.
function migrateProfile(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.decks)) return 0;
  const from = Number.isInteger(p.v) && p.v > 0 ? p.v : 0;
  if (from >= PROFILE_V) {
    if (!Array.isArray(p.drafts)) p.drafts = []; // a newer profile written without drafts: still give the field its shape
    if (!Array.isArray(p.presets)) p.presets = [];
    return 0;
  }
  for (let i = from; i < PROFILE_V; i++) PROFILE_STEPS[i](p);
  p.v = PROFILE_V;
  return PROFILE_V - from;
}
const CONTRACT_V = 1;
// The deck's build contract, read from its fields (and d.contract where set). A pure read: the deck is not changed.
function contractOf(d) {
  if (!d) return null;
  const cap = typeof TIERS !== 'undefined' && TIERS[d.tier] ? TIERS[d.tier].cap : null,
    b = d.budget && typeof d.budget === 'object' ? d.budget : null,
    total = b && +b.total > 0 ? +b.total : null,
    mode = (list, must) => (!(list || []).length ? 'any' : must ? 'only' : 'prefer');
  const k = {
    v: CONTRACT_V,
    format: d.format || 'commander',
    commander: d.commander || '',
    partner: d.partner || '',
    strategy: {
      aims: (d.aims || []).slice(),
      chosen: !!d.aimLocked, // the player picked them; otherwise the app did (EDHREC themes or detected mechanics)
      themeFirst: !!d.themeFirst,
      tribe: d.tribe || ''
    },
    budget: {
      level: d.tier || 'budget',
      perCard: cap != null && isFinite(cap) ? cap : null,
      total,
      unlimited: total == null && !(cap != null && isFinite(cap)),
      strict: false, // Phase 04 adds strict budgets; until then a total is a target (fitBudget says when it is missed)
      commanderOwned: !!(b && b.cmdOwned)
    },
    colors: (d.colors || []).slice(),
    sets: {codes: (d.sets || []).slice(), mode: mode(d.sets, d.setsMust)},
    creatureTypes: {types: (d.types || []).slice(), mode: mode(d.types, d.typesMust)},
    keywords: {keys: (d.keys || []).slice(), mode: mode(d.keys, d.keysMust)},
    required: (d.cards || []).filter(e => e && e.l).map(e => e.n),
    excluded: (d.dismissed || []).slice(),
    player: d.player || ''
  };
  archFrom(k, d);
  const o = d.contract && typeof d.contract === 'object' ? d.contract : null;
  if (o && o.v === 2) k.v = 2;
  if (o)
    for (const key of Object.keys(o)) {
      if (key === 'v') continue;
      const x = o[key];
      k[key] = x && typeof x === 'object' && !Array.isArray(x) && k[key] && typeof k[key] === 'object' && !Array.isArray(k[key]) ? Object.assign({}, k[key], x) : x;
    }
  return k;
}

// ---------- V4 Phase 04: Deck Architect contract fields (owner approved the design, 6 Dec 2026) ----------
// The Architect writes these parts into d.contract; for a deck without them they are read from the old fields so every
// existing deck reads (and builds) exactly as before. Level scale for restrictions and priorities alike:
// 0 no preference, 1 flexible, 2 preferred, 3 strongly preferred, 4 required (a restriction) / maximum (a priority).
// Level 4 on sets, universes and collection is a hard rule; 1-3 are weights. Priorities at 2 are today's weights.
const ARCH_LEVELS = ['No preference', 'Flexible', 'Preferred', 'Strongly preferred', 'Required'];
const ARCH_TYPES = ['creature', 'planeswalker', 'artifact', 'enchantment', 'instant', 'sorcery', 'battle', 'land', 'basic'];
const ARCH_PRIOS = [
  'quality',
  'cmdSynergy',
  'deckSynergy',
  'manaEfficiency',
  'manaBase',
  'consistency',
  'speed',
  'cardAdvantage',
  'interaction',
  'protection',
  'recovery',
  'competitive'
];
// Universes by set (owner decision 8: our own universe data). Character, treatment and flavor-name matches come from
// deck/data/universes.json once Phase 08 writes it; until then a universe is its sets only.
const ARCH_UNIVERSES = {
  marvel: {label: 'Marvel', sets: ['msh', 'msc', 'spm', 'spe']},
  tmnt: {label: 'Teenage Mutant Ninja Turtles', sets: ['tmt', 'tmc']},
  lotr: {label: 'The Lord of the Rings', sets: ['ltr', 'ltc']},
  ff: {label: 'Final Fantasy', sets: ['fin', 'fic', 'fca']},
  who: {label: 'Doctor Who', sets: ['who']},
  fallout: {label: 'Fallout', sets: ['pip']},
  wh40k: {label: 'Warhammer 40,000', sets: ['40k']},
  ac: {label: "Assassin's Creed", sets: ['acr']},
  tf: {label: 'Transformers', sets: ['bot']}
};
const ARCH_PRESETS = {
  balanced: {label: 'Balanced'},
  budget: {label: 'Budget optimized', budget: {limit: 'total', total: 100, adherence: 'strict', measure: 'outOfPocket'}, priorities: {quality: 3, manaEfficiency: 3}},
  commander: {label: 'Commander focused', priorities: {cmdSynergy: 4, deckSynergy: 3}},
  thematic: {label: 'Thematic', theme: 3, priorities: {cmdSynergy: 3}},
  collection: {label: 'Collection focused', collection: {level: 4}},
  combo: {label: 'Combo focused', combos: {mode: 'wanted', level: 4}, priorities: {consistency: 4, competitive: 3}, build: 'apex'},
  competitive: {label: 'Competitive', priorities: {quality: 4, speed: 3, interaction: 3, competitive: 4}, bracket: 4, build: 'apex'},
  apex: {label: 'Apex', maximize: true, build: 'apex'}
};
const archLevel = v => (Number.isInteger(+v) && +v >= 0 && +v <= 4 ? +v : 2);
// The Architect parts read from a deck's old fields (no d.contract): what today's build already does.
function archFrom(k, d) {
  const b = k.budget;
  b.limit = b.total != null ? 'total' : 'unlimited';
  b.measure = 'outOfPocket'; // deckCost: owned cards, basics and an owned commander are free (today's rule)
  b.adherence = b.strict ? 'strict' : 'flexible';
  b.tolerance = null; // old decks: a total is a target fitBudget tries to meet, with no stated tolerance
  k.collection = {level: 0}; // the old "cards I own" switch is not stored on decks
  k.emphasis = null; // null: today's focus colours (k.colors) decide
  k.sources = (d.sets || []).length ? [{types: ARCH_TYPES.filter(t => t !== 'basic'), sets: d.sets.slice(), universes: [], by: 'set', level: d.setsMust ? 4 : 2}] : [];
  k.combos = {mode: 'allowed', level: 0};
  k.bracket = null; // the bracket is read from the deck as built
  k.priorities = {};
  ARCH_PRIOS.forEach(p => (k.priorities[p] = 2));
  k.printing = 'keep';
  k.clash = 'ask';
  k.preset = '';
  k.maximize = false;
  return k;
}
// A fresh Architect contract: the defaults the screen opens with, then a preset on top (the player's changes go on top of that).
function archNew(presetId) {
  const k = archFrom({budget: {strict: false, total: null}}, {});
  k.v = 2;
  k.budget.tolerance = 0.1;
  k.collection.level = 2; // owned cards first, then the rest: the old switch on by default when there is a library
  const P = ARCH_PRESETS[presetId] || ARCH_PRESETS.balanced;
  if (P.budget) Object.assign(k.budget, P.budget);
  if (P.collection) Object.assign(k.collection, P.collection);
  if (P.combos) Object.assign(k.combos, P.combos);
  if (P.priorities) Object.assign(k.priorities, P.priorities);
  if (P.bracket) k.bracket = P.bracket;
  if (P.theme) k.sources = [{types: ARCH_TYPES.filter(t => t !== 'basic'), sets: [], universes: ['@commander'], by: 'set', level: P.theme}];
  if (P.maximize) archMaximize(k);
  // Combos Wanted by default at bracket 3 and up (owner, 13 Dec: "Wanted by default at bracket 3+"): a new build takes a complete
  // winning combo when one fits its budget and rules. auto marks the default: a bracket of 1-2 turns it back to Allowed by itself
  // (archComboAuto), a player's own choice is never changed.
  if (!P.combos) k.combos = {mode: 'wanted', level: 3, auto: true};
  archComboAuto(k);
  k.preset = ARCH_PRESETS[presetId] ? presetId : 'balanced';
  return k;
}
function archComboAuto(k) {
  if (!k || !k.combos || !k.combos.auto) return k;
  k.combos.mode = k.bracket && k.bracket <= 2 ? 'allowed' : 'wanted';
  k.combos.level = k.combos.mode === 'wanted' ? 3 : 0;
  return k;
}
// Maximize All (owner decision 5): every priority to 4 and Apex's deeper search; hard rules, budget, combos, collection and
// theme rows stay exactly as set.
function archMaximize(k) {
  ARCH_PRIOS.forEach(p => (k.priorities[p] = 4));
  k.maximize = true;
  return k;
}
// The card types a card counts as, for source rules (front face, as mustOk reads types today; owner decision 2).
function archTypesOf(c) {
  const t = frontType(c);
  if (/\bBasic\b/.test(t) && /\bLand\b/.test(t)) return ['basic'];
  return ARCH_TYPES.filter(x => x !== 'basic' && new RegExp('\\b' + x + '\\b', 'i').test(t));
}
// Universe data (Phase 08, data/universes.json via loadUniverses): when it has loaded, a universe rule is met by the card
// itself (where it was first printed, sub-universes included: Spider-Man counts as Marvel), and '@commander' is the
// commander's default theme (owner, 6 Dec: the narrowest universe with sets of its own, Spider-Man for Peter Parker).
// Until it loads, the set lists below stand in (a printing in any of the universe's sets counts).
const ARCH_UNI_DATA = {lotr: 'middle-earth', ff: 'final-fantasy', who: 'doctor-who', wh40k: 'warhammer-40k', ac: 'assassins-creed', tf: 'transformers'};
const archUx = () => (typeof UNI_IX !== 'undefined' && UNI_IX) || null;
const archUniId = u => ARCH_UNI_DATA[u] || u;
// Universes to pick from: the data's (those with cards), else the built-in list. [{id, label}]
function archUniList() {
  const ix = archUx();
  if (!ix) return Object.keys(ARCH_UNIVERSES).map(id => ({id, label: ARCH_UNIVERSES[id].label}));
  const n = new Map();
  ix.byCard.forEach(us => us.forEach(u => n.set(u, (n.get(u) || 0) + 1)));
  return Object.keys(ix.names)
    .filter(id => n.get(id))
    .map(id => ({id, label: ix.names[id] + (ix.parent(id) ? ' (' + ix.names[ix.parent(id)] + ')' : '')}))
    .sort((a, b) => a.label.localeCompare(b.label));
}
function archUniLabel(u) {
  const ix = archUx(), id = archUniId(u);
  return (ix && ix.names[id]) || (ARCH_UNIVERSES[u] || {label: u}).label;
}
// The data universe ids a row asks for (null until the data has loaded).
function archRowUnis(row, k) {
  const ix = archUx();
  if (!ix || !(row.universes || []).length) return null;
  const out = new Set();
  row.universes.forEach(u => {
    if (u === '@commander') {
      const c = find(k.commander), t = c && c.oid ? themeDefault(ix, c.oid) : null;
      if (t) t.universes.forEach(x => out.add(x));
    } else out.add(archUniId(u));
  });
  return out;
}
// The sets a source row's universes stand for ('@commander': the commander's own universe family). With universe data
// loaded, only the row's own set codes (universes are then matched by card, archRowOk).
function archUniverseSets(row, k) {
  const out = new Set(row.sets || []);
  if (archUx()) return out;
  (row.universes || []).forEach(u => {
    if (u === '@commander') {
      const g = typeof universeOf === 'function' ? universeOf(find(k.commander)) : null;
      if (g) g.forEach(x => out.add(x));
    } else if (ARCH_UNIVERSES[u]) ARCH_UNIVERSES[u].sets.forEach(x => out.add(x));
  });
  return out;
}
// Does a card meet one source row? A printing in any of its sets counts, as inSets does; a universe by the card itself.
function archRowOk(c, row, k) {
  const S = archUniverseSets(row, k), U = archRowUnis(row, k);
  if (!S.size && !U) return true;
  for (const code of S) if (c.sc === code || (typeof SETCARDS !== 'undefined' && SETCARDS.has(code) && SETCARDS.get(code).has(c._n))) return true;
  if (U && c.oid) {
    const mine = archUx().byCard.get(c.oid);
    if (mine) for (const u of U) if (mine.has(u)) return true;
  }
  return false;
}
// Hard source rows a card falls under, and whether it passes all of them (owner decision 2: every type it has).
function archHardOk(c, k) {
  const ty = archTypesOf(c);
  if (ty[0] === 'basic') return true; // a basic land rule only picks printings (Phase 08), never which cards
  for (const row of k.sources || [])
    if (row.level === 4 && row.types.some(t => ty.includes(t)) && !archRowOk(c, row, k)) return false;
  return true;
}
// The cards a contract can draw from: legal, in the commander's colours, not excluded, not basics or the commanders.
// Cached by commander, partner, format, exclusions and card count, so the live counts (ideas/archcount) cost one pass.
const ARCH_POOL = {key: '', list: []};
function archPool(k) {
  const cmd = find(k.commander),
    par = k.partner ? find(k.partner) : null;
  if (!cmd) return [];
  const fmt = k.format || 'commander',
    key = [cmd._n, par ? par._n : '', fmt, (k.excluded || []).join('|'), LIB.length].join('#');
  if (ARCH_POOL.key === key) return ARCH_POOL.list;
  const ident = 'WUBRG'.split('').filter(x => cmd.ci.includes(x) || (par && par.ci.includes(x))),
    exc = new Set((k.excluded || []).map(norm));
  ARCH_POOL.list = LIB.filter(c => !isBasic(c.n) && legalIn(c, fmt) && c.ci.every(x => ident.includes(x)) && !exc.has(c._n) && c._n !== cmd._n && (!par || c._n !== par._n));
  ARCH_POOL.key = key;
  return ARCH_POOL.list;
}
// How many cards in the commander's colours meet one source row (sets / universes by card type), and how many a deck
// usually wants of them when the row is Required (ideas/archcount, owner approved 6 Dec 22:33: a live count per rule).
// {fit, need, all, crOnly, noun}: all = the row covers every card type; need 0 = no usual minimum for those types.
function archRowFit(k, row) {
  const all = row.types.length >= ARCH_TYPES.length - 1,
    crOnly = !all && row.types.includes('creature'),
    fit = archPool(k).filter(c => {
      const ty = archTypesOf(c);
      return row.types.some(t => ty.includes(t)) && archRowOk(c, row, k);
    }).length;
  return {fit, need: all ? ARCH_MIN.all : crOnly ? ARCH_MIN.creature : 0, all, crOnly, noun: all ? 'cards' : crOnly ? 'creatures' : 'cards of those types'};
}
// The player's owned cards that fit this commander (owned: {name: count}).
function archOwnedFit(k, owned) {
  const own = owned || {};
  return archPool(k).filter(c => own[c.n] > 0 || own[c._n] > 0).length;
}
// Conflicts in a contract, found before building (owner, V4 s11: explain, and let the player choose the way out).
// opts.owned: the player's library ({name: count}). Returns {conflicts: [{id, text, choices: [{id, label}]}]}.
const ARCH_MIN = {creature: 15, all: 60, owned: 62};
function contractCheck(k, opts) {
  const o = opts || {},
    out = [],
    add = (id, text, choices) => out.push({id, text, choices: choices.map(([cid, label]) => ({id: cid, label}))});
  if (!k) return {conflicts: out};
  const cmd = find(k.commander),
    par = k.partner ? find(k.partner) : null,
    ident = cmd ? 'WUBRG'.split('').filter(x => cmd.ci.includes(x) || (par && par.ci.includes(x))) : [],
    inId = c => c.ci.every(x => ident.includes(x)),
    exc = new Set((k.excluded || []).map(norm));
  // required cards against the other hard rules
  (k.required || []).forEach(n => {
    const c = find(n);
    if (!c) return;
    if (exc.has(c._n)) add('req-exc:' + c.n, c.n + ' is both required and excluded.', [['drop-req', 'Stop requiring it'], ['drop-exc', 'Stop excluding it']]);
    else if (cmd && !inId(c)) add('req-id:' + c.n, c.n + ' is outside ' + cmd.n.split(',')[0] + '’s colors, so no legal deck can include it.', [['drop-req', 'Stop requiring it']]);
    else if (!archHardOk(c, k)) add('req-src:' + c.n, c.n + ' breaks one of your required set or universe rules.', [['drop-req', 'Stop requiring it'], ['relax', 'Lower that rule to Strongly preferred']]);
    else if (k.budget.adherence === 'strict' && k.budget.limit === 'total' && !(o.owned && o.owned[c.n]) && (c.p || 0) > k.budget.total)
      add('req-cost:' + c.n, c.n + ' alone costs more than your strict budget.', [['drop-req', 'Stop requiring it'], ['budget-up', 'Raise the budget'], ['flex', 'Make the budget flexible']]);
  });
  // hard source rows with too few cards to build from
  (k.sources || []).forEach((row, i) => {
    if (row.level !== 4 || !cmd) return;
    const {fit, need, all, crOnly} = archRowFit(k, row);
    if (fit < need)
      add(
        'src:' + i,
        'Only ' + fit + ' ' + (all ? 'cards' : crOnly ? 'creatures' : 'cards of those types') + ' in your colors pass this required rule; a deck usually wants ' + need + ' or more.',
        [['fewer', 'Build with fewer and fill with other card types'], ['relax', 'Lower the rule to Strongly preferred'], ['edit', 'Change the rule']]
      );
  });
  // strict budget the commander alone breaks
  // (owner, 6 Dec 22:34: "minimum deck cost should be realistic. If a player can't afford the deck guide them to one they can
  // or offer them the choice to generate the cheapest possible deck according to the gameplan")
  if (cmd && k.budget.limit === 'total' && +k.budget.total > 0 && !k.budget.commanderOwned) {
    const cc = (cmd.p || 0) + ((par && par.p) || 0),
      tol = k.budget.adherence === 'strict' ? 0 : k.budget.tolerance == null ? 0.1 : +k.budget.tolerance,
      cap = k.budget.total * (1 + tol);
    if (cc > cap)
      add(
        'budget-cmd:' + cmd.n,
        'Your commander alone costs $' + cc.toFixed(2) + ', more than your ' + (tol ? '' : 'strict ') + '$' + k.budget.total + ' budget. A deck for it costs at least about $' + archMinCost(k).toFixed(0) + '.',
        [['cheapest', 'Build the cheapest deck that follows the plan'], ['cmd-cheaper', 'Show cheaper commanders with a similar plan'], ['budget-up', 'Raise the budget to $' + archMinUp(k)], ['cmd-own', 'I own my commander']]
      );
  }
  // owned only with too small a library
  if (k.collection && k.collection.level === 4 && cmd) {
    const have = archOwnedFit(k, o.owned);
    if (have < ARCH_MIN.owned)
      add('owned', 'You have ' + have + ' free cards that fit this commander (cards in your other decks don’t count); an owned-only deck needs about ' + ARCH_MIN.owned + ' plus basic lands.', [['basics', 'Fill the gap with basic lands'], ['allow', 'Allow the unowned cards it suggests'], ['short', 'Keep the deck short as a draft']]);
  }
  if (k.combos && k.combos.mode === 'wanted' && k.bracket && k.bracket <= 2)
    add('combo-bracket', 'Bracket ' + k.bracket + ' decks don’t play infinite combos, but combos are set to Wanted.', [['bracket-up', 'Raise the bracket to 3'], ['combos-allowed', 'Set combos to Allowed']]);
  return {conflicts: out};
}

// ---------- V4 Phase 04 chunk 2: the hard rules while building ----------
// mustOk (library.js) asks archOk of every card for a deck whose contract the Architect wrote (d.contract.v 2), so every
// pool (generation, fill, mana base, budget swaps, strength finish, upgrades, Fix) keeps the hard rules: required set and
// universe rows, owned only, excluded cards, combos Off. Decks without such a contract never reach it: nothing changes.
// ARCH_OWN: the player's owned cards (normalised names), set by whoever runs the build (genDeckG here, the page from the
// library). Owned only with no library known admits no card but basics: a missing library fails loudly, never silently.
let ARCH_OWN = null;
function archOk(c, d) {
  const k = d.contract;
  if (!c || isBasic(c.n)) return true;
  if ((k.excluded || []).length && k.excluded.some(n => norm(n) === c._n)) return false;
  if ((k.sources || []).some(r => r.level === 4) && !archHardOk(c, {sources: k.sources, commander: k.commander || d.commander})) return false;
  if (k.collection && k.collection.level === 4) {
    const own = ARCH_OWN || (typeof ownSet === 'function' ? ownSet() : null); // the page reads the library itself
    if (!(own && own.has(c._n))) return false;
  }
  if (k.combos && k.combos.mode === 'off' && archCompletes(c, d)) return false;
  if (k.bracket && typeof gbOk === 'function' && !gbOk(c, d)) return false; // V4 Phase 05: the bracket is a hard rule
  return true;
}
// Would this card complete an infinite or winning combo (Commander Spellbook, COMBOS) with what the deck already holds?
function archCompletes(c, d) {
  const L = typeof COMBOS !== 'undefined' && COMBOS.by ? COMBOS.by.get(c._k) : null;
  if (!L || !L.length) return false;
  const have = new Set((d.cards || []).map(e => keyOf(e.n)).concat([d.commander, d.partner].filter(Boolean).map(keyOf)));
  return L.some(x => x.keys.every(q => q === c._k || have.has(q)));
}
// The push a card gets from the theme rows it passes (one row's worth, the strongest: no card wins on theme alone). Level 2 is
// today's "Preferred set" bonus (FILT_W). A required row (4) also pushes a little, like Flexible, so the type it governs keeps
// its share of the deck instead of giving way to cards the rule does not touch. Measured on Peter Parker (Apex, Marvel
// creatures required; 6 Dec): no push 1 creature, 0.5 29, 1 41, 1.5 49; no rule at all 13; today's whole-deck Only rule 34.
// Owner's pick, 6 Dec 20:42: the light push (0.5).
const ARCH_ROWW = [0, 0.5, 1, 1.5, 0.5];
function archBonus(c, d) {
  const k = d.contract;
  if (!k || k.v !== 2 || !(k.sources || []).length || isBasic(c.n)) return 0;
  const ty = archTypesOf(c),
    kk = {sources: k.sources, commander: k.commander || d.commander};
  let w = 0;
  for (const row of k.sources)
    if (row.level > 0 && ARCH_ROWW[row.level] > w && row.types.some(t => ty.includes(t)) && (archUniverseSets(row, kk).size || archRowUnis(row, kk)) && archRowOk(c, row, kk)) w = ARCH_ROWW[row.level];
  return w * FILT_W;
}
// What of the contract the memoised card score depends on (upgrades.js baseScore key).
const ARCH_SIG = new WeakMap();
function archSig(d) {
  const k = d.contract;
  if (!k || k.v !== 2) return '';
  let s = ARCH_SIG.get(k);
  if (s === undefined) ARCH_SIG.set(k, (s = JSON.stringify([k.sources || [], k.commander || ''])));
  return s + (archUx() ? '#u' : '');
}
// After a build: cards that break a hard rule (put in by a path that skips mustOk, such as the player's seeds or the plan's
// picks) and pieces of complete combos when combos are Off go, and the deck is refilled. Required cards stay. Returns
// {cut: [names], short: cards still missing to reach the deck size}.
function archEnforce(d) {
  const k = d.contract,
    out = {cut: [], short: 0};
  if (!k || k.v !== 2) return out;
  const req = new Set((k.required || []).map(norm)),
    keep = e => req.has(norm(e.n)) || e.l;
  for (let round = 0; round < 6; round++) {
    let cut = 0;
    d.cards.slice().forEach(e => {
      const c = find(e.n);
      if (!c || keep(e) || isBasic(c.n)) return;
      const tmp = {contract: Object.assign({}, k, {combos: {mode: 'allowed'}}), commander: d.commander, partner: d.partner, cards: d.cards};
      if (!archOk(c, tmp)) {
        cutCard(d, e.n, e.q || 1);
        out.cut.push(e.n);
        cut++;
      }
    });
    if (k.combos && k.combos.mode === 'off' && typeof combosOf === 'function') {
      combosOf(d, []).full.forEach(x => {
        // the cheapest piece to lose: not the commander, not required or locked; the lowest base value
        const ctx = ctxOf(d),
          all = x.names.map(n => d.cards.find(e => keyOf(e.n) === keyOf(n))).filter(e => e && !keep(e)),
          safe = all.filter(e => !CORE.has(norm(e.n)) && !tags(find(e.n)).roles.has('ramp')),
          pieces = safe.length ? safe : all; // owner 6 Dec: critical staples and core ramp go last
        if (!pieces.length) return;
        pieces.sort((a, b) => baseScore(find(a.n), d, ctx).s - baseScore(find(b.n), d, ctx).s);
        cutCard(d, pieces[0].n, pieces[0].q || 1);
        out.cut.push(pieces[0].n);
        d.dismissed = (d.dismissed || []).concat(pieces[0].n); // not offered again for this deck
        cut++;
      });
    }
    if (!cut) break;
    fillDeck(d);
  }
  const size = d.format === 'commander' ? 99 - (d.partner ? 1 : 0) : 60,
    have = () => d.cards.reduce((s, e) => s + (e.q || 1), 0);
  // owned only, short of cards: basic lands fill the gap when the player chose that (owner approved design: they choose)
  if (k.collection && k.collection.short === 'basics' && have() < size) {
    const id = ctxOf(d).ident,
      B = id.length ? id.map(x => BASIC_OF[x]) : ['Wastes'];
    for (let i = 0; have() < size; i++) addCard(d, B[i % B.length], 1);
    out.basics = true;
  }
  out.short = Math.max(0, size - have());
  return out;
}
// One line for the player about what the contract did to the finished build.
function archNote(d) {
  const A = d.archLast || {},
    B = A.budget,
    t = [];
  if (A.cut && A.cut.length) t.push(A.cut.length + ' card' + (A.cut.length > 1 ? 's' : '') + ' broke a hard rule and ' + (A.cut.length > 1 ? 'were' : 'was') + ' replaced.');
  if (A.short) t.push(A.short + ' slot' + (A.short > 1 ? 's' : '') + ' could not be filled within your rules; the deck is short and stays a draft until you fill ' + (A.short > 1 ? 'them' : 'it') + '.');
  else if (A.basics) t.push('Basic lands filled the gap your cards left.');
  if (B)
    t.push(
      B.over > 0
        ? 'Over budget: the cheapest deck found that follows the plan costs $' + B.cost.toFixed(2) + ', $' + B.over.toFixed(2) + ' over your ' + (B.strict ? 'strict ' : '') + '$' + B.total + ' budget.'
        : 'It costs $' + B.cost.toFixed(2) + (B.measure === 'value' ? ' in deck value' : ' out of pocket') + ' of your $' + B.total + ' budget.'
    );
  return t.length ? ' ' + t.join(' ') : '';
}

// ---------- Required type rules keep the deck's usual count of that type (owner, 6 Dec 21:30) ----------
// A required rule on some card types (every creature from Spider-Man sets) changes which cards of that type, not how many: the
// deck is built once without such rules to learn its usual count per governed type, then, after the real build, the weakest
// cards outside those types give way to the strongest cards of the type that pass the rule, until the usual count is back or
// no such card is left. Critical staples, ramp, lands, required and locked cards are never cut.
function archGoverned(k) {
  const T = new Set();
  (k && k.sources ? k.sources : []).forEach(r => r.level === 4 && r.types.length < ARCH_TYPES.length - 1 && r.types.forEach(t => t !== 'basic' && T.add(t)));
  return [...T];
}
function archTypeCounts(d, types) {
  const o = {};
  types.forEach(t => (o[t] = 0));
  d.cards.forEach(e => {
    const c = find(e.n);
    if (c) archTypesOf(c).forEach(t => t in o && (o[t] += e.q || 1));
  });
  return o;
}
function archTypeFloor(d, want) {
  const k = d.contract,
    types = Object.keys(want || {}),
    out = {want, swaps: 0};
  if (!types.length) return null;
  const ctx = ctxOf(d),
    vm = new Map(),
    val = c => {
      if (!vm.has(c._k)) vm.set(c._k, baseScore(c, d, ctx).s);
      return vm.get(c._k);
    },
    req = new Set((k.required || []).map(norm)),
    dis = new Set((d.dismissed || []).map(norm));
  for (const t of types) {
    let have = archTypeCounts(d, [t])[t];
    if (have >= want[t]) continue;
    const used = new Set(d.cards.map(e => norm(e.n)).concat([norm(d.commander), norm(d.partner || '')])),
      adds = LIB.filter(
        c => !isBasic(c.n) && !used.has(c._n) && !dis.has(c._n) && legalIn(c, d.format) && c.ci.every(x => ctx.ident.includes(x)) && archTypesOf(c).includes(t) && mustOk(c, d)
      ).sort((a, b) => val(b) - val(a));
    const cuts = d.cards
      .map(e => ({e, c: find(e.n)}))
      .filter(({e, c}) => c && !e.l && !req.has(c._n) && !isBasic(c.n) && !tags(c).land && !CORE.has(c._n) && !tags(c).roles.has('ramp') && !types.some(x => archTypesOf(c).includes(x)))
      .sort((a, b) => val(a.c) - val(b.c));
    while (have < want[t] && adds.length && cuts.length) {
      const x = cuts.shift(),
        y = adds.shift();
      cutCard(d, x.e.n, 1);
      addCard(d, y.n, 1);
      have++;
      out.swaps++;
    }
  }
  out.got = archTypeCounts(d, types);
  return out;
}

// ---------- Realistic budgets (owner, 6 Dec 22:34) ----------
// A rough floor for a deck that still follows its plan: the commander plus what the cheapest builds spend on the other 99
// cards. ARCH_FLOOR is measured (tools/tests/suite/v4/budget.js BUD-01, 6 Dec: the cheapest strict builds of five commanders
// spend $4-7 on the other cards); the exact figure comes from the build itself (archBudget), shown after it.
const ARCH_FLOOR = 5;
function archMinCost(k) {
  const c = find(k.commander),
    p = k.partner ? find(k.partner) : null,
    cc = k.budget && k.budget.commanderOwned ? 0 : ((c && c.p) || 0) + ((p && p.p) || 0);
  return cc + ARCH_FLOOR;
}
// The budget to suggest when raising it: the floor, rounded up to the slider's steps.
function archMinUp(k) {
  const v = archMinCost(k),
    st = v < 100 ? 5 : v < 500 ? 25 : 100;
  return Math.ceil(v / st) * st;
}
// Cheaper commanders with a similar plan (the guide): same colours (or all but one), at most a quarter of the budget, sharing a strategy the
// app detects for both (any, when the commander has none), most played first. [{n, p, shared: [theme keys]}]
function archCheaper(k, n) {
  const cmd = find(k.commander);
  if (!cmd) return [];
  const total = +(k.budget && k.budget.total) || 0,
    maxP = Math.max(1, total * 0.25),
    th = new Set(detectStrategy(cmd).themes || []),
    nC = cmd.ci.length,
    out = [];
  for (const c of LIB) {
    // the same colours, or all but one of them (a four-colour commander has few cheap peers)
    if (c._n === cmd._n || !canLead(c) || (c.p || 0) > maxP || !c.ci.every(x => cmd.ci.includes(x)) || c.ci.length < Math.max(1, nC - 1)) continue;
    let shared = [];
    if (th.size) {
      shared = (detectStrategy(c).themes || []).filter(t => th.has(t));
      if (!shared.length) continue;
    }
    out.push({n: c.n, p: c.p || 0, r: c.r || 1e9, shared, same: c.ci.length === nC});
  }
  return out.sort((a, b) => b.same - a.same || b.shared.length - a.shared.length || a.r - b.r).slice(0, n || 5);
}
// ---------- V4 Phase 04 chunk 3: the budget at every price level ----------
// A contract with a total: the deck is fitted to it (fitBudget: the card whose cheaper stand-in loses the least strength per
// dollar saved goes first), then money left under the total is spent (archSpend: the upgrade with the most strength per dollar
// first). Out of pocket (default) counts what the player still has to buy: owned cards, basics and an owned commander are
// free. Deck value counts every card, owned or not, the commander included. Strict never ends over the total: if it can't be
// met the result says by how much (the page asks; never silently over). Flexible may end up to its tolerance over.
function archBudget(d, own) {
  const b = d.contract && d.contract.budget;
  if (!b || b.limit !== 'total' || !(+b.total > 0)) return null;
  const value = b.measure === 'value',
    ownU = value ? new Set() : own || new Set(),
    total = +b.total,
    tol = b.adherence === 'strict' ? 0 : b.tolerance == null ? 0.1 : +b.tolerance,
    cap = Math.round(total * (1 + tol) * 100) / 100;
  d.budget = Object.assign({}, d.budget, {total, cmdOwned: value ? false : !!b.commanderOwned});
  // a commander that alone costs more than the total: get as close as the deck can (its own price), and say by how much it is over
  const cmdCost = deckCost({cards: [], commander: d.commander, partner: d.partner, budget: d.budget}, ownU);
  let cost = fitBudget(d, cmdCost >= total ? cmdCost + 0.01 : total, ownU, 400);
  if (cost < total) cost = archSpend(d, total, ownU);
  d.budget.cmdOwned = !!b.commanderOwned;
  d.budget.cost = cost;
  return {cost, total, cap, over: Math.max(0, Math.round((cost - cap) * 100) / 100), strict: b.adherence === 'strict', measure: value ? 'value' : 'outOfPocket'};
}
// Spend what is left under the total: one card at a time gives way to a stronger card that does the same job, the upgrade
// with the most strength gained per extra dollar first, never past the total or the price level's per-card cap. Required,
// locked and owned-only rules hold (the pool is mustOk's). Returns the new cost.
function archSpend(d, total, own) {
  const ctx = ctxOf(d),
    vm = new Map(),
    val = x => {
      if (!vm.has(x._k)) vm.set(x._k, baseScore(x, d, ctx).s);
      return vm.get(x._k);
    },
    cost = x => (own.has(x._n) ? 0 : x.p || 0),
    tier = TIERS[d.tier] ? d.tier : 'apex',
    req = new Set(((d.contract && d.contract.required) || []).concat(d.stratKeep || []).map(norm)), // + a picked strategy's share (strats.js stratFloor)
    used = new Set(d.cards.map(e => norm(e.n)).concat([norm(d.commander), norm(d.partner || '')])),
    dis = new Set((d.dismissed || []).map(norm)),
    pool = LIB.filter(
      x => !isBasic(x.n) && x.p != null && legalIn(x, d.format) && x.ci.every(k => ctx.ident.includes(k)) && mustOk(x, d) && !dis.has(x._n) && underCap(x.p, tier)
    ),
    held = new Set(),
    ups = new Map(),
    upsOf = c => {
      if (!ups.has(c._k)) {
        const same = sameJobAs(c, d, ctx),
          vc = val(c);
        ups.set(c._k, pool.filter(y => y._n !== c._n && val(y) > vc && same(y)));
      }
      return ups.get(c._k);
    };
  let left = total - deckCost(d, own),
    guard = 80;
  while (left > 0.5 && guard-- > 0) {
    let best = null;
    for (const e of d.cards) {
      const x = find(e.n);
      if (!x || e.l || isBasic(e.n) || req.has(x._n) || tags(x).land || CORE.has(x._n) || tags(x).roles.has('ramp')) continue; // owner 6 Dec: never lose Sol Ring and core ramp
      const px = cost(x),
        vx = val(x);
      for (const y of upsOf(x)) {
        if (used.has(y._n)) continue;
        const extra = cost(y) - px;
        if (extra > left) continue;
        const g = (val(y) - vx) / Math.max(0.5, extra);
        if ((!best || g > best.g) && !held.has(x._k + '>' + y._k)) best = {e, x, y, g};
      }
    }
    if (!best) break;
    if (!healthHolds(d, best.e.n, best.y.n)) {
      held.add(best.x._k + '>' + best.y._k); // stronger, but the deck would miss a job, a way to win or its curve (UP.hFill)
      guard++;
      continue;
    }
    cutCard(d, best.e.n, 1);
    addCard(d, best.y.n, 1);
    used.add(best.y._n);
    left = total - deckCost(d, own);
  }
  return deckCost(d, own);
}

// ---------- Build another like this: a saved deck's recipe (owner, 6 Dec 22:31) ----------
// "the player should be taken to the recipe already loaded in the deck generator and let the player choose whatever they want
// to remove or change. If the deck is modified or assembled by hand it should give them the settings that would best produce
// the closest deck." Three cases:
//   exact:    built by the Deck Architect and unchanged: its own contract.
//   edited:   built by the Architect, then changed: its contract, with the cards added by hand required and the cards taken
//             out by hand left out (so the new build comes closest to the deck as it is now).
//   inferred: built by hand, imported, or built before the Architect: settings read from the cards (archInfer).
// d.recipe = {cards: [names]} is stored when the Architect builds the deck (ui/upgrades.js startPlan0).
const archCardNames = d => (d.cards || []).filter(e => e && !isBasic(e.n)).map(e => e.n);
function archRecipe(d, opts) {
  const o = opts || {};
  if (!d || !d.commander) return null;
  const has = d.contract && d.contract.v === 2,
    notes = [];
  let k, kind;
  if (has) {
    k = JSON.parse(JSON.stringify(contractOf(d)));
    const was = new Set(((d.recipe && d.recipe.cards) || []).map(norm)),
      now = archCardNames(d),
      nowS = new Set(now.map(norm));
    const added = d.recipe ? now.filter(n => !was.has(norm(n))) : [],
      gone = d.recipe ? d.recipe.cards.filter(n => !isBasic(n) && !nowS.has(norm(n))) : [];
    kind = d.recipe && (added.length || gone.length) ? 'edited' : 'exact';
    if (added.length) {
      k.required = [...new Set((k.required || []).concat(added))];
      notes.push(added.length + ' card' + (added.length > 1 ? 's' : '') + ' you added by hand ' + (added.length > 1 ? 'are' : 'is') + ' required.');
    }
    if (gone.length) {
      k.excluded = [...new Set((k.excluded || []).concat(gone))];
      notes.push(gone.length + ' card' + (gone.length > 1 ? 's' : '') + ' you took out ' + (gone.length > 1 ? 'are' : 'is') + ' left out.');
    }
  } else {
    k = archInfer(d, o);
    kind = 'inferred';
    notes.push(...(k.why || []));
    delete k.why;
  }
  delete k.ack;
  k.v = 2;
  k.preset = '';
  return {k, kind, notes, from: d.name || d.commander};
}
// Settings that would best rebuild a deck that has none: read from its cards. own: Set of owned card names (lower case).
const ARCH_INFER = {universe: [[1, 4], [0.8, 3], [0.5, 2]], minCards: 8, owned: [[1, 4], [0.8, 3]]};
function archInfer(d, opts) {
  const o = opts || {},
    k = archNew('balanced'),
    why = [];
  const old = contractOf(Object.assign({}, d, {contract: null}));
  k.commander = d.commander;
  k.partner = d.partner || '';
  k.format = d.format || 'commander';
  k.strategy = {id: (d.aims || [])[0] || '', aims: (d.aims || []).slice(), chosen: !!(d.aims || []).length, secondary: (d.aims || []).slice(1)};
  if ((d.aims || []).length) why.push('Strategy from the deck: ' + d.aims.length + ' aim' + (d.aims.length > 1 ? 's' : '') + '.');
  const cards = archCardNames(d)
      .map(find)
      .filter(Boolean),
    spells = cards.filter(c => !tags(c).land);
  // price level: the lowest whose per-card cap holds every card; budget: what the whole deck is worth, rounded up
  const top = cards.reduce((m, c) => Math.max(m, c.p || 0), 0);
  k.budget.level = top <= TIERS.budget.cap ? 'budget' : top <= TIERS.mid.cap ? 'mid' : 'apex';
  const val = deckCost(Object.assign({}, d, {budget: {cmdOwned: false}}), new Set()),
    st = val < 100 ? 5 : val < 500 ? 25 : 100;
  if (val > 0) {
    Object.assign(k.budget, {limit: 'total', total: Math.ceil(val / st) * st, measure: 'value', adherence: 'flexible', tolerance: 0.1, unlimited: false});
    why.push('Budget: the deck is worth $' + val.toFixed(2) + ', so $' + k.budget.total + ' (whole deck, 10% leeway).');
  }
  // set rules the deck was given, then universes most of its cards come from (creatures on their own, then every spell)
  k.sources = old.sources.slice();
  const uniOf = c => {
    const ix = archUx();
    if (ix) return [...(ix.byCard.get(c.oid) || [])];
    return Object.keys(ARCH_UNIVERSES).filter(u => ARCH_UNIVERSES[u].sets.includes(c.sc));
  };
  const best = list => {
    const n = new Map();
    list.forEach(c => uniOf(c).forEach(u => n.set(u, (n.get(u) || 0) + 1)));
    let top = null;
    // the narrowest universe that keeps the share (Spider-Man before Marvel when both hold every card)
    n.forEach((v, u) => {
      if (!top || v > top.v || (v === top.v && archUx() && archUx().parent(u) === top.u)) top = {u, v};
    });
    return top && list.length ? {u: top.u, share: top.v / list.length} : null;
  };
  const lvl = sh => (ARCH_INFER.universe.find(([m]) => sh >= m - 1e-9) || [0, 0])[1];
  const all = best(spells),
    cre = best(spells.filter(c => archTypesOf(c).includes('creature')));
  const nCre = spells.filter(c => archTypesOf(c).includes('creature')).length;
  if (all && spells.length >= ARCH_INFER.minCards && lvl(all.share)) {
    k.sources.push({types: ARCH_TYPES.filter(t => t !== 'basic' && t !== 'land'), sets: [], universes: [all.u], by: 'set', level: lvl(all.share)});
    why.push(Math.round(all.share * 100) + '% of the spells are from ' + archUniLabel(all.u) + '.');
  }
  if (cre && nCre >= ARCH_INFER.minCards && lvl(cre.share) > (all && all.u === cre.u ? lvl(all.share) : 0)) {
    k.sources.push({types: ['creature'], sets: [], universes: [cre.u], by: 'set', level: lvl(cre.share)});
    why.push(Math.round(cre.share * 100) + '% of the creatures are from ' + archUniLabel(cre.u) + '.');
  }
  // the collection: how much of the deck is owned
  if (o.own && o.own.size && cards.length) {
    const sh = cards.filter(c => o.own.has(c._n)).length / cards.length,
      l = (ARCH_INFER.owned.find(([m]) => sh >= m - 1e-9) || [0, 2])[1];
    k.collection.level = l;
    why.push(Math.round(sh * 100) + '% of the cards are ones you own.');
  } else k.collection.level = 0;
  // combos: wanted when the deck already holds one
  const cb = typeof combosOf === 'function' ? combosOf(d).full.length : 0;
  if (cb) {
    k.combos = {mode: 'wanted', level: 3};
    why.push('It has ' + cb + ' complete combo' + (cb > 1 ? 's' : '') + ', so combos are wanted.');
  }
  k.required = old.required.slice();
  k.excluded = old.excluded.slice();
  if (k.required.length) why.push(k.required.length + ' locked card' + (k.required.length > 1 ? 's are' : ' is') + ' required.');
  k.why = why;
  return k;
}
// How close two decks are: shared nonbasic cards out of the original's. {shared, of, pct}
function archCloseness(a, b) {
  const A = archCardNames(a),
    B = new Set(archCardNames(b).map(norm)),
    shared = A.filter(n => B.has(norm(n))).length;
  return {shared, of: A.length, pct: A.length ? Math.round((100 * shared) / A.length) : 100};
}
// ---------- V4 Buy List: the cart (owner, 6 Dec: "Export Confirmed Purchases" for TCGplayer Mass Entry) ----------
// Only cards the player confirmed (each deck's `want` list, which the player fills; the upgrade options per slot are the
// separate Compare Options list and never reach the cart). Across the decks kept built at the same time, copies needed are
// added up and the owned copies subtracted once. Cards marked bought are left out. TCGplayer Mass Entry reads one card per
// line, "1 Lightning Bolt [SLD] 84": set code plus collector number pins the printing. A chosen printing the export cannot
// pin for certain is kept as far as known and flagged for the player to pick by hand, never swapped for another version.
const CART_RISKY_SET = /^(?:p[a-z0-9]{3}|plst|plist|sld[a-z0-9]+|mb[0-9]|ulst|wc[0-9]{2}|ced|cei|30a)$/;
function cartOf(decks, owned, opts) {
  const o = opts || {},
    have = new Map(),
    need = new Map();
  Object.keys(owned || {}).forEach(n => {
    const k = keyOf(n);
    have.set(k, (have.get(k) || 0) + (+owned[n] || 0));
  });
  const bought = new Set();
  (decks || []).forEach(d => (d.bought || []).forEach(n => bought.add(keyOf(n))));
  (o.other || []).concat(...(decks || []).map(d => d.want || [])).forEach(x => {
    if (x && x.n && !isBasic(x.n) && !bought.has(keyOf(x.n))) need.has(keyOf(x.n)) || need.set(keyOf(x.n), {n: (find(x.n) || {n: x.n}).n, q: 0, pr: []});
  });
  // copies needed: per deck, the larger of the copies it runs and the copies the player asked for; cards for no deck add theirs
  (decks || []).forEach(d => {
    const per = new Map();
    (d.cards || []).forEach(e => {
      const k = keyOf(e.n);
      if (need.has(k)) per.set(k, Math.max(per.get(k) || 0, 0) + (e.q || 1));
    });
    (d.want || []).forEach(x => {
      const k = keyOf(x.n);
      if (need.has(k)) per.set(k, Math.max(per.get(k) || 0, x.q || 1));
    });
    per.forEach((q, k) => (need.get(k).q += q));
    (d.want || []).concat((d.cards || []).filter(e => e.psc)).forEach(x => need.has(keyOf(x.n)) && need.get(keyOf(x.n)).pr.push(x));
  });
  (o.other || []).forEach(x => {
    const k = keyOf(x.n);
    if (need.has(k)) {
      need.get(k).q += x.q || 1;
      need.get(k).pr.push(x);
    }
  });
  const lines = [];
  need.forEach((v, k) => {
    const q = v.q - (have.get(k) || 0);
    if (q <= 0) return;
    // the printing: a chosen one on a buy-list entry first, then one recorded on a deck entry
    const P = v.pr.filter(x => x.psc || x.pid || x.ps),
      sel = P.find(x => x.pid || x.ps) || P[0],
      L = {n: v.n, q, set: '', cn: '', flag: ''};
    if (sel) {
      L.set = String(sel.psc || '').toUpperCase();
      L.cn = String(sel.pcn || '');
      const codes = new Set(P.filter(x => x.psc).map(x => x.psc.toLowerCase() + ' ' + (x.pcn || '')));
      if (!L.set) L.flag = 'printing chosen (' + (sel.ps || 'a printing') + ') but its set code is not known';
      else if (!L.cn) L.flag = 'set known, card number not known';
      else if (CART_RISKY_SET.test(L.set.toLowerCase()) || !/^[0-9]+[a-z]?$/i.test(L.cn)) L.flag = 'promo or special set: check the version on TCGplayer';
      else if (codes.size > 1) L.flag = 'your decks chose different printings';
      if (sel.f && sel.f !== 'nonfoil') L.flag = (L.flag ? L.flag + '; ' : '') + sel.f + ': Mass Entry cannot ask for a finish';
    }
    lines.push(L);
  });
  lines.sort((a, b) => a.n.localeCompare(b.n));
  const text = lines.map(L => L.q + ' ' + L.n + (L.set ? ' [' + L.set + ']' + (L.cn ? ' ' + L.cn : '') : '')).join('\n');
  return {lines, text, flagged: lines.filter(L => L.flag)};
}
