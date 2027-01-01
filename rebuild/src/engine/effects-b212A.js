// Phase 14 batch 102 (agent A): more library searches. As in batches 92 and 101, a search is read only when its WHOLE wording
// is understood; otherwise null (the card stays by hand). This file imports nothing from the game (effects-b211A.js loads it):
// game functions come in through `H`.
import { CREATURE_TYPES } from '../data/creature-types.js';

const COUNTS = { a: 1, an: 1, 'up to one': 1, 'up to two': 2, 'up to three': 3, 'any number of': 99 };
const ZONES = {
  'library': null,
  'library and/or graveyard': ['library', 'graveyard'], 'library and graveyard': ['library', 'graveyard'], 'graveyard and/or library': ['library', 'graveyard'],
  'graveyard, hand, and/or library': ['library', 'graveyard', 'hand'], 'graveyard, hand, and library': ['library', 'graveyard', 'hand'],
  'library, hand, and/or graveyard': ['library', 'graveyard', 'hand'], 'library, hand, and graveyard': ['library', 'graveyard', 'hand']
};
const BASIC_LAND_TYPES = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];

// ---------- the end of the sentence: what happens to the found card ----------
const IT = '(?:it|that card|them|those cards)';
const TAILS = [
  { re: new RegExp(`^(.+?), (?:reveal ${IT},? (?:and |then )?)?(?:and )?put ${IT} into your hand(, then shuffle(?: your library)?)?$`), to: 'hand' },
  { re: new RegExp(`^(.+?)(?:,| and) (?:and )?(?:then )?put ${IT} into your hand(, then shuffle(?: your library)?)?$`), to: 'hand' },
  { re: new RegExp(`^(.+?)(?:,| and) (?:and )?put ${IT} onto the battlefield( tapped)?(, then shuffle(?: your library)?)?$`), to: 'battlefield' },
  { re: new RegExp(`^(.+?), put ${IT} into your graveyard(, then shuffle(?: your library)?)?$`), to: 'graveyard' },
  { re: /^(.+?), exile them(, then shuffle(?: your library)?)?$/, to: 'exile' }
];

// ---------- the card words ----------
const plainName = n => !/ card named | and\/or |"|\./.test(n);
/** The words between "search your library for a" and the place: → a list of alternatives, each a plain rule, or null. */
function subject(s) {
  let m;
  if ((m = s.match(/^card named ([A-Z][^."]*?)$/))) {
    const name = m[1];
    if (!plainName(name)) return null;
    if (/ or /.test(name)) {
      const two = name.split(' or ');
      return two.length === 2 && two.every(n => /^[A-Z]/.test(n) && !n.includes(',')) ? two.map(n => ({ named: n })) : null;
    }
    return [{ named: name }];
  }
  if ((m = s.match(/^basic land card or a card named ([A-Z][^."]*?)$/)) && plainName(m[1]) && !/ or /.test(m[1])) return [{ all: ['basic', 'land'] }, { named: m[1] }];
  if ((m = s.match(/^creature card with power or toughness (\d+) or greater$/))) return [{ all: ['creature'], ptMin: Number(m[1]) }];
  if (s === 'creature card with deathtouch, hexproof, reach, or trample') return [{ all: ['creature'], kw: ['deathtouch', 'hexproof', 'reach', 'trample'] }];
  if (s === 'creature card with no abilities') return [{ all: ['creature'], noAbilities: true }];
  if (s === 'card with flashback or disturb') return [{ kw: ['flashback', 'disturb'] }];
  if (s === 'creature card with eternalize or embalm') return [{ all: ['creature'], kw: ['eternalize', 'embalm'] }];
  if (s === 'Aura card with enchant creature') return [{ all: ['Aura'], enchantCreature: true }];
  if (s === 'cards that have mana value 9') return [{ mv: 9 }];
  if ((m = s.match(/^(Rune|Plan) card$/))) return [{ all: [m[1]] }];
  if (s === 'Dragon permanent card') return [{ all: ['Dragon', 'permanent'] }];
  if (s === 'land cards') return [{ all: ['land'] }];
  if (s === 'artifact cards') return [{ all: ['artifact'] }];
  if (s === 'nonland cards') return [{ not: ['land'] }];
  if (s === 'basic land cards') return [{ all: ['basic', 'land'] }];
  if (s === 'basic land card') return [{ all: ['basic', 'land'] }];
  if (s === 'card') return [{}];
  return null;
}
/** Values known only as the search happens. */
function dynamicSubject(s) {
  if (s === 'basic land card that doesn\'t share a land type with a land you control') return { alts: [{ all: ['basic', 'land'] }], dyn: { kind: 'newLandType' } };
  if (s === 'nonland card with mana value X') return { alts: [{ not: ['land'] }], dyn: { kind: 'mvX' } };
  if (/^creature card with mana value equal to the number of harmony counters on [^.,]+$/.test(s)) return { alts: [{ all: ['creature'] }], dyn: { kind: 'mvCounters', counter: 'harmony' } };
  if (s === 'card with the same name as that creature') return { alts: [{}], dyn: { kind: 'name', from: 'diedCreature' } };
  if (s === 'card with the same name as another creature you control') return { alts: [{}], dyn: { kind: 'name', from: 'otherCreatures' } };
  if (s === 'card with the same name as that spell') return { alts: [{}], dyn: { kind: 'name', from: 'spell' } };
  if (/^(?:cards?|permanent card) with the same name as target (?:nontoken )?creature$/.test(s)) return { alts: [/^permanent/.test(s) ? { all: ['permanent'] } : {}], dyn: { kind: 'name', from: 'target' } };
  if (s === 'instant or sorcery card with the same name as a card in your graveyard') return { alts: [{ all: ['instant'] }, { all: ['sorcery'] }], dyn: { kind: 'name', from: 'graveyard' } };
  return null;
}

// ---------- the whole sentence ----------
const HEAD = /^(you may |You may )?[Ss]earch your (library(?:,? (?:hand, )?(?:and\/or|and) (?:hand, )?graveyard)?|graveyard,? (?:hand, )?(?:and\/or|and) library) for (up to (?:one|two|three)|any number of|an|a)(?= ) (.+?)\.?$/;
/** `text` is already cleaned by library-search.js. Returns a spec or null. */
export function specB212A(text, { clause = false } = {}) {
  const whole = String(text || '');
  if (whole === 'Exile the top thirteen cards of your library, then search your library for a card. Put that card into your hand, then shuffle.')
    return clause ? make(whole, { alts: [{}], destination: 'hand', label: 'card', count: 1, shuffle: true, excludeTop: 13 }) : null;
  const h = whole.match(HEAD);
  if (!h) return null;
  const zoneWords = h[2];
  if (!(zoneWords in ZONES)) return null;
  const zones = ZONES[zoneWords], countWord = h[3].toLowerCase(), count = COUNTS[countWord];
  let body = h[4], shuffled = false, destination = null, entersTapped = false, words = null, reveal = false;
  let m;
  // Two shapes of their own: the card goes on top.
  if (countWord !== 'any number of' && (m = body.match(/^(.+?) and reveal it\. Shuffle and put that card on top$/)) && count === 1) { words = m[1]; destination = 'library'; shuffled = true; }
  else if (countWord === 'any number of' && (m = body.match(/^(basic land cards), reveal those cards, then shuffle and put them on top$/))) { words = m[1]; destination = 'library'; shuffled = true; }
  else for (const t of TAILS) {
    const x = body.match(t.re);
    if (!x) continue;
    words = x[1]; destination = t.to;
    entersTapped = t.to === 'battlefield' && !!x[2];
    shuffled = !!x[t.to === 'battlefield' ? 3 : 2];
    break;
  }
  if (!words) return null;
  words = words.replace(new RegExp(`, reveal ${IT}$`), () => { reveal = true; return ''; });
  let alts = subject(words), dyn = null;
  if (!alts) { const d = dynamicSubject(words); if (d) { alts = d.alts; dyn = d.dyn; } }
  if (!alts) return null;
  // Zones, dynamic values and exile move through the compiled effects (transactions.js only searches the library).
  if (!clause && (zones || dyn || destination === 'exile' || destination === 'graveyard')) return null;
  // Exile and "on top" are only read for the wordings above that name them.
  if (destination === 'exile' && countWord !== 'any number of') return null;
  if (!clause && !shuffled) return null;
  if (!clause && count > 1) return null;
  return make(whole, { alts, dyn, destination, entersTapped, label: words, count, shuffle: shuffled, zones, optional: !!h[1] || countWord.startsWith('up to ') || count === 99, anyNumber: count === 99, reveal });
}
function make(text, { alts, dyn = null, destination, entersTapped = false, label, count, shuffle, zones = null, optional = false, anyNumber = false, excludeTop = 0 }) {
  return {
    text, destination, entersTapped, filterKey: 'b212A', b212A: alts, label, count, split: false, exact: false,
    optional, shuffle, untapIfLandsAtLeast: 0, ...(anyNumber ? { anyNumber } : {}), ...(zones ? { zones } : {}), ...(dyn ? { dynB212A: dyn } : {}), ...(excludeTop ? { excludeTop } : {})
  };
}

export function fitsB212A(alts) {
  return d => {
    if (!d) return false;
    const t = String(d.typeLine || '').split(' // ')[0];
    const name = String(d.name || '').split(' // ')[0];
    const oracle = String(d.oracleText || '').replace(/\([^()]*\)/g, '');
    const changeling = /\bchangeling\b/i.test(d.oracleText || '');
    const has = w => w === 'permanent' ? !/\b(?:Instant|Sorcery)\b/i.test(t) : new RegExp(`\\b${w}\\b`, 'i').test(t) || (changeling && CREATURE_TYPES.includes(w));
    // A keyword of the card itself: printed on a keyword line (a list with no full stop), not merely mentioned.
    const keyword = k => oracle.split('\n').some(line => !/\./.test(line) && (new RegExp(`^${k}(?:\\b|—)`, 'i').test(line.trim())
      || line.split(/[,;] ?/).some(x => new RegExp(`^${k}(?: from .+)?$`, 'i').test(x.trim()))));
    return alts.some(a => (a.all || []).every(has)
      && !(a.not || []).some(has)
      && (a.named === undefined || name === a.named || String(d.name || '') === a.named)
      && (a.nameIn === undefined || (!!name && a.nameIn.includes(name)))
      && (a.ptMin === undefined || [d.power, d.toughness].some(v => v !== null && v !== undefined && v !== '' && Number(v) >= a.ptMin))
      && (a.mv === undefined || Number(d.manaValue ?? d.cmc ?? 0) === a.mv)
      && (!a.kw || a.kw.some(keyword))
      && (!a.noAbilities || !oracle.trim())
      && (!a.enchantCreature || oracle.split('\n').some(l => l.trim() === 'Enchant creature'))
      && !(a.notLandTypes || []).some(has));
  };
}

// ---------- values known only as the search happens ----------
const everyCard = game => (game.players || []).flatMap(p => [p.deck.battlefield, p.deck.graveyard, p.deck.hand, p.deck.exile, p.deck.remainingLibrary, p.deck.commandZone].flatMap(z => z || []));
const firstName = d => String(d?.name || '').split(' // ')[0];

/** A value that is not known matches nothing (never "any card"). */
export function resolveSpecB212A(spec, game, playerId, bindings = {}) {
  const dyn = spec?.dynB212A;
  if (!dyn) return spec;
  const me = (game.players || []).find(p => p.playerId === playerId);
  const def = c => game.cardDefinitions?.[c?.definitionId];
  const out = { ...spec, dynB212A: null };
  const add = extra => spec.b212A.map(a => ({ ...a, ...extra }));
  if (dyn.kind === 'newLandType') {
    const mine = (me?.deck.battlefield || []).map(c => String(def(c)?.typeLine || '')).filter(t => /\bLand\b/.test(t));
    out.b212A = add({ notLandTypes: BASIC_LAND_TYPES.filter(k => mine.some(t => new RegExp(`\\b${k}\\b`).test(t))) });
  } else if (dyn.kind === 'mvX') {
    out.b212A = add(Number.isFinite(Number(bindings.X)) && bindings.X !== null && bindings.X !== undefined ? { mv: Number(bindings.X) } : { nameIn: [] });
  } else if (dyn.kind === 'mvCounters') {
    const src = (game.players || []).flatMap(p => p.deck.battlefield || []).find(c => c.instanceId === bindings.sourceId);
    const n = src ? Number(src.counters?.[dyn.counter] || 0) : null;
    out.b212A = add(n === null ? { nameIn: [] } : { mv: n });
  } else if (dyn.kind === 'name') {
    let names = [];
    if (dyn.from === 'diedCreature') names = [firstName(game.cardDefinitions?.[bindings.eventDefinitionIdB161B])];
    else if (dyn.from === 'otherCreatures') names = (me?.deck.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && !c.faceDown && /\bCreature\b/.test(def(c)?.typeLine || '')).map(c => firstName(def(c)));
    else if (dyn.from === 'graveyard') names = (me?.deck.graveyard || []).map(c => firstName(def(c)));
    else if (dyn.from === 'spell') {
      const onStack = (game.stack || []).find(s => s.id === bindings.eventStackId);
      const card = everyCard(game).find(c => c.instanceId === bindings.eventCard);
      names = [firstName(game.cardDefinitions?.[onStack?.sourceDefinitionId || onStack?.definitionId || card?.definitionId])];
    } else if (dyn.from === 'target') {
      const c = (game.players || []).flatMap(p => p.deck.battlefield || []).find(x => x.instanceId === [].concat(bindings[dyn.bind] || [])[0]);
      names = c && !c.faceDown ? [firstName(def(c))] : [];
    }
    out.b212A = add({ nameIn: names.filter(Boolean) });
  }
  return out;
}

// ---------- compiled forms ----------
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
/** One search: the requirement (what is picked) and the effect (what happens to it). */
function search(text, reqCount, label, extra = {}) {
  const bind = `search${reqCount}`;
  return { effects: [{ kind: 'library-search', bind, text }], requirements: [{ kind: 'library-search', bind, text, label, ...extra }] };
}
function plain(text, reqCount, extra) {
  const spec = specB212A(text, { clause: true });
  return spec ? search(text, reqCount, spec.label, extra) : null;
}
const join = (...parts) => (parts.every(Boolean) ? { effects: parts.flatMap(p => p.effects), requirements: parts.flatMap(p => p.requirements) } : null);

export function compileB212A(c0, reqCount) {
  const c = String(c0 || '').trim().replace(/\.$/, '');
  let m;
  if (!/search your (?:library|graveyard)/i.test(c)) return null;
  // Genesis Device: the same choices as Scapeshift (effects-b211A.js).
  if (/^Sacrifice any number of lands you control, then search your library for up to that many land cards, put them onto the battlefield tapped(, then shuffle)?$/i.test(c)) {
    const bind = `b211Ascape${reqCount}`;
    return { effects: [{ kind: 'b211A-scape', bind }, { kind: 'shuffle' }], requirements: [{ kind: 'b211A-scape', bind, label: 'Sacrifice any number of lands' }] };
  }
  // Pack Hunt, Mask of the Mimic, Bifurcate: "with the same name as target (nontoken) creature".
  if ((m = c.match(/^search your library for (up to three cards|a card|a permanent card) with the same name as target (nontoken )?creature, (reveal them, put them into your hand|put that card onto the battlefield)(, then shuffle)?$/i))) {
    const target = `target${reqCount}`, scope = `target ${m[2] || ''}creature`.toLowerCase();
    const got = search(c, reqCount + 1, m[1], { b212A: { target } });
    return { effects: [...got.effects, ...(m[4] ? [{ kind: 'shuffle' }] : [])], requirements: [{ kind: 'target', bind: target, scope, label: scope }, ...got.requirements] };
  }
  // Alpine Houndmaster: "a card named A and/or a card named B": one search per card, each may be skipped.
  if ((m = c.match(/^(?:you may )?search your library for a card named ([A-Z][^.,"]*?) and\/or a card named ([A-Z][^.,"]*?), reveal them, put them into your hand(, then shuffle)?$/i))) {
    const one = n => `You may search your library for a card named ${n}, reveal it, put it into your hand`;
    const got = join(plain(one(m[1]), reqCount), plain(one(m[2]), reqCount + 1));
    return got && { effects: [...got.effects, ...(m[3] ? [{ kind: 'shuffle' }] : [])], requirements: got.requirements };
  }
  const got = plain(c.replace(/, then shuffle(?: your library)?$/i, ''), reqCount);
  if (!got) return null;
  if (/, then shuffle(?: your library)?$/i.test(c)) got.effects.push({ kind: 'shuffle' });
  return got;
}

/** Sentences read together. Returns { part, consumed } or null. */
export function compileSeqB212A(clauses, i, { parts = [] }, H) {
  const clean = x => String(x || '').replace(/\([^()]*\)/g, '').trim().replace(/\.$/, '');
  const c0 = clean(clauses[i]), c1 = clean(clauses[i + 1]), c2 = clean(clauses[i + 2]);
  if (!/search your|^Reveal a (?:creature )?card (?:in|from) your hand$|^Exile the top thirteen cards|^Sacrifice any number of lands you control/i.test(c0)) return null;
  const reqCount = parts.flatMap(p => p.requirements || []).length;
  const done = (got, consumed) => (got ? { part: { effects: got.effects, requirements: got.requirements, unsupported: [] }, consumed } : null);
  const shuffle = { effects: [{ kind: 'shuffle' }], requirements: [] };
  let m;
  // Nissa's Triumph: three land cards instead of two Forests while you control a Nissa planeswalker.
  if (/^search your library for up to two basic Forest cards$/i.test(c0) && /^If you control a Nissa planeswalker, instead search your library for up to three land cards$/i.test(c1) && /^Reveal those cards, put them into your hand(?:, then shuffle)?$/i.test(c2)) {
    const cond = H.parseCondition('you control a Nissa planeswalker'), bind = `search${reqCount}`;
    if (!cond) return null;
    const text = 'Search your library for up to two basic Forest cards, put them into your hand';
    return done({ effects: [{ kind: 'library-search', bind, text }, ...(/then shuffle$/i.test(c2) ? [{ kind: 'shuffle' }] : [])], requirements: [{ kind: 'library-search', bind, text, altText: 'Search your library for up to three land cards, put them into your hand', cond, label: 'basic Forest card' }] }, 3);
  }
  // Instrument of the Bards: a Treasure if the found card is legendary.
  if (/^search your library for a creature card with mana value equal to the number of harmony counters on [^.,]+, reveal it, and put it into your hand$/i.test(c0) && /^If that card is legendary, create a Treasure token$/i.test(c1) && /^Then shuffle$/i.test(c2)) {
    const got = plain(c0, reqCount);
    return done(got && { effects: [...got.effects, { kind: 'b212A-legendary-treasure', bind: got.requirements[0].bind }, { kind: 'shuffle' }], requirements: got.requirements }, 3);
  }
  // Demonic Bargain: the search is made among the cards the exile leaves.
  if (/^Exile the top thirteen cards of your library, then search your library for a card$/i.test(c0) && /^Put that card into your hand, then shuffle$/i.test(c1)) {
    const got = search(`${c0}. ${c1}.`, reqCount, 'card');
    return done({ effects: [{ kind: 'b212A-exile-top', amount: 13 }, ...got.effects], requirements: got.requirements }, 2);
  }
  // Wild Research: "… and reveal that card. Put it into your hand, then discard a card at random. Then shuffle."
  if ((m = c0.match(/^search your library for (an? (?:enchantment|instant) card) and reveal that card$/i)) && /^Put it into your hand, then discard a card at random$/i.test(c1) && /^Then shuffle$/i.test(c2)) {
    const text = `Search your library for ${m[1]}, put it into your hand`, bind = `search${reqCount}`;
    return done({ effects: [{ kind: 'library-search', bind, text }, { kind: 'b101-discard-random', amount: 1 }, { kind: 'shuffle' }], requirements: [{ kind: 'library-search', bind, text, label: `${m[1].replace(/^an? /, '')}` }] }, 3);
  }
  // Zirilan of the Claw.
  if (/^search your library for a Dragon permanent card, put that card onto the battlefield, then shuffle$/i.test(c0) && /^That Dragon gains haste until end of turn$/i.test(c1) && /^Exile it at the beginning of the next end step$/i.test(c2)) {
    const got = plain('Search your library for a Dragon permanent card, put that card onto the battlefield', reqCount);
    return done(got && { effects: [...got.effects, { kind: 'shuffle' }, { kind: 'b212A-haste-exile', bind: got.requirements[0].bind }], requirements: got.requirements }, 3);
  }
  // Assembly Hall, Infernal Tutor: the card revealed from hand names the card searched for.
  const reveal = c0.match(/^Reveal a (creature )?card (?:in|from) your hand$/i);
  if (reveal && /^search your library for a card with the same name as that card, reveal it, put it into your hand, then shuffle$/i.test(c1)) {
    const bind = `search${reqCount}`, text = `${c0}. ${c1}.`, need = { kind: 'b212A-reveal', bind, creature: !!reveal[1], label: c0 };
    if (!c2) return done({ effects: [{ kind: 'b212A-revealed', bind }], requirements: [need] }, 2);
    if (/^Hellbent — If you have no cards in hand, instead search your library for a card, put it into your hand, then shuffle$/i.test(c2)) {
      need.hellbent = true; need.text = text;
      return done({ effects: [{ kind: 'b212A-revealed', bind }], requirements: [need] }, 3);
    }
    return null;
  }
  // Nissa's Encouragement, Journey for the Elixir: several named (or basic land) cards from library and graveyard.
  if ((m = c0.match(/^search your library and graveyard for a card named Forest, a card named Brambleweft Behemoth, and a card named (Nissa, Genesis Mage)$/i)) && /^Reveal those cards, put them into your hand, then shuffle$/i.test(c1)) {
    const one = n => `Search your library and graveyard for a card named ${n}, put it into your hand`;
    return done(join(plain(one('Forest'), reqCount), plain(one('Brambleweft Behemoth'), reqCount + 1), plain(one(m[1]), reqCount + 2), shuffle), 2);
  }
  if ((m = c0.match(/^search your library and graveyard for a basic land card and a card named (Jiang Yanggu), reveal them, put them into your hand, then shuffle$/i))) {
    const one = w => `Search your library and graveyard for a ${w}, put it into your hand`;
    return done(join(plain(one('basic land card'), reqCount), plain(one(`card named ${m[1]}`), reqCount + 1), shuffle), 1);
  }
  // Mwonvuli Beast Tracker: "… and reveal it. Shuffle and put that card on top."
  if (/^search your library for .+ and reveal it$/i.test(c0) && /^Shuffle and put that card on top$/i.test(c1)) return done(plain(`${c0}. ${c1}`, reqCount), 2);
  // A few sentences with ", then" in them are read whole before the compiler splits it there (Sun-Blessed Mount, Scouting Trek, Genesis Device).
  if (/, reveal it, then put it into your hand$|, reveal those cards, then shuffle and put them on top$|^Sacrifice any number of lands you control, then search/i.test(c0)) { const got = compileB212A(c0, reqCount); if (got) return done(got, 1); }
  return null;
}

// ---------- asking and doing ----------
export function gatherB212A(game, ctx, req, bindings, ask, key, title, base, util) {
  const { player } = ctx;
  if (req.kind !== 'b212A-reveal') return false;
  const defOf = c => util.defOf(game, c), option = c => util.cardOption(game, c, player, defOf(c)?.typeLine || '');
  const inHand = player.deck.hand || [];
  if (req.hellbent && !inHand.length) {
    const rows = player.deck.remainingLibrary || [];
    bindings[req.bind] = { any: true, found: rows.length ? [].concat(ask(`${key}:search`, () => ({ ...base, cancellable: false, private: true, kind: 'choose-many', title: `${ctx.sourceName} — search your library`, prompt: 'Choose a card.', options: rows.map(option), min: 1, max: 1, searchable: true })) || []) : [] };
    return true;
  }
  const shows = inHand.filter(c => !req.creature || /\bCreature\b/.test(defOf(c)?.typeLine || ''));
  const shown = shows.length ? [].concat(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', title, prompt: `${req.label}.`, options: shows.map(option), min: 1, max: 1 })) || [])[0] : null;
  const name = shown ? firstName(defOf(shows.find(c => c.instanceId === shown))) : '';
  const rows = name ? (player.deck.remainingLibrary || []).filter(c => firstName(defOf(c)) === name) : [];
  bindings[req.bind] = { shown, found: rows.length ? [].concat(ask(`${key}:search`, () => ({ ...base, cancellable: false, private: true, kind: 'choose-many', title: `${ctx.sourceName} — search your library`, prompt: `Choose a card named ${name} (you may choose none).`, options: rows.map(option), min: 0, max: 1, searchable: true })) || []) : [] };
  return true;
}

/** Moves the chosen cards of a b212A search (called from the 'library-search' effect). */
export function applySearchB212A(game, controllerId, spec, ids, notes, H) {
  const me = game.players.find(p => p.playerId === controllerId);
  const zones = spec.zones || ['library'];
  const zoneOf = { library: me.deck.remainingLibrary, graveyard: me.deck.graveyard, hand: me.deck.hand };
  const onTop = [];
  for (const id of ids) {
    const card = zones.flatMap(z => zoneOf[z] || []).find(c => c.instanceId === id);
    if (!card) continue;
    const name = game.cardDefinitions?.[card.definitionId]?.name || 'a card';
    if (spec.destination === 'library') onTop.push(id);
    else if (spec.destination === 'battlefield') H.moveCard(game, id, 'battlefield', { controllerId, tapped: !!spec.entersTapped, onEvent: H.emit });
    else if (!(spec.destination === 'hand' && me.deck.hand.includes(card))) H.moveCard(game, id, spec.destination, { onEvent: H.emit });
    notes.push(`${me.displayName} finds ${name}.`);
  }
  if (spec.shuffle) {
    const lib = me.deck.remainingLibrary;
    const held = onTop.map(id => lib.splice(lib.findIndex(c => c.instanceId === id), 1)[0]);
    H.shuffle(lib);
    lib.unshift(...held);   // "on top": in the order they were chosen
  } else for (const id of onTop) H.moveCard(game, id, 'library', { position: 'top', onEvent: H.emit });
  H.emit({ type: 'library-searched', playerId: controllerId, controllerId });
  return true;
}

export function applyB212A(game, controllerId, effect, bindings, notes, H) {
  const me = game.players.find(p => p.playerId === controllerId);
  if (effect.kind === 'b212A-exile-top') {
    const top = me.deck.remainingLibrary.slice(0, effect.amount);
    for (const c of top) H.moveCard(game, c.instanceId, 'exile', { onEvent: H.emit });
    notes.push(`${me.displayName} exiles the top ${top.length} cards of their library.`);
    return true;
  }
  if (effect.kind === 'b212A-haste-exile') {
    const ids = [].concat(bindings[effect.bind] || []).filter(id => H.locate(game, id)?.zone === 'battlefield');
    for (const id of ids) H.applyEffectsUnsafe(game, controllerId, [{ kind: 'grant-keyword', targetId: id, keyword: 'haste', enabled: true, expires: 'cleanup' }], bindings);
    if (ids.length) H.applyEffectsUnsafe(game, controllerId, [{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: ids.map(id => ({ kind: 'b212A-exile-id', id })), requirements: [] }], bindings);
    return true;
  }
  if (effect.kind === 'b212A-legendary-treasure') {
    const found = [].concat(bindings[effect.bind] || []).map(id => H.locate(game, id)?.card).find(c => c && me.deck.hand.includes(c));
    if (found && /\bLegendary\b/.test(game.cardDefinitions?.[found.definitionId]?.typeLine || ''))
      H.applyEffectsUnsafe(game, controllerId, [{ kind: 'create-token', amount: 1, name: 'Treasure', typeLine: 'Token Artifact — Treasure', oracleText: '{T}, Sacrifice this artifact: Add one mana of any color.' }], bindings);
    return true;
  }
  if (effect.kind === 'b212A-exile-id') {
    if (H.locate(game, effect.id)?.zone === 'battlefield') H.moveCard(game, effect.id, 'exile', { onEvent: H.emit });
    return true;
  }
  if (effect.kind === 'b212A-revealed') {
    const got = bindings[effect.bind] || { found: [] };
    for (const id of got.found || []) if (me.deck.remainingLibrary.some(c => c.instanceId === id)) { H.moveCard(game, id, 'hand', { onEvent: H.emit }); notes.push(`${me.displayName} finds a card.`); }
    H.shuffle(me.deck.remainingLibrary);
    H.emit({ type: 'library-searched', playerId: controllerId, controllerId });
    return true;
  }
  return false;
}
