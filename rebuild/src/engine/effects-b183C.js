// Card rules batch 73 (agent C, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Invoke Despair: the opponent sacrifices a creature, an enchantment and a planeswalker, or loses 2 life and you draw.
//  - Complete the Circuit: sorceries as though they had flash; the next instant or sorcery is copied twice.
//  - Omega, Heartless Evolution: per opponent, tap up to one nonland permanent, X stun counters, X life.
//  - Ursine Monstrosity: mill, random opponent attack, indestructible and +1/+1 per card type in your graveyard.
//  - Rowan, Scion of War: black and/or red spells cost {X} less, X = life you lost this turn.
//  - Fraying Omnipotence / Pox Plague: each player loses half life, discards half their hand, sacrifices half.
//  - Jared Carthalion −3 and −6.
//  - Multiversal Incursion: a nonlegendary token copy of each nontoken creature you control.
//  - By Invitation Only: choose a number 0-13; each player sacrifices that many creatures.
//  - Biogenic Upgrade: distribute three +1/+1 counters, then double them on each target.
//  - Harsh Mercy: each player chooses a creature type; destroy creatures of no chosen type.
//  - Dragonspark Reactor: damage equal to the charge counters it had, to a player and up to one creature.
//  - Loamcrafter Faun: discard lands, return up to that many nonland permanent cards.
//  - Chaos Mutation: exile creatures; each controller reveals until a creature and puts it onto the battlefield.
//  - Urborg: target creature loses first strike or swampwalk.
//  - Wreck and Rebuild: mill five, then you may put a land card from your graveyard onto the battlefield tapped.
//  - Nahiri, the Lithomancer −2 / −10: an Equipment card onto the battlefield; the Stoneforged Blade token.
//  - Jared Carthalion +1: a Kavu token of all colors.
//  - Kiora −8 / Garruk −8: emblems ("have it fight"; the opponent's "+5/+5" emblem).
//  - The Sentry: the opponent creates The Void.
//  - Sakashima's Will, Masterful Replication: an opponent's creature; "each other ... becomes a copy".
//  - Starnheim Unleashed: X Angels if it was foretold.
import { definitionFor, locateCardInGame, moveCard, setTapped, changeControl, copyableDef, conditionHolds, parseCondition } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const alive = game => (game.players || []).filter(p => !p.eliminated);
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const PERMANENT = /\b(?:Artifact|Creature|Enchantment|Planeswalker|Battle|Land)\b/i;
// Turn order starting with the player resolving the effect.
const apnap = (game, id) => { const a = alive(game), i = a.findIndex(p => p.playerId === id); return i < 0 ? a : [...a.slice(i), ...a.slice(0, i)]; };
const creaturesOf = (game, p) => (p.deck.battlefield || []).filter(c => !c.phasedOut && isType(definitionFor(game, c), 'Creature'));
const cardTypesIn = (game, cards) => new Set(cards.flatMap(c => ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Instant', 'Kindred', 'Land', 'Planeswalker', 'Sorcery'].filter(t => isType(definitionFor(game, c), t))));
const subtypesOf = d => String(d?.typeLine || '').split('\u2014')[1]?.trim().split(/\s+/).filter(Boolean) || [];
const changeling = d => /(?:^|\n)\s*Changeling\b/i.test(d?.oracleText || '') || (d?.keywords || []).some(k => /^changeling$/i.test(k));
const EQUIPMENT = d => /\bEquipment\b/.test(d?.typeLine || '');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB183C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const self = w => { const full = String(sourceName || '').toLowerCase().split(' // ')[0]; const a = String(w || '').toLowerCase(); return a === full || a === full.split(',')[0] || /^(?:this creature|this artifact|it)$/.test(a); };
  let m;

  if (/^target opponent sacrifices a creature of their choice\. if they can't, they lose 2 life and you draw a card\. then repeat this process for an enchantment and a planeswalker$/i.test(s)) {
    const p = { kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' };
    return done([{ kind: 'b183C-despair', bind: 'despair183C', playerBind: 'player0' }], [p, { kind: 'b183C-despair', bind: 'despair183C', playerBind: 'player0', label: 'sacrifices' }]);
  }

  if (/^(?:convoke )?you may cast sorcery spells this turn as though they had flash\. when you next cast an instant or sorcery spell this turn, copy that spell twice\. you may choose new targets for the copies$/i.test(s)) {
    const a = c('You may cast sorcery spells this turn as though they had flash.');
    return ok(a) && a.effects.length === 1 && !a.requirements.length ? done([a.effects[0], { kind: 'b183C-next-copies', copies: 2 }]) : null;
  }

  if (/^for each opponent, tap up to one target nonland permanent that opponent controls\. put x stun counters on each of those permanents and you gain x life, where x is the number of nonbasic lands you control$/i.test(s))
    return done([{ kind: 'b183C-wave-cannon', bind: 'perOppB183C' }], [{ kind: 'per-opponent-up-to-one', bind: 'perOppB183C', filter: 'permanent|non:land', label: 'Up to one nonland permanent for each opponent' }]);

  if (/^mill a card and choose an opponent at random\. this creature attacks that player this combat if able\. until end of turn, this creature gains indestructible and gets \+1\/\+1 for each card type among cards in your graveyard$/i.test(s)) {
    const mill = c('Mill a card.'), att = c('Choose an opponent at random. This creature attacks that player this combat if able.'),
      ind = c('This creature gains indestructible until end of turn.'), pump = c('This creature gets +1/+1 until end of turn.');
    if (![mill, att, ind, pump].every(r => ok(r) && !r.requirements.length && r.effects.length === 1)) return null;
    return done([mill.effects[0], att.effects[0], ind.effects[0], { kind: 'b183C-type-pump', pump: pump.effects[0] }]);
  }

  if (/^spells you cast this turn that are black and\/or red cost \{x\} less to cast, where x is the amount of life you lost this turn(?:\. activate only as a sorcery)?$/i.test(s))
    return done([{ kind: 'b183C-cost-less', colors: ['B', 'R'] }]);

  if ((m = s.match(/^each player loses half their life, then discards half the cards in their hand, then sacrifices half the (creatures|permanents) they control of their choice\. round (up|down) each time$/i))) {
    const spec = { what: m[1].toLowerCase(), up: m[2].toLowerCase() === 'up' };
    return done([{ kind: 'b183C-pox', bind: 'pox183C', ...spec }], [{ kind: 'b183C-pox', bind: 'pox183C', ...spec, label: 'half' }]);
  }

  if (/^choose up to two target creatures\. for each of them, put a number of \+1\/\+1 counters on it equal to the number of colors it is$/i.test(s))
    return done([{ kind: 'b183C-color-counters', bind: 'multi0' }], [{ kind: 'multi-target', bind: 'multi0', scope: 'target creature', min: 0, max: 2, label: 'up to two creatures' }]);

  if (/^return target multicolored card from your graveyard to your hand\. if that card was all colors, draw a card and create two treasure tokens$/i.test(s)) {
    const a = c('Return target multicolored card from your graveyard to your hand.'), d = c('Draw a card.'), t = c('Create two Treasure tokens.');
    if (![a, d, t].every(ok) || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target' || d.requirements.length || t.requirements.length) return null;
    return done([...a.effects, { kind: 'b183C-if-all-colors', bind: a.requirements[0].bind, effects: [...d.effects, ...t.effects] }], a.requirements);
  }

  if (/^for each nontoken creature you control, create a token that's a copy of that creature, except it isn't legendary$/i.test(s))
    return done([{ kind: 'b183C-incursion' }]);

  if (/^choose a number between 0 and 13\. each player sacrifices that many creatures of their choice$/i.test(s))
    return done([{ kind: 'b183C-invitation', bind: 'invite183C' }], [{ kind: 'b183C-invitation', bind: 'invite183C', max: 13, label: 'sacrifice' }]);

  if (/^distribute three \+1\/\+1 counters among one, two, or three target creatures, then double the number of \+1\/\+1 counters on each of those creatures$/i.test(s)) {
    const a = c('Distribute three +1/+1 counters among one, two, or three target creatures.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'distribute' && a.requirements[0]?.kind === 'multi-target'
      ? done([a.effects[0], { kind: 'b183C-double-counters', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if (/^each player chooses a creature type\. destroy all creatures that aren't of a type chosen this way(?:\. they can't be regenerated)?$/i.test(s))
    return done([{ kind: 'b183C-mercy', bind: 'mercy183C' }], [{ kind: 'b183C-mercy', bind: 'mercy183C', label: 'creature type' }]);

  if (/^it deals damage equal to the number of charge counters on it to target player and that much damage to up to one target creature$/i.test(s))
    return done([{ kind: 'b183C-reactor', playerBind: 'player0', bind: 'creature183C' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }, { kind: 'target', bind: 'creature183C', scope: 'target creature', label: 'up to one target creature', optional: true }]);

  if (/^(?:you may )?discard one or more land cards\. when you do, return up to that many target nonland permanent cards from your graveyard to your hand$/i.test(s))
    return done([{ kind: 'b183C-faun', bind: 'faun183C' }], [{ kind: 'b183C-faun', bind: 'faun183C', label: 'land cards' }]);

  if (/^exile any number of target creatures controlled by different players\. for each creature exiled this way, its controller reveals cards from the top of their library until they reveal a creature card, puts that card onto the battlefield, then puts the rest on the bottom of their library in a random order$/i.test(s)) {
    const a = c('Exile any number of target creatures controlled by different players.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'exile-many' && a.requirements.length === 1
      ? done([{ kind: 'b183C-chaos', bind: a.requirements[0].bind }], a.requirements) : null;
  }

  if (/^target creature loses first strike or swampwalk until end of turn$/i.test(s)) {
    const a = c('Target creature loses first strike until end of turn.'), b = c('Target creature loses swampwalk until end of turn.');
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1) return null;
    return done([{ kind: 'b183C-either', bind: 'lose183C', options: { 'first strike': a.effects[0], swampwalk: b.effects[0] } }],
      [...a.requirements, { kind: 'choose-text', bind: 'lose183C', options: ['first strike', 'swampwalk'], label: 'Which ability does it lose?' }]);
  }

  if (/^mill five cards, then (?:you may )?put a land card from your graveyard onto the battlefield tapped$/i.test(s))
    return done([{ kind: 'mill', scope: 'you', amount: 5 }, { kind: 'b183C-gy-land', bind: 'land183C' }], [{ kind: 'b183C-gy-land', bind: 'land183C', milled: 5, label: 'a land card' }]);

  if (/^(?:you may )?put an equipment card from your hand or graveyard onto the battlefield$/i.test(s))
    return done([{ kind: 'b183C-equip-put', bind: 'eq183C' }], [{ kind: 'b183C-equip-put', bind: 'eq183C', label: 'an Equipment card' }]);

  if (/^create a 3\/3 kavu creature token with trample that's all colors$/i.test(s)) {
    const a = c('Create a 3/3 Kavu creature token with trample.');
    return ok(a) && a.effects[0].kind === 'create-token' ? done([{ ...a.effects[0], colors: ['W', 'U', 'B', 'R', 'G'] }]) : null;
  }

  if (/^create a colorless equipment artifact token named stoneforged blade\. it has indestructible, "equipped creature gets \+5\/\+5 and has double strike," and equip \{0\}$/i.test(s))
    return done([{ kind: 'create-token', amount: 1, name: 'Stoneforged Blade', typeLine: 'Token Artifact \u2014 Equipment', colors: [], keywords: ['indestructible'], oracleText: 'Indestructible\nEquipped creature gets +5/+5 and has double strike.\nEquip {0}' }]);

  if (/^(?:you may )?have it fight target creature$/i.test(s)) {
    const a = c('It fights target creature.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'fight' ? done([{ ...a.effects[0], sourceBind: 'eventCard' }], a.requirements) : null;
  }

  if ((m = s.match(/^(?:(you get)|target opponent gets) an emblem with "(whenever a creature (?:you control enters, you may have it fight target creature|attacks you, it gets \+5\/\+5 and gains trample until end of turn))\."(?: then create three 8\/8 blue octopus creature tokens)?$/i))) {
    const mine = !!m[1], fight = /fight/i.test(m[2]);
    if (mine !== fight) return null;
    const emblem = { kind: 'b183C-emblem', text: `${m[2][0].toUpperCase()}${m[2].slice(1)}.`, playerBind: mine ? null : 'player0' };
    const more = /octopus/i.test(s) ? c('Create three 8/8 blue Octopus creature tokens.') : { supported: true, effects: [{ kind: 'note', text: '' }], requirements: [] };
    if (!ok(more)) return null;
    return done([emblem, ...more.effects.filter(e => e.kind !== 'note')], mine ? [] : [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);
  }

  if (/^target opponent creates the void, a legendary 5\/5 black horror villain creature token with flying, indestructible, and "the void attacks each combat if able\."$/i.test(s))
    return done([{ kind: 'b183C-void', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);

  if (/^target opponent chooses a creature they control\. you gain control of it$/i.test(s))
    return done([{ kind: 'b183C-give', bind: 'give183C', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }, { kind: 'b183C-give', bind: 'give183C', playerBind: 'player0', label: 'a creature' }]);

  if ((m = s.match(/^choose (?:(target) |a |an )(creature|artifact) you control\. each other \2 you control becomes a copy of that \2 until end of turn$/i))) {
    const type = m[2].toLowerCase();
    if (m[1]) return done([{ kind: 'b183C-all-copy', bind: 'target0', type }], [{ kind: 'target', bind: 'target0', scope: `target ${type} you control`, label: `target ${type} you control` }]);
    return done([{ kind: 'b183C-all-copy', bind: 'copy183C', type }], [{ kind: 'choose-permanent', bind: 'copy183C', scope: `${type} you control`, label: `a ${type} you control` }]);
  }

  if (/^create a 4\/4 white angel warrior creature token with flying and vigilance\. if this spell was foretold, create x of those tokens instead$/i.test(s)) {
    const a = c('Create a 4/4 white Angel Warrior creature token with flying and vigilance.');
    return ok(a) && a.effects[0].kind === 'create-token' ? done([{ kind: 'b183C-angels', token: a.effects[0] }]) : null;
  }

  return null;
}

/** Picks made as the effect resolves. */
export function gatherB183C(game, ctx, req, bindings, ask, key, title, base, util) {
  const k = req.kind;
  if (typeof k !== 'string' || !k.startsWith('b183C-')) return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (c, q, sub) => util.cardOption(game, c, q, sub);
  const one = (sub, q, rows, prompt, extra = {}) => ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} \u2014 ${q.displayName}`, prompt, options: rows, ...extra }));
  // Exactly n (or up to n) of the rows, asked of player q only when there is a real choice.
  const many = (sub, q, rows, min, max, prompt, extra = {}) => {
    max = Math.min(max, rows.length); min = Math.min(min, max);
    if (!max) return [];
    if (min === rows.length) return rows.map(r => r.id);
    return ask(`${key}:${sub}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', title: `${name} \u2014 ${q.displayName}`, prompt, options: rows, min, max, ...extra }));
  };
  const bf = (q, fits) => (q.deck.battlefield || []).filter(c => !c.phasedOut && fits(definitionFor(game, c), c)).map(c => row(c, q));

  if (k === 'b183C-despair') {
    const q = playerOf(game, bindings[req.playerBind]);
    const out = {}, used = new Set();
    for (const type of ['Creature', 'Enchantment', 'Planeswalker']) {
      if (!q) break;
      const rows = bf(q, d => isType(d, type)).filter(r => !used.has(r.id));
      if (!rows.length) continue;
      const id = rows.length === 1 ? rows[0].id : one(type, q, rows, `${q.displayName}: choose ${type === 'Enchantment' ? 'an' : 'a'} ${type.toLowerCase()} to sacrifice.`);
      out[type] = id; used.add(id);
    }
    return set(out);
  }
  if (k === 'b183C-pox') {
    const half = n => (req.up ? Math.ceil(n / 2) : Math.floor(n / 2));
    const out = {};
    for (const q of apnap(game, me.playerId)) {
      const hand = (q.deck.hand || []).map(c => row(c, q, 'Hand'));
      out[q.playerId] = { discard: many(`d:${q.playerId}`, q, hand, half(hand.length), half(hand.length), `${q.displayName}: discard half your hand (${half(hand.length)}).`, { private: true }) };
    }
    for (const q of apnap(game, me.playerId)) {
      const rows = bf(q, d => req.what === 'permanents' || isType(d, 'Creature'));
      out[q.playerId].sacrifice = many(`s:${q.playerId}`, q, rows, half(rows.length), half(rows.length), `${q.displayName}: sacrifice half your ${req.what} (${half(rows.length)}).`);
    }
    return set(out);
  }
  if (k === 'b183C-invitation') {
    // The number is chosen as the spell resolves, not as it is cast.
    const n = Math.max(0, Math.floor(Number(ask(`${key}:n`, () => ({ ...base, kind: 'number', title: name, prompt: `Choose a number between 0 and ${req.max}`, min: 0, max: req.max }))) || 0)), out = {};
    for (const q of apnap(game, me.playerId)) {
      const rows = bf(q, d => isType(d, 'Creature'));
      out[q.playerId] = many(q.playerId, q, rows, n, n, `${q.displayName}: sacrifice ${n} creature${n === 1 ? '' : 's'}.`);
    }
    return set(out);
  }
  if (k === 'b183C-mercy') {
    const types = [...new Set(alive(game).flatMap(p => creaturesOf(game, p).flatMap(c => subtypesOf(definitionFor(game, c)))))].sort();
    if (!types.length) return set({});
    const out = {};
    for (const q of apnap(game, me.playerId)) out[q.playerId] = types.length === 1 ? types[0] : one(q.playerId, q, types.map(t => ({ id: t, label: t })), `${q.displayName}: choose a creature type.`);
    return set(out);
  }
  if (k === 'b183C-faun') {
    const lands = (me.deck.hand || []).filter(c => isType(definitionFor(game, c), 'Land')).map(c => row(c, me, 'Hand'));
    const drop = many('discard', me, lands, 0, lands.length, 'You may discard one or more land cards.', { private: true });
    if (!drop.length) return set({ drop: [], back: [] });
    const rows = (me.deck.graveyard || []).filter(c => { const d = definitionFor(game, c); return PERMANENT.test(headOf(d)) && !isType(d, 'Land'); }).map(c => row(c, me, 'Graveyard'));
    const back = rows.length ? ask(`${key}:back`, () => ({ ...base, cancellable: false, kind: 'choose-many', title: name, prompt: `Return up to ${drop.length} nonland permanent card${drop.length === 1 ? '' : 's'} to your hand.`, options: rows, min: 0, max: Math.min(drop.length, rows.length) })) : [];
    return set({ drop, back });
  }
  if (k === 'b183C-gy-land') {
    // The cards about to be milled are on top of the library; they can be picked too.
    const pool = [...(me.deck.graveyard || []).map(c => [c, 'Graveyard']), ...(me.deck.remainingLibrary || []).slice(0, req.milled || 0).map(c => [c, 'Will be milled'])];
    const rows = pool.filter(([c]) => isType(definitionFor(game, c), 'Land')).map(([c, sub]) => row(c, me, sub));
    return set(rows.length ? one('land', me, rows, 'You may put a land card onto the battlefield tapped.', { allowNone: true, noneLabel: 'None' }) : null);
  }
  if (k === 'b183C-equip-put') {
    const pool = [...(me.deck.hand || []).map(c => [c, 'Hand']), ...(me.deck.graveyard || []).map(c => [c, 'Graveyard'])];
    const rows = pool.filter(([c]) => EQUIPMENT(definitionFor(game, c))).map(([c, sub]) => row(c, me, sub));
    return set(rows.length ? one('eq', me, rows, 'You may put an Equipment card onto the battlefield.', { allowNone: true, noneLabel: 'None', private: true }) : null);
  }
  if (k === 'b183C-give') {
    const q = playerOf(game, bindings[req.playerBind]);
    const rows = q ? bf(q, d => isType(d, 'Creature')) : [];
    return set(!rows.length ? null : rows.length === 1 ? rows[0].id : one('give', q, rows, `${q.displayName}: choose a creature you control. ${me.displayName} gains control of it.`));
  }
  return false;
}

export function applyB183C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const chosen = bindings[effect.bind];
  const toZone = (id, zone, opts = {}) => moveCard(game, id, zone, { ...opts, onEvent: emitFx });
  const inZone = (id, zone, p) => { const h = id ? locateCardInGame(game, id) : null; return !!h && h.zone === zone && (!p || h.player.playerId === p); };
  const sacrifice = (id, p) => {
    const h = onField(game, id);
    if (!h || (h.card.controllerId || h.player.playerId) !== p.playerId) return false;
    const n = nameOf(game, h.card);
    toZone(id, 'graveyard', { moveReason: 'sacrifice' });
    notes.push(`${p.displayName} sacrifices ${n}.`);
    return true;
  };

  if (k === 'b183C-despair') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (!q || q.eliminated) return;
    for (const type of ['Creature', 'Enchantment', 'Planeswalker']) {
      if (chosen?.[type] && sacrifice(chosen[type], q)) continue;
      notes.push(`${q.displayName} can't sacrifice ${type === 'Enchantment' ? 'an' : 'a'} ${type.toLowerCase()}.`);
      run([{ kind: 'life', scope: 'you', amount: 2, deltaSign: -1, bind: effect.playerBind }, { kind: 'draw', scope: 'you', amount: 1 }]);
    }
    return;
  }

  if (k === 'b183C-emblem') {
    const who = effect.playerBind ? playerOf(game, bindings[effect.playerBind]) : me;
    if (!who || who.eliminated) return;
    const h = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    who.emblems = [...(who.emblems || []), { id: `emblem-${game.turnNumber}-${(who.emblems || []).length}-${who.playerId}`, text: effect.text, source: h ? nameOf(game, h.card) : '' }];
    notes.push(`${who.displayName} gets an emblem: \u201c${effect.text}\u201d`);
    return;
  }

  if (k === 'b183C-void') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (q && !q.eliminated) run([{ kind: 'create-token', amount: 1, power: 5, toughness: 5, name: 'The Void', typeLine: 'Token Legendary Creature \u2014 Horror Villain', keywords: ['flying', 'indestructible'], colors: ['B'], oracleText: 'Flying, indestructible\nThe Void attacks each combat if able.' }], null, q.playerId);
    return;
  }

  if (k === 'b183C-give') {
    const h = onField(game, chosen);
    if (h && (h.card.controllerId || h.player.playerId) === bindings[effect.playerBind]) changeControl(game, chosen, controllerId, { bindings });
    return;
  }

  if (k === 'b183C-all-copy') {
    const h = onField(game, chosen);
    if (!h || (h.card.controllerId || h.player.playerId) !== controllerId || !isType(definitionFor(game, h.card), effect.type)) { notes.push('The chosen permanent is gone, so nothing changes.'); return; }
    const d = copyableDef(game, h.card);
    let n = 0;
    for (const p of game.players || []) for (const card of p.deck.battlefield || []) {
      if (card === h.card || card.phasedOut || (card.controllerId || p.playerId) !== controllerId || !isType(definitionFor(game, card), effect.type)) continue;
      if (card.copyDef && card.copyUntilTurn === undefined) card.b181BPriorCopy = card.copyDef;   // a permanent copy comes back at cleanup
      card.copyDef = { ...d, definitionId: card.definitionId };
      card.copyUntilTurn = game.turnNumber;
      n++;
    }
    notes.push(`${n} other ${effect.type}${n === 1 ? '' : 's'} become${n === 1 ? 's' : ''} a copy of ${d.name} until end of turn.`);
    return;
  }

  if (k === 'b183C-angels') {
    const foretold = conditionHolds(game, controllerId, { kind: 'condition', ...parseCondition('this spell was foretold') }, bindings);
    const n = foretold ? Math.max(0, Math.floor(Number(bindings.X) || 0)) : 1;
    if (n) run([{ ...effect.token, amount: n }]);
    return;
  }

  if (k === 'b183C-next-copies') {
    me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b159A-next-copy', types: 'Instant|Sorcery', copies: effect.copies, expires: 'cleanup' }];
    notes.push(`The next instant or sorcery you cast this turn is copied ${effect.copies} times.`);
    return;
  }

  if (k === 'b183C-wave-cannon') {
    const raw = chosen && typeof chosen === 'object' && !Array.isArray(chosen) ? Object.entries(chosen) : [];
    const x = (me.deck.battlefield || []).filter(c => { const d = definitionFor(game, c); return !c.phasedOut && isType(d, 'Land') && !/\bBasic\b/.test(headOf(d)); }).length;
    const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null, srcDef = src ? definitionFor(game, src.card) : null;
    const hit = [];
    for (const [pid, id] of raw) {
      const h = onField(game, id);
      if (!h || (h.card.controllerId || h.player.playerId) !== pid || isType(definitionFor(game, h.card), 'Land')) continue;
      if (!canTarget(game, h.card, controllerId, srcDef)) { notes.push(`${nameOf(game, h.card)} can't be targeted.`); continue; }
      setTapped(h.card, true); hit.push(id);
      notes.push(`${nameOf(game, h.card)} is tapped.`);
    }
    if (x) for (const id of hit) { bindings.stun183C = id; run([{ kind: 'counter', bind: 'stun183C', counter: 'stun', amount: x }]); }
    if (x) run([{ kind: 'life', scope: 'you', amount: x, deltaSign: 1 }]);
    return;
  }

  if (k === 'b183C-type-pump') {
    const n = cardTypesIn(game, me.deck.graveyard || []).size;
    if (n) run([{ ...effect.pump, power: n, toughness: n }]);
    return;
  }

  if (k === 'b183C-cost-less') {
    const t = game.b114Tally, n = t && t.turn === Number(game.turnNumber || 0) ? Math.max(0, Number(t.lifeLost?.[controllerId] || 0)) : 0;
    if (n) me.temporaryPermissions = [...(me.temporaryPermissions || []), { kind: 'b182A-cost-less', colors: effect.colors, n, expires: 'cleanup' }];
    notes.push(n ? `Black and red spells cost {${n}} less this turn.` : 'No life lost this turn: no discount.');
    return;
  }

  if (k === 'b183C-pox') {
    const half = n => (effect.up ? Math.ceil(n / 2) : Math.floor(n / 2));
    const order = apnap(game, controllerId);
    for (const q of order) {
      const n = half(Math.max(0, Number(q.life || 0)));
      if (n) { bindings.pox183Cp = q.playerId; run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1, bind: 'pox183Cp' }]); }
    }
    for (const q of order) for (const id of chosen?.[q.playerId]?.discard || []) if (inZone(id, 'hand', q.playerId)) { bindings.pox183Cp = q.playerId; bindings.pox183Cc = [id]; run([{ kind: 'discard', scope: 'you', amount: 1, bind: 'pox183Cp', cardsBind: 'pox183Cc' }]); }
    for (const q of order) for (const id of chosen?.[q.playerId]?.sacrifice || []) sacrifice(id, q);
    return;
  }

  if (k === 'b183C-color-counters') {
    for (const id of chosen || []) {
      const h = onField(game, id);
      if (!h || !isType(definitionFor(game, h.card), 'Creature') || !canTarget(game, h.card, controllerId, null)) continue;
      const n = (definitionFor(game, h.card)?.colors || []).length;
      if (n) { bindings.col183C = id; run([{ kind: 'counter', bind: 'col183C', counter: '+1/+1', amount: n }]); }
    }
    return;
  }

  if (k === 'b183C-if-all-colors') {
    const h = bindings[effect.bind] ? locateCardInGame(game, bindings[effect.bind]) : null;
    if (h && h.zone === 'hand' && ['W', 'U', 'B', 'R', 'G'].every(x => (definitionFor(game, h.card)?.colors || []).includes(x))) run(effect.effects);
    return;
  }

  if (k === 'b183C-incursion') {
    const originals = creaturesOf(game, me).filter(c => !c.token).map(c => c.instanceId), made = [];
    for (const id of originals) {
      if (!onField(game, id)) continue;
      const before = (bindings.lastCreated || []).length;
      bindings.inc183C = id;
      run([{ kind: 'copy-token', bind: 'inc183C', except: { nonlegendary: true } }]);
      made.push(...(bindings.lastCreated || []).slice(before));
    }
    bindings.lastCreated = made;
    return;
  }

  if (k === 'b183C-invitation') {
    for (const q of apnap(game, controllerId)) for (const id of chosen?.[q.playerId] || []) sacrifice(id, q);
    return;
  }

  if (k === 'b183C-double-counters') {
    for (const id of chosen || []) {
      const h = onField(game, id);
      const n = Number(h?.card.counters?.['+1/+1'] || 0);
      if (n) { bindings.dbl183C = id; run([{ kind: 'counter', bind: 'dbl183C', counter: '+1/+1', amount: n }]); }
    }
    return;
  }

  if (k === 'b183C-mercy') {
    const types = new Set(Object.values(chosen || {}).map(t => String(t).toLowerCase()));
    const doomed = alive(game).flatMap(p => creaturesOf(game, p)).filter(c => { const d = definitionFor(game, c); return !(changeling(d) && types.size) && !subtypesOf(d).some(t => types.has(t.toLowerCase())); }).map(c => c.instanceId);
    notes.push(types.size ? `Chosen types: ${Object.values(chosen).join(', ')}.` : 'No creature types to choose.');
    if (doomed.length) { bindings.mercyDead183C = doomed; run([{ kind: 'destroy-many', bind: 'mercyDead183C', noRegen: true }]); }
    return;
  }

  if (k === 'b183C-reactor') {
    const n = Math.max(0, Number(bindings.b183CCounters?.charge || 0));
    if (!n) { notes.push('It had no charge counters: no damage.'); return; }
    const src = { kind: 'damage', amount: n };
    if (bindings[effect.playerBind]) run([{ ...src, bind: effect.playerBind }]);
    if (bindings[effect.bind] && onField(game, bindings[effect.bind])) run([{ ...src, bind: effect.bind }]);
    return;
  }

  if (k === 'b183C-faun') {
    let n = 0;
    for (const id of chosen?.drop || []) if (inZone(id, 'hand', controllerId)) { bindings.faun183Cc = [id]; run([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: 'faun183Cc' }]); n++; }
    for (const id of (chosen?.back || []).slice(0, n)) if (inZone(id, 'graveyard', controllerId)) { const moved = toZone(id, 'hand'); notes.push(`${nameOf(game, moved.card)} returns to hand.`); }
    return;
  }

  if (k === 'b183C-chaos') {
    const hits = [];
    for (const id of chosen || []) {
      const h = onField(game, id);
      if (!h || !isType(definitionFor(game, h.card), 'Creature') || !canTarget(game, h.card, controllerId, null)) continue;
      const pid = h.card.controllerId || h.player.playerId;
      if (hits.some(x => x.pid === pid)) continue;
      hits.push({ id, pid });
    }
    for (const x of hits) { toZone(x.id, 'exile'); }
    for (const x of hits) {
      const q = playerOf(game, x.pid);
      const lib = q?.deck.remainingLibrary || [];
      const at = lib.findIndex(c => isType(definitionFor(game, c), 'Creature'));
      const seen = lib.slice(0, at < 0 ? lib.length : at), hit = at < 0 ? null : lib[at];
      if (hit) { const moved = toZone(hit.instanceId, 'battlefield', { controllerId: q.playerId }); notes.push(`${q.displayName} reveals ${nameOf(game, moved.card)} and puts it onto the battlefield.`); }
      for (const c of seen) { const i = lib.indexOf(c); if (i >= 0) lib.splice(i, 1); }
      lib.push(...shuffleLibrary({ remainingLibrary: seen }).remainingLibrary);
    }
    return;
  }

  if (k === 'b183C-either') {
    const e = effect.options[bindings[effect.bind]];
    if (e) run([e]);
    return;
  }

  if (k === 'b183C-gy-land') {
    if (chosen && inZone(chosen, 'graveyard', controllerId)) { const moved = toZone(chosen, 'battlefield', { controllerId, tapped: true }); notes.push(`${nameOf(game, moved.card)} enters tapped.`); }
    return;
  }

  if (k === 'b183C-equip-put') {
    const h = chosen ? locateCardInGame(game, chosen) : null;
    if (h && (h.zone === 'hand' || h.zone === 'graveyard') && h.player.playerId === controllerId) { const moved = toZone(chosen, 'battlefield', { controllerId }); notes.push(`${nameOf(game, moved.card)} enters the battlefield.`); }
  }
}
