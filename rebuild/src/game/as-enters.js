// "As this enters, …": asks for the choice and carries it out (engine/entry.js reads the lines and applies what follows from them).
// The permanent is already on the battlefield, its "enters" event is still waiting: every answer comes in first, then the game changes,
// then the event goes out.
import { COLOR_NAMES, defOf, log, opponentsOf, playerById, plural } from './helpers.js';
import { applyEffects, copyableDef, exiledWith, locateCardInGame, moveCard } from '../engine/effects.js';
import { entryLines, entryWords, LAND_TYPES, manaValueOf, nowDef } from '../engine/entry.js';
import { cardHasKeyword, effectivePower, effectiveToughness } from '../engine/combat.js';
import { queueTriggers } from '../engine/triggers.js';
import { refreshManaSource } from '../engine/transactions.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { FACE_DOWN_ID, faceDownDefinition } from '../engine/face-down.js';
import { attach, attachmentGrants } from './attachments.js';

const BASICS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'];
const CARD_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'];
const WALKERS = ['Ajani', 'Aminatou', 'Angrath', 'Arlinn', 'Ashiok', 'Bahamut', 'Basri', 'Bolas', 'Calix', 'Chandra', 'Comet', 'Dack', 'Dakkon', 'Daretti', 'Davriel', 'Dihada', 'Domri', 'Dovin', 'Ellywick', 'Elminster', 'Elspeth', 'Estrid', 'Freyalise', 'Garruk', 'Gideon', 'Grist', 'Guff', 'Huatli', 'Jace', 'Jared', 'Jaya', 'Jeska', 'Kaito', 'Karn', 'Kasmina', 'Kaya', 'Kiora', 'Koth', 'Liliana', 'Lolth', 'Lukka', 'Minsc', 'Mordenkainen', 'Nahiri', 'Narset', 'Niko', 'Nissa', 'Nixilis', 'Oko', 'Quintorius', 'Ral', 'Rowan', 'Saheeli', 'Samut', 'Sarkhan', 'Serra', 'Sivitri', 'Sorin', 'Szat', 'Tamiyo', 'Tasha', 'Teferi', 'Teyo', 'Tezzeret', 'Tibalt', 'Tyvar', 'Ugin', 'Urza', 'Venser', 'Vivien', 'Vraska', 'Vronos', 'Will', 'Windgrace', 'Wrenn', 'Xenagos', 'Yanggu', 'Yanling', 'Zariel'];
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const cap = s => s[0].toUpperCase() + s.slice(1);
const has = (def, word) => new RegExp(`(?<![\\w-])${word}(?![\\w-])`).test(String(def?.typeLine || ''));
const isType = (def, word, sub) => has(def, word) || (!!sub && /\bCreature|Kindred\b/.test(def?.typeLine || '') && /\bChangeling\b/.test(String(def?.oracleText || '')));

/** flow.js: one waiting line. `after(card, player, def)` = ops.js afterCopy (what the text of a copied card does as it enters). */
export function runAsEnters(game, op, ask, after = null) {
  const { cardId, event, line } = op.args;
  const go = () => queueTriggers(game, { ...event, entryDone: [...(event.entryDone || []), line] });
  const player = playerById(game, op.playerId), card = (player?.deck.battlefield || []).find(c => c.instanceId === cardId);
  if (!card) return go();   // it left before anything else could happen
  const def = nowDef(game, card), spec = entryLines(def).find(l => l.line === line);
  if (!spec) return go();
  const out = HANDLERS[spec.key]({ game, player, card, def, m: spec.m, ask: asker(ask, card, player, def), event, after,
    // Permanents put onto the battlefield by the same effect are not there yet as it enters (614.12).
    field: () => game.players.filter(q => !q.eliminated).flatMap(q => (q.deck.battlefield || []).map(c => ({ q, c, d: defOf(game, c) }))).filter(x => x.c !== card && !(event.resolutionId && x.c.enteredWith === event.resolutionId)) });
  if (out === GONE) return;   // it was put into the graveyard instead of onto the battlefield
  refreshManaSource(game, player, card);
  go();
}
const GONE = Symbol('gone');

function asker(ask, card, player, def) {
  const base = extra => ({ playerId: player.playerId, cancellable: false, source: def.name, title: `${def.name} — as it enters`, ...extra });
  const A = (key, build) => ask(`as-enters:${key}`, () => base(build()));
  A.one = (key, prompt, options, extra = {}) => A(key, () => ({ kind: 'choose-one', prompt, options, ...extra }));
  A.many = (key, prompt, options, extra = {}) => [].concat(A(key, () => ({ kind: 'choose-many', prompt, options, min: 0, max: options.length, ...extra })) || []);
  A.type = (key, prompt, list, extra = {}) => A(key, () => ({ kind: 'text', prompt, suggestions: list, mustMatchSuggestion: true, ...extra }));
  return A;
}
const opts = list => list.map(x => ({ id: x, label: x }));
const cardOpts = rows => rows.map(({ q, c, d }) => ({ id: c.instanceId, label: d?.name || 'Card', sub: `${q ? `${q.displayName} — ` : ''}${d?.typeLine || ''}`, instanceId: c.instanceId, definitionId: c.definitionId }));
const inZone = (game, p, zone, ok) => (p.deck[zone] || []).map(c => ({ q: null, c, d: defOf(game, c) })).filter(x => ok(x.d, x.c));
const keep = (card, o) => { card.entry = { ...(card.entry || {}), ...o }; };
const labelOf = o => o.type || o.basic || (o.basics || o.abilities || []).join(', ') || o.landType || o.walker || o.parity || (o.colors || []).map(c => COLOR_NAMES[c]).join(', ') || (o.number !== undefined ? String(o.number) : null);
const words = (card, o) => keep(card, { sub: [...(card.entry?.sub || []), ...entryWords(o)], label: labelOf(o) });
const counters = (card, name, n) => { if (n > 0) { card.counters = card.counters || {}; card.counters[name] = Number(card.counters[name] || 0) + n; } };
const move = (game, id, to, extra = {}) => moveCard(game, id, to, { onEvent: e => queueTriggers(game, e), ...extra });
const note = (x, text) => log(x.game, text, { playerId: x.player.playerId });
/** A creature card's or permanent's printed-in-this-zone size. */
const size = (game, c, d) => [Math.max(0, Number(effectivePower(c, d, game)) || 0), Math.max(0, Number(effectiveToughness(c, d, game)) || 0)];

/** Card names to offer for "choose a card name": what everyone can see, the opponents' cards first (any other name can be typed). */
function seenNames(x, ok = () => true) {
  const all = [...opponentsOf(x.game, x.player.playerId), x.player].flatMap(q => ['commandZone', 'battlefield', 'graveyard'].flatMap(z => q.deck[z] || [])).filter(c => !c.realDefinitionId && !c.token).map(c => defOf(x.game, c)).filter(d => d?.name && !has(d, 'Basic') && ok(d)).map(d => d.name);
  return all.length ? [...new Set(all)] : ['Sol Ring'].filter(() => ok({ typeLine: 'Artifact' })).concat(ok({ typeLine: 'Land' }) ? ['Command Tower'] : []);
}

/** Looking at an opponent's hand: which opponent, then the names in it. */
function lookAt(x, key = 'who') {
  const opps = opponentsOf(x.game, x.player.playerId);
  if (!opps.length) return null;
  const id = opps.length === 1 ? opps[0].playerId : x.ask.one(key, 'Look at which opponent’s hand?', opps.map(q => ({ id: q.playerId, label: q.displayName, sub: plural((q.deck.hand || []).length, 'card'), playerId: q.playerId })));
  const q = playerById(x.game, id) || opps[0], names = [...new Set((q.deck.hand || []).map(c => defOf(x.game, c)?.name).filter(Boolean))];
  return { q, names, says: names.length ? `${q.displayName}’s hand: ${names.join(', ')}.` : `${q.displayName}’s hand is empty.` };
}
/** Sacrifice chosen permanents; returns what each one was. */
function sacrifice(x, ids) {
  const gone = [];
  for (const id of ids) { const h = locateCardInGame(x.game, id); if (h?.zone !== 'battlefield') continue; const d = defOf(x.game, h.card); gone.push({ d, pt: size(x.game, h.card, d) }); move(x.game, id, 'graveyard', { moveReason: 'sacrifice' }); }
  if (gone.length) note(x, `${x.player.displayName} sacrifices ${gone.map(g => g.d?.name).join(', ')}.`);
  return gone;
}
/** Exile cards "with" this permanent, so its other abilities find them. */
function exile(x, ids) {
  const gone = [];
  for (const id of ids) {
    const h = locateCardInGame(x.game, id); if (!h || h.zone !== 'graveyard') continue;
    const d = defOf(x.game, h.card), pt = size(x.game, h.card, d);
    const { card } = move(x.game, id, 'exile');
    card.exiledBy = x.card.instanceId; x.card.linkedExile = [...(x.card.linkedExile || []), card.instanceId];
    gone.push({ d, pt, card });
  }
  if (gone.length) note(x, `${x.player.displayName} exiles ${gone.map(g => g.d?.name).join(', ')} from the graveyard.`);
  return gone;
}
/** Its size from a line such as "… power and toughness are each equal to the life paid as it entered." */
function sized(x, p, t, re) {
  const l = String(x.def.oracleText || '').split('\n').find(s => re.test(s));
  keep(x.card, { pt: [p, t], ...(l ? { cda: l } : {}) });
}
const EQUAL = /power (?:and toughness are each|is) equal to/;
/** "a 3/3 creature with flying, a 2/5 creature with vigilance, or …" / "5/1 or 1/5" */
function shapes(text) {
  return text.split(/, or |, | or (?=an? |\d)/).map(s => { const m = s.trim().match(/^(?:an? )?(\d+)\/(\d+)(?: (Wall)?\s*(?:artifact )?creature)?(?: with ([a-z]+))?(?: in addition to its other types)?$/); return m && { pt: [Number(m[1]), Number(m[2])], ...(m[3] ? { typeAdd: m[3] } : {}), kw: m[4] ? [cap(m[4])] : [] }; }).filter(Boolean);
}
const shapeName = s => `${s.pt[0]}/${s.pt[1]}${s.typeAdd ? ` ${s.typeAdd}` : ''}${s.kw.length ? ` with ${s.kw.join(', ').toLowerCase()}` : ''}`;
const roll = (x, sides) => { const r = 1 + Math.floor(Math.random() * sides); queueTriggers(x.game, { type: 'die-rolled', playerId: x.player.playerId, controllerId: x.player.playerId, result: r, amount: r, sides }); return r; };
function become(x, copyDef, extra = {}) { x.card.copyDef = { ...copyDef, ...extra, definitionId: x.card.definitionId }; }

const HANDLERS = {
  'reveal-land'(x) {
    const kinds = (x.m[1] || x.m[2]).split(' or '), control = x.m[3] || x.m[2], behold = !!x.m[2];
    const fits = d => kinds.some(k => isType(d, k, !BASICS.includes(k)));
    const rows = inZone(x.game, x.player, 'hand', fits), here = control ? x.field().filter(r => r.q === x.player && isType(r.d, control, true)) : [];
    if (here.length) { if (behold) note(x, `${x.player.displayName} beholds ${here[0].d.name}.`); return; }
    const pick = rows.length ? x.ask.one('reveal', `Reveal ${/^[AEIOU]/.test(kinds[0]) ? 'an' : 'a'} ${kinds.join(' or ')} card from your hand, or this land enters tapped.`, cardOpts(rows), { allowNone: true, noneLabel: 'Don’t reveal — it enters tapped' }) : null;
    if (pick) note(x, `${x.player.displayName} reveals ${rows.find(r => r.c.instanceId === pick)?.d.name}: ${x.def.name} enters untapped.`);
    else { x.card.tapped = true; note(x, `${x.def.name} enters tapped.`); }
  },
  'card-type'(x) {
    const seen = x.m[1] ? lookAt(x) : null, not = String(x.m[2] || (x.m[1] ? 'creature' : '')).split(' or ').filter(Boolean).map(cap);
    const list = x.m[3] ? x.m[3].split(/, (?:or )?/).map(cap) : CARD_TYPES.filter(t => !not.includes(t));
    const type = x.ask.one('type', `${seen ? `${seen.says} ` : ''}Choose a card type.`, opts(list), seen ? { private: true } : {});
    words(x.card, { type }); note(x, `${x.def.name}: ${type.toLowerCase()} is chosen.`);
  },
  'basic-type'(x) {
    const type = x.ask.one('basic', 'Choose a basic land type.', opts(BASICS)), life = Number(x.m[2] || 0);
    if (life) {
      const pay = Number(x.player.life) > life && !x.card.tapped ? x.ask.one('life', `Pay ${life} life to have it enter untapped?`, [{ id: 'pay', label: `Pay ${life} life — untapped` }, { id: 'no', label: 'Enter tapped' }]) : 'no';
      if (pay === 'pay') payLife(x, life); else x.card.tapped = true;
    }
    words(x.card, { basic: type });
    if (/This land is the chosen type/.test(x.def.oracleText)) {
      const tax = /Mana abilities of this land cost an additional 1 life to activate/.test(x.def.oracleText);
      keep(x.card, { land: { types: [type], set: !/in addition to its other types/.test(x.def.oracleText), tax } });
    }
    note(x, `${x.def.name}: ${type} is chosen.`);
  },
  'two-basics'(x) {
    const a = x.ask.one('first', 'Choose the basic lands to change.', opts(BASICS)), b = x.ask.one('second', `Basic ${a}${a === 'Plains' ? '' : 's'} become which type?`, opts(BASICS));
    words(x.card, { basics: [a, b] }); note(x, `${x.def.name}: basic lands of type ${a} are ${b}.`);
  },
  'land-type'(x) { const t = x.ask.type('land-type', 'Choose a land type.', LAND_TYPES); words(x.card, { landType: t }); note(x, `${x.def.name}: ${t} is chosen.`); },
  anchor(x) { const t = x.ask.one('anchor', `Choose ${x.m[1]} or ${x.m[2]}.`, opts([x.m[1], x.m[2]])); keep(x.card, { anchor: t, label: t }); note(x, `${x.def.name}: ${t} is chosen.`); },   // b180B
  'creature-list'(x) { const t = x.ask.one('creature', 'Choose a creature type.', opts(x.m[1].split(/, (?:or )?/))); x.card.chosenCreatureType = t; words(x.card, { creature: t }); note(x, `${x.def.name}: ${t} is chosen.`); },
  abilities(x) {
    const list = [x.m[1], x.m[2], x.m[3]], got = x.ask.many('abilities', 'Choose two abilities.', opts(list), { min: 2, max: 2 });
    keep(x.card, { abilities: got }); words(x.card, { abilities: got }); note(x, `${x.def.name}: ${got.join(' and ')}.`);
  },
  direction(x) { const d = x.ask.one('direction', 'Players may attack only the nearest opponent in which direction? Left is the next player in turn order.', [{ id: 'left', label: 'Left (the next player in turn order)' }, { id: 'right', label: 'Right (the player before)' }]); keep(x.card, { direction: d }); note(x, `${x.def.name}: ${d} is chosen.`); },
  walker(x) {
    const mine = [...new Set(['hand', 'battlefield', 'graveyard', 'commandZone'].flatMap(z => x.player.deck[z] || []).map(c => String(defOf(x.game, c)?.typeLine || '').match(/Planeswalker — ([^\s]+)/)?.[1]).filter(Boolean))];
    const t = x.ask.type('walker', 'Choose a planeswalker type.', [...mine, ...WALKERS.filter(w => !mine.includes(w))]); words(x.card, { walker: t }); note(x, `${x.def.name}: ${t} is chosen.`);
  },
  number(x) { const n = Math.max(0, Number(x.ask('number', () => ({ kind: 'number', prompt: 'Choose a number. Noncreature spells with that mana value can’t be cast.', min: 0, max: 20 }))) || 0); words(x.card, { number: n }); note(x, `${x.def.name}: ${n} is chosen.`); },
  'random-number'(x) { const n = Number([x.m[1], x.m[2], x.m[3]][Math.floor(Math.random() * 3)]); words(x.card, { number: n }); note(x, `${x.def.name}: ${n} is chosen at random.`); },
  parity(x) { const p = x.ask.one('parity', 'Choose odd or even. Zero is even.', [{ id: 'odd', label: 'Odd' }, { id: 'even', label: 'Even' }]); words(x.card, { parity: p }); note(x, `${x.def.name}: ${p} is chosen.`); },
  'two-colors'(x) { const c = x.ask.many('colors', 'Choose two colors.', ['W', 'U', 'B', 'R', 'G'].map(k => ({ id: k, label: COLOR_NAMES[k], mana: k })), { min: 2, max: 2 }); words(x.card, { colors: c }); note(x, `${x.def.name}: ${c.map(k => COLOR_NAMES[k].toLowerCase()).join(' and ')} are chosen.`); },
  permanent(x) {
    const rows = x.field().filter(r => !has(r.d, 'Land')), id = rows.length ? x.ask.one('permanent', 'You may choose a nonland permanent. Its activated abilities can’t be activated, and this creature has them.', cardOpts(rows), { allowNone: true, noneLabel: 'Choose none', searchable: true }) : null;
    if (id) { keep(x.card, { permanentId: id }); note(x, `${x.def.name}: ${rows.find(r => r.c.instanceId === id)?.d.name} is chosen.`); }
  },
  'opp-creature-type'(x) {
    const opps = opponentsOf(x.game, x.player.playerId);
    if (!opps.length) return;
    const who = opps.length === 1 ? opps[0].playerId : x.ask.one('who', 'Which opponent chooses the creature type?', opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })));
    const t = x.ask.type('creature', `Choose a creature type. ${x.def.name} can’t take creatures of that type.`, CREATURE_TYPES, { playerId: who });
    x.card.chosenCreatureType = t; note(x, `${x.def.name}: ${playerById(x.game, who)?.displayName} chooses ${t}.`);
  },
  'hand-name'(x) {
    const seen = lookAt(x), n = String(x.ask('name', () => ({ kind: 'text', prompt: `${seen ? `${seen.says} ` : ''}Choose any card name.`, suggestions: seen?.names.length ? seen.names : seenNames(x), private: true })) || '').trim();
    if (n) { keep(x.card, { names: [n] }); words(x.card, { names: [n] }); note(x, `${x.def.name}: “${n}” is chosen.`); }
  },
  'revealed-name'(x) {
    const opps = opponentsOf(x.game, x.player.playerId), rows = opps.flatMap(q => (q.deck.hand || []).map(c => ({ q, c, d: defOf(x.game, c) })).filter(r => !has(r.d, 'Land')));
    const id = rows.length ? x.ask.one('name', 'Each opponent’s hand is revealed. Choose a nonland card: they can’t cast spells with that name.', cardOpts(rows), { searchable: true }) : null;
    for (const q of opps) note(x, `${q.displayName} reveals their hand: ${(q.deck.hand || []).map(c => defOf(x.game, c)?.name).join(', ') || 'no cards'}.`);
    const n = rows.find(r => r.c.instanceId === id)?.d.name;
    if (n) { keep(x.card, { names: [n] }); words(x.card, { names: [n] }); note(x, `${x.def.name}: “${n}” is chosen.`); }
  },
  'card-name'(x) {
    const land = /land$/.test(x.m[1]) && !/nonland/.test(x.m[1]);
    const n = String(x.ask('name', () => ({ kind: 'text', prompt: `Choose a ${x.m[1]} card name.`, suggestions: seenNames(x, d => (land ? has(d, 'Land') : true))})) || '').trim();
    if (n) { keep(x.card, { names: [n] }); words(x.card, { names: [n] }); note(x, `${x.def.name}: “${n}” is chosen.`); }
  },
  'two-names'(x) {
    const opps = opponentsOf(x.game, x.player.playerId), P = 'Choose a card name other than a basic land. Spells with that name can’t be cast and lands with that name can’t be played.';
    const a = x.ask('name', () => ({ kind: 'text', prompt: P, suggestions: seenNames(x) }));
    const who = !opps.length ? null : opps.length === 1 ? opps[0].playerId : x.ask.one('who', 'Which opponent chooses the other name?', opps.map(q => ({ id: q.playerId, label: q.displayName, playerId: q.playerId })));
    const b = who ? x.ask('name2', () => ({ kind: 'text', prompt: P, playerId: who, suggestions: seenNames(x) })) : '';
    const names = [a, b].map(s => String(s || '').trim()).filter(s => s && !/^(?:Snow-Covered )?(?:Plains|Island|Swamp|Mountain|Forest|Wastes)$/i.test(s));
    if (names.length) { keep(x.card, { names }); words(x.card, { names }); note(x, `${x.def.name}: ${names.map(n => `“${n}”`).join(' and ')}.`); }
  },
  'war-peace'(x) {
    const at = x.game.players.findIndex(p => p.playerId === x.player.playerId), order = [...x.game.players.slice(at), ...x.game.players.slice(0, at)].filter(p => !p.eliminated), sides = {};
    for (const p of order) sides[p.playerId] = x.ask.one(`side:${p.playerId}`, 'Choose war (your creatures get +3/+0) or peace (your creatures get +0/+3).', [{ id: 'war', label: 'War: +3/+0' }, { id: 'peace', label: 'Peace: +0/+3' }], { playerId: p.playerId });
    keep(x.card, { sides }); note(x, order.map(p => `${p.displayName} chooses ${sides[p.playerId]}`).join(', ') + '.');
  },
  'attach-equipment'(x) {
    const rows = x.field().filter(r => r.q === x.player && has(r.d, 'Creature') && !/protection from (?:artifacts|colorless|everything)/i.test(String(r.d.oracleText || '')));
    const id = rows.length ? x.ask.one('host', 'Choose a creature you control: it enters attached to that creature.', cardOpts(rows)) : null;
    if (id) { attach(x.game, x.card.instanceId, id); note(x, `${x.def.name} enters attached to ${rows.find(r => r.c.instanceId === id)?.d.name}.`); }
  },
  'copy-target'(x) {
    const rows = x.field().filter(r => has(r.d, 'Creature')), id = rows.length ? x.ask.one('creature', 'Choose a creature: the enchanted creature becomes a copy of it.', cardOpts(rows), { searchable: true }) : null, hit = rows.find(r => r.c.instanceId === id);
    if (hit) { keep(x.card, { copy: copyableDef(x.game, hit.c) }); note(x, `${x.def.name}: ${hit.d.name} is chosen.`); }
  },
  'counters-any'(x) {
    const total = c => Object.values(c.counters || {}).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
    const rows = x.field().filter(r => /\b(?:Artifact|Creature|Enchantment)\b/.test(r.d?.typeLine || '') && total(r.c) > 0);
    const ids = rows.length ? x.ask.many('counters', 'Remove all counters from any number of these. It enters with twice that many +1/+1 counters.', rows.map(({ q, c, d }) => ({ id: c.instanceId, label: d.name, sub: `${q.displayName} — ${plural(total(c), 'counter')}`, instanceId: c.instanceId, definitionId: c.definitionId }))) : [];
    counters(x.card, '+1/+1', 2 * takeCounters(x, rows.filter(r => ids.includes(r.c.instanceId))));
  },
  'counters-all'(x) { counters(x.card, '+1/+1', takeCounters(x, x.field())); },
  mimeoplasm(x) {
    const rows = x.game.players.filter(q => !q.eliminated).flatMap(q => (q.deck.graveyard || []).map(c => ({ q, c, d: defOf(x.game, c) }))).filter(r => has(r.d, 'Creature'));
    if (rows.length < 2) return;
    const a = x.ask.one('copy', 'Exile two creature cards from graveyards? First, the card it becomes a copy of.', cardOpts(rows), { allowNone: true, noneLabel: 'Don’t exile any', searchable: true });
    if (!a) return;
    const b = x.ask.one('power', 'Now the other card: its power is the number of additional +1/+1 counters.', cardOpts(rows.filter(r => r.c.instanceId !== a)), { searchable: true });
    const A = rows.find(r => r.c.instanceId === a), B = rows.find(r => r.c.instanceId === b), copy = copyableDef(x.game, A.c), n = size(x.game, B.c, B.d)[0];
    const extra = x.after ? x.after.ask(copy) : null;
    exile(x, [a, b]); become(x, copy); x.after?.apply(x.card, copy, extra); counters(x.card, '+1/+1', n);
    note(x, `${x.def.name} enters as a copy of ${A.d.name} with ${plural(n, 'additional +1/+1 counter')}.`);
  },
  'discard-keywords'(x) {
    const kws = ['flying', ...x.m[1].split(/, (?:and )?/)], rows = inZone(x.game, x.player, 'hand', d => has(d, 'Creature'));
    const ids = rows.length ? x.ask.many('discard', 'Discard any number of creature cards. It gets a counter for each of flying, first strike, double strike and the other abilities they have.', rows.map(({ c, d }) => ({ id: c.instanceId, label: d.name, sub: kws.filter(k => cardHasKeyword(c, d, k)).join(', ') || 'None of those abilities', instanceId: c.instanceId, definitionId: c.definitionId }))) : [];
    const got = kws.filter(k => rows.some(r => ids.includes(r.c.instanceId) && cardHasKeyword(r.c, r.d, k)));
    for (const id of ids) discard(x, id);
    for (const k of got) counters(x.card, k, 1);
    if (ids.length) note(x, `${x.def.name} enters with ${got.length ? `these counters: ${got.join(', ')}` : 'no counters'}.`);
  },
  'mill-kicked'(x) {
    const n = x.m[1] ? (NUM[x.m[1]] || Number(x.m[1]) || 0) * (x.card.kicked ? Number(x.card.kickCount || 1) : 0) : x.card.kicked ? NUM[x.m[2]] || Number(x.m[2]) || 0 : 0;
    if (n) { for (const t of applyEffects(x.game, x.player.playerId, [{ kind: 'mill', scope: 'you', amount: n }], { sourceId: x.card.instanceId, onEvent: e => queueTriggers(x.game, e) }) || []) note(x, t); }
  },
  process(x) {
    const rows = opponentsOf(x.game, x.player.playerId).concat(x.player).flatMap(q => (q.deck.exile || []).filter(c => (c.ownerId || q.playerId) !== x.player.playerId).map(c => ({ q: playerById(x.game, c.ownerId) || q, c, d: c.hiddenExile || c.foretold ? { name: 'A face-down card', typeLine: '' } : defOf(x.game, c) })));
    if (rows.length < 2) return;
    const ids = x.ask.many('process', 'Put two cards your opponents own from exile into their graveyards for four +1/+1 counters? Choose two, or none.', cardOpts(rows), { max: 2, exactlyOrNone: 2 });
    if (ids.length !== 2) return;
    for (const id of ids) move(x.game, id, 'graveyard');
    counters(x.card, '+1/+1', 4); note(x, `${x.def.name} enters with four +1/+1 counters.`);
  },
  'sacrifice-lands'(x) { sacrifice(x, x.field().filter(r => r.q === x.player && has(r.d, 'Land')).map(r => r.c.instanceId)); },
  'return-one'(x) {
    const rows = x.field().filter(r => r.q === x.player && !has(r.d, 'Land')), id = rows.length ? x.ask.one('return', 'You may return a nonland permanent you control to its owner’s hand for a +1/+1 counter.', cardOpts(rows), { allowNone: true, noneLabel: 'Don’t return one' }) : null, hit = rows.find(r => r.c.instanceId === id);
    if (hit) { move(x.game, id, 'hand'); counters(x.card, '+1/+1', 1); note(x, `${hit.d.name} returns to its owner's hand: ${x.def.name} enters with a +1/+1 counter.`); }
  },
  'exile-spell'(x) {
    const rows = inZone(x.game, x.player, 'graveyard', d => has(d, 'Instant') || has(d, 'Sorcery')), id = rows.length ? x.ask.one('exile', 'Exile an instant or sorcery card from your graveyard. This creature’s power and toughness are its mana value.', cardOpts(rows), { searchable: true }) : null;
    const [got] = id ? exile(x, [id]) : [], n = got ? manaValueOf(got.d) : 0;
    sized(x, n, n, EQUAL);
  },
  'pay-life'(x) {
    let max = Math.max(0, Number(x.player.life || 0));
    if (x.m[1]) max = Math.min(max, opponentsOf(x.game, x.player.playerId).reduce((n, q) => n + [...(q.deck.battlefield || []).filter(c => !c.token), ...(q.deck.graveyard || [])].filter(c => (defOf(x.game, c)?.colors || []).includes('W')).length, 0));
    const n = max ? Math.min(max, Math.max(0, Number(x.ask('life', () => ({ kind: 'number', prompt: `Pay any amount of life (you have ${x.player.life}). Its power and toughness are the life paid.`, min: 0, max }))) || 0)) : 0;
    payLife(x, n); sized(x, n, n, EQUAL);
  },
  'exile-creatures'(x) {
    const rows = inZone(x.game, x.player, 'graveyard', d => has(d, 'Creature')), ids = rows.length ? x.ask.many('exile', 'Exile any number of creature cards from your graveyard. Its power and toughness are their totals.', rows.map(({ c, d }) => ({ id: c.instanceId, label: d.name, sub: `${d.power}/${d.toughness}`, instanceId: c.instanceId, definitionId: c.definitionId }))) : [];
    const gone = exile(x, ids); sized(x, gone.reduce((n, g) => n + g.pt[0], 0), gone.reduce((n, g) => n + g.pt[1], 0), EQUAL);
  },
  'exile-x'(x) {
    const n = Number(x.card.castX || 0), rows = inZone(x.game, x.player, 'graveyard', d => has(d, 'Creature'));
    if (rows.length < n) { note(x, `${x.def.name} can't exile ${n} creature cards: it is put into its owner's graveyard.`); intoGraveyard(x); return GONE; }
    if (!n) return;
    const ids = x.ask.many('exile', `Exile ${plural(n, 'creature card')} from your graveyard.`, cardOpts(rows), { min: n, max: n });
    const kinds = ids.map((id, i) => x.ask.one(`counter:${i}`, `The counter for ${rows.find(r => r.c.instanceId === id)?.d.name}.`, opts(['+2/+0', '+1/+1', '+0/+2'])));
    exile(x, ids); for (const k of kinds) counters(x.card, k, 1);
  },
  'sacrifice-counters'(x) {
    const any = x.m[1] === 'permanents', times = /twice/.test(x.m[2]) ? 2 : 1, rows = x.field().filter(r => r.q === x.player && (any || has(r.d, 'Creature') || has(r.d, 'Planeswalker')));
    const ids = rows.length ? x.ask.many('sacrifice', `Sacrifice any number of ${x.m[1]}: it enters with ${times === 2 ? 'two +1/+1 counters' : 'a +1/+1 counter'} for each.`, cardOpts(rows)) : [];
    counters(x.card, '+1/+1', times * sacrifice(x, ids).length);
  },
  'sacrifice-forests'(x) {
    const rows = x.field().filter(r => r.q === x.player && has(r.d, 'Forest') && !r.c.tapped), ids = rows.length ? x.ask.many('sacrifice', 'Sacrifice any number of untapped Forests. Its power and toughness are that number.', cardOpts(rows)) : [], n = sacrifice(x, ids).length;
    sized(x, n, n, EQUAL);
  },
  'sacrifice-size'(x) {
    const rows = x.field().filter(r => r.q === x.player && has(r.d, 'Creature')), ids = rows.length ? x.ask.many('sacrifice', 'Sacrifice any number of creatures. Its power and toughness become their totals.', rows.map(({ c, d }) => ({ id: c.instanceId, label: d.name, sub: size(x.game, c, d).join('/'), instanceId: c.instanceId, definitionId: c.definitionId }))) : [];
    const gone = sacrifice(x, ids); keep(x.card, { shape: { pt: [gone.reduce((n, g) => n + g.pt[0], 0), gone.reduce((n, g) => n + g.pt[1], 0)], kw: [] } });
  },
  'discard-hand'(x) { const all = [...(x.player.deck.hand || [])].map(c => c.instanceId); for (const id of all) discard(x, id); if (all.length) note(x, `${x.player.displayName} discards ${plural(all.length, 'card')}.`); },
  'copy-turn'(x) {
    const hit = pickCopy(x, 'You may have it become a copy of any creature on the battlefield until end of turn, except it has haste.', 'Keep it as it is'); if (!hit) return;
    const d = copyableDef(x.game, hit.c); become(x, d, { keywords: [...new Set([...(d.keywords || []), 'Haste'])], oracleText: [d.oracleText, 'Haste'].filter(Boolean).join('\n') }); x.card.copyUntilTurn = x.game.turnNumber;
    note(x, `${x.def.name} becomes a copy of ${hit.d.name} until end of turn, with haste.`);
  },
  'copy-face-up'(x) {
    const hit = pickCopy(x, 'You may choose another creature: this becomes a copy of it until it is turned face down.', 'Don’t copy'); if (!hit) return;
    const d = copyableDef(x.game, hit.c); become(x, d, { oracleText: [d.oracleText, `${x.m[1]}.`].filter(Boolean).join('\n') }); note(x, `${x.def.name} becomes a copy of ${hit.d.name}.`);
  },
  'roll-counters'(x) { const n = Number(x.card.castX || 0), got = Array.from({ length: n }, () => roll(x, 6)), sum = got.reduce((a, b) => a + b, 0); counters(x.card, '+1/+1', sum); note(x, n ? `${x.def.name}: ${plural(n, 'die', 'dice')} rolled (${got.join(', ')}): ${plural(sum, '+1/+1 counter')}.` : `${x.def.name}: X is 0, no dice are rolled.`); },
  'face-down-others'(x) {
    x.game.cardDefinitions[FACE_DOWN_ID] = x.game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition();
    let n = 0;
    for (const { c, d } of x.field()) {
      if (c.token || c.realDefinitionId || !has(d, 'Creature') || (x.game.cardDefinitions[c.definitionId]?.cardFaces || []).length > 1 && /transform|modal_dfc/.test(x.game.cardDefinitions[c.definitionId]?.layout || '')) continue;   // a double-faced card can't be turned face down (712.16)
      turnFaceDown(x.game, c); n++;
    }
    note(x, `${plural(n, 'creature')} turned face down.`);
  },
  shape(x) {
    const list = shapes(x.m[1]), i = Number(x.ask.one('shape', 'Choose what it becomes.', list.map((s, k) => ({ id: String(k), label: shapeName(s) })))) || 0;
    keep(x.card, { shape: list[i] || list[0] }); note(x, `${x.def.name} is a ${shapeName(list[i] || list[0])}.`);
  },
  'roll-size'(x) { const pt = [roll(x, 6), roll(x, 6)]; keep(x.card, { shape: { pt, kw: [] } }); note(x, `${x.def.name}: rolled ${pt[0]} and ${pt[1]}, so it is ${pt[0]}/${pt[1]}.`); },
  'coin-shape'(x) {
    const heads = Math.random() < 0.5, m = x.m, shape = heads ? { pt: [Number(m[1]), Number(m[2])], kw: [cap(m[3])] } : { pt: [Number(m[4]), Number(m[5])], kw: [cap(m[6])] };
    keep(x.card, { shape }); note(x, `${x.def.name}: ${heads ? 'heads' : 'tails'}. It enters as a ${shapeName(shape)}.`);
  },
  'reveal-counter'(x) {
    const t = x.m[1], here = x.field().some(r => r.q === x.player && isType(r.d, t, true)), rows = here ? [] : inZone(x.game, x.player, 'hand', d => isType(d, t, true));
    const id = rows.length ? x.ask.one('reveal', `Reveal a ${t} card from your hand for a +1/+1 counter?`, cardOpts(rows), { allowNone: true, noneLabel: 'Don’t reveal' }) : null;
    if (id) note(x, `${x.player.displayName} reveals ${rows.find(r => r.c.instanceId === id)?.d.name}.`);
    if (here || id) counters(x.card, '+1/+1', 1);
  },
  'reveal-counters'(x) {
    const rows = inZone(x.game, x.player, 'hand', d => has(d, 'Artifact')), ids = rows.length ? x.ask.many('reveal', 'Reveal any number of artifact cards from your hand: a +1/+1 counter for each.', cardOpts(rows)) : [];
    if (ids.length) note(x, `${x.player.displayName} reveals ${rows.filter(r => ids.includes(r.c.instanceId)).map(r => r.d.name).join(', ')}.`);
    counters(x.card, '+1/+1', ids.length);
  },
  'count-others'(x) { counters(x.card, '+1/+1', x.field().filter(r => r.q === x.player && has(r.d, 'Creature')).length); }
};

function pickCopy(x, prompt, noneLabel) {
  const rows = x.field().filter(r => has(r.d, 'Creature')), id = rows.length ? x.ask.one('copy', prompt, cardOpts(rows), { allowNone: true, noneLabel, searchable: true }) : null;
  return rows.find(r => r.c.instanceId === id) || null;
}
function takeCounters(x, rows) {
  let n = 0;
  for (const { c } of rows) for (const k of Object.keys(c.counters || {})) { const v = Math.max(0, Number(c.counters[k]) || 0); n += v; if (v) queueTriggers(x.game, { type: 'counter-removed', sourceId: c.instanceId, targetId: c.instanceId, counter: k, amount: v, controllerId: c.controllerId }); if (k === 'loyalty' || k === 'defense') c.counters[k] = 0; else delete c.counters[k]; }
  if (n) note(x, `${plural(n, 'counter')} removed.`);
  return n;
}
function payLife(x, n) {
  if (!n) return;
  x.player.life = Number(x.player.life || 0) - n;
  queueTriggers(x.game, { type: 'life-lost', playerId: x.player.playerId, amount: n, sourceId: x.card.instanceId, controllerId: x.player.playerId });
  note(x, `${x.player.displayName} pays ${n} life.`);
}
function discard(x, id) { applyEffects(x.game, x.player.playerId, [{ kind: 'discard', scope: 'you', amount: 1, cardsBind: '__entry' }], { __entry: [id], sourceId: x.card.instanceId, onEvent: e => queueTriggers(x.game, e) }); }
function intoGraveyard(x) {
  // It never was on the battlefield: no "enters", "leaves" or "dies".
  const bf = x.player.deck.battlefield, i = bf.indexOf(x.card);
  if (i >= 0) moveCard(x.game, x.card.instanceId, 'graveyard');
}
export function turnFaceDown(game, c) {
  const base = game.cardDefinitions?.[c.definitionId], mm = String(base?.oracleText || '').replace(/\s*\([^()]*\)/g, '').match(/(?:^|\n)\s*(Megamorph|Morph|Disguise) ((?:\{[^}]+\})+)/i);
  game.cardDefinitions[FACE_DOWN_ID] = game.cardDefinitions[FACE_DOWN_ID] || faceDownDefinition();
  delete c.copyDef; delete c.copyUntilTurn;
  c.realDefinitionId = c.definitionId; c.definitionId = FACE_DOWN_ID; c.faceDownKind = mm && /disguise/i.test(mm[1]) ? 'disguise' : 'morph';
  c.castFlags = { turnUpCost: mm ? mm[2] : null, megamorph: !!mm && /megamorph/i.test(mm[1]) };
}
