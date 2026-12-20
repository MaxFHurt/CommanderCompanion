// Phase 15 batch 43 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Stiltzkin: "Target opponent gains control of another target permanent you control. If they do, you draw a card."
//  - Skyfisher Spider (dies): "You may gain 1 life for each creature card in your graveyard. If you do, exile this card from your graveyard."
//  - Alesha, Who Smiles at Death: "You may pay {W/B}{W/B}. If you do, return target creature card with power 2 or less from your graveyard to the battlefield tapped and attacking."
//  - Hunter's Bow: "Attach it to target creature you control. That creature deals damage equal to its power to up to one target creature you don't control."
//  - Theoretical Duplication: "Whenever a nontoken creature an opponent controls enters this turn, create a token that's a copy of that creature." (b128C watcher)
//  - Lost in the Maze: "Tap X target creatures. Put a stun counter on each of those creatures you don't control."
//  - Bane's Contingency: "Counter target spell. If that spell targets a commander you control, instead counter that spell, scry 2, then draw a card."
//  - Drowner of Truth: "If {C} was spent to cast it, create two 0/1 colorless Eldrazi Spawn creature tokens with "Sacrifice this token: Add {C}.""
import { definitionFor, locateCardInGame, enterAttackingB130C, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const isCreatureType = w => CREATURE_TYPES.includes(w);   // a capitalised word is a type only if it is a real subtype
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB153A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Stiltzkin: the draw follows only when control really changed
  if (/^Target opponent gains control of another target permanent you control\. If they do, you draw a card\.?$/i.test(s)) {
    const a = compileFn('Target opponent gains control of another target permanent you control.', { sourceName });
    const d = compileFn('Draw a card.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || e.kind !== 'gain-control' || e.untilEndOfTurn || !e.forPlayerBind || a.requirements.length !== 2 || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.requirements.length) return null;
    return done([e, { kind: 'condition', test: 'b153A-control-changed', bind: e.bind, playerBind: e.forPlayerBind, skip: 1 }, d.effects[0]], a.requirements);
  }

  // --- Skyfisher Spider's dies trigger: the card leaves the graveyard only if the life was taken
  if (/^You may gain 1 life for each creature card in your graveyard\. If you do, exile this card from your graveyard\.?$/i.test(s)) {
    const a = compileFn('You may gain 1 life for each creature card in your graveyard.', { sourceName });
    const may = a?.effects?.find(e => e.kind === 'condition' && e.test === 'chosen');
    if (!ok(a) || !may || a.effects.length !== 3 || a.effects[0].kind !== 'set-x' || a.effects[2].kind !== 'life') return null;
    return done([...a.effects, { kind: 'condition', test: 'chosen', bind: may.bind, skip: 1 }, { kind: 'b153A-exile-self-from-graveyard' }], a.requirements);
  }

  // --- Alesha: pay, then return a small creature tapped and attacking
  if ((m = s.match(/^You may pay ((?:\{[^}]+\})+)\. If you do, return target creature card with power (\d+) or less from your graveyard to the battlefield tapped and attacking\.?$/i))) {
    const a = compileFn(`Return target creature card with power ${m[2]} or less from your graveyard to the battlefield.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'return-from-graveyard' || e.to !== 'battlefield' || e.tapped || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target' || a.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 2 }, { ...e, tapped: true }, { kind: 'b153A-attack-returned', bind: e.bind }], a.requirements);
  }

  // --- Hunter's Bow: attach, then the equipped creature (the target) deals damage equal to its power
  if (/^Attach it to target creature you control\. That creature deals damage equal to its power to up to one target creature you don'?t control\.?$/i.test(s)) {
    const a = compileFn('Attach it to target creature you control.', { sourceName });
    const d = compileFn("Target creature you control deals damage equal to its power to up to one target creature you don't control.", { sourceName });
    const ae = a?.effects?.[0], de = d?.effects?.[0];
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || ae.kind !== 'attach' || ae.equipmentBind !== 'sourceId' || a.requirements.length !== 1 || a.requirements[0].bind !== ae.creatureBind) return null;
    if (d.effects.length !== 1 || de.kind !== 'damage-from-selected-creature' || d.requirements.length !== 2 || de.sourceBind !== d.requirements[0].bind || de.targetBind !== d.requirements[1].bind || !d.requirements[1].optional) return null;
    const second = d.requirements[1];
    if (second.bind === ae.creatureBind) return null;
    return done([ae, { kind: 'condition', test: 'b153A-bound', bind: second.bind, skip: 1 }, { ...de, sourceBind: ae.creatureBind }], [a.requirements[0], { ...second, excludeBind: ae.creatureBind }]);
  }

  // --- Theoretical Duplication: a watcher until end of turn on opponents' nontoken creatures entering
  if (/^Whenever a nontoken creature an opponent controls enters this turn, create a token that'?s a copy of that creature\.?$/i.test(s)) {
    const c = compileFn("Create a token that's a copy of that creature.", { sourceName });
    const e = c?.effects?.[0];
    if (!ok(c) || c.effects.length !== 1 || e.kind !== 'copy-of' || c.requirements.length) return null;
    return done([{ kind: 'b128C-watch', ev: 'enters-battlefield', repeat: true, b153A: 'opp-nontoken-creature', effects: [{ ...e, bind: 'eventCard' }] }]);
  }

  // --- Lost in the Maze: the stun counters go only on the tapped creatures the player doesn't control
  if (/^Tap X target creatures\. Put a stun counter on each of those creatures you don'?t control\.?$/i.test(s)) {
    const a = compileFn('Tap X target creatures.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'tap-many' || !e.bind) return null;
    return done([e, { kind: 'b153A-stun-not-mine', bind: e.bind }], a.requirements);
  }

  // --- Bane's Contingency: the bonus applies when the countered spell targeted one of your commanders
  if (/^Counter target spell\. If that spell targets a commander you control, instead counter that spell, scry 2, then draw a card\.?$/i.test(s)) {
    const a = compileFn('Counter target spell.', { sourceName });
    const sc = compileFn('Scry 2.', { sourceName });
    const d = compileFn('Draw a card.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || !ok(sc) || !ok(d) || a.effects.length !== 1 || e.kind !== 'counter-spell' || a.requirements.length !== 1 || a.requirements[0].kind !== 'stack-target' || sc.effects.length !== 1 || sc.effects[0].kind !== 'scry' || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null;
    return done([{ kind: 'b153A-remember-commander-target', bind: e.bind }, e, { kind: 'condition', test: 'b153A-flag', flag: '__b153AcmdTarget', skip: 2 }, sc.effects[0], d.effects[0]], [...a.requirements, ...sc.requirements]);
  }

  // --- Drowner of Truth: "When you cast this spell, if {C} was spent to cast it, …"
  if ((m = s.match(/^If \{C\} was spent to cast it, (create .+)$/i))) {
    const a = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.requirements.length) return null;
    return done([{ kind: 'condition', test: 'b153A-colorless-spent', skip: 1 }, a.effects[0]]);
  }

  // --- Dream-Thief's Bandana / Blightwing Bandit / Gonti, Canny Acquisitor / Klaw / Edward Kenway: the top card of the damaged player's (or the opponent's whose turn it is) library, face down
  if ((m = s.match(/^Look at the top card of (?:their|that player's) library, then exile it face down\. (?:For as long as it remains exiled, you may play it|You may play (?:that card|it) for as long as it remains exiled)(, and mana of any type can be spent to cast (?:that spell|it)|\. Mana of any type can be spent to cast a spell this way)?\.?$/i))) {
    const c = compileFn(`Exile the top card of that player's library face down. You may play that card for as long as it remains exiled${m[1] ? ', and mana of any type can be spent to cast it' : ''}.`, { sourceName });
    const im = c?.effects?.[0], pm = c?.effects?.[1];
    if (!ok(c) || c.effects.length !== 2 || im.kind !== 'impulse' || im.libPlayer !== 'eventPlayer' || pm.kind !== 'b114-permit' || c.requirements.length) return null;
    return done([{ kind: 'b153A-bind-lib', as: 'b153Alib' }, { ...im, libPlayer: 'b153Alib' }, pm]);
  }

  // --- Sméagol, Helpful Guide: the opponent reveals until a land; I get it tapped, the rest go to their graveyard
  if ((m = s.match(/^Target opponent reveals cards from the top of their library until they reveal an? (land|creature|artifact|enchantment) card\. Put that card onto the battlefield (tapped )?under your control and the rest into their graveyard\.?$/i))) {
    return done([{ kind: 'b153A-reveal-steal', playerBind: 'player0', filter: m[1].toLowerCase(), tapped: !!m[2] }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);
  }

  // --- Red Death, Shipwrecker: "You add {R}." closing an ability (the older reader knows "Add {R}.")
  if ((m = s.match(/^(.+\.) You add ((?:\{[WUBRGC]\})+)\.?$/))) {
    const a = compileFn(`${m[1]} Add ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects[a.effects.length - 1].kind !== 'add-mana') return null;
    return a;
  }

  // --- The Ring Goes South: reveal until X land cards, X = legendary creatures I control (counted after the Ring tempts me)
  if ((m = s.match(/^The Ring tempts you\. Then reveal cards from the top of your library until you reveal X (land) cards, where X is the number of legendary creatures you control\. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order\.?$/i))) {
    const ring = compileFn('The Ring tempts you.', { sourceName });
    const rv = compileFn('Reveal cards from the top of your library until you reveal two land cards. Put those land cards onto the battlefield tapped and the rest on the bottom of your library in a random order.', { sourceName });
    if (!ok(ring) || !ok(rv) || ring.effects.length !== 1 || ring.effects[0].kind !== 'ring-tempts' || rv.effects.length !== 1 || rv.effects[0].kind !== 'b128B-reveal-until' || rv.effects[0].count !== 2 || rv.requirements.length) return null;
    return done([ring.effects[0], { kind: 'b153A-reveal-x-legendary', inner: rv.effects[0] }], ring.requirements);
  }

  // --- Dino DNA: a token copy of a creature card this artifact exiled, except it is a 6/6 green Dinosaur with trample
  if ((m = s.match(/^Create a token that'?s a copy of target creature card exiled with (?:this (?:artifact|permanent)|[A-Z][A-Za-z', -]*?), except it'?s an? (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature(?: with (flying|trample|vigilance|haste|lifelink|deathtouch|menace|reach|first strike))?\.?(?: Activate only as a sorcery\.?)?$/i)) && isCreatureType(m[4])) {
    const color = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[3].toLowerCase()];
    const kw = m[5] ? m[5].replace(/\b[a-z]/g, c => c.toUpperCase()) : null;
    return done([{ kind: 'copy-of', bind: 'linkedTarget0', amount: 1 }, { kind: 'animate', bind: '__lastMade', power: m[1], toughness: m[2], addTypes: [], subtypes: [m[4]], replaceSubtypes: true, keywords: kw ? [kw] : [], colors: [color], expires: null }],
      [{ kind: 'linked-target', bind: 'linkedTarget0', filter: 'creature', label: `creature card exiled with ${sourceName}` }]);
  }

  // --- Jolted Awake: energy, then (if I pay energy equal to its mana value) the chosen card returns
  if (/^Choose up to one target artifact or creature card in your graveyard\. You get \{E\}\{E\} \(two energy counters\)?\.? ?Then you may pay an amount of \{E\} equal to that card'?s mana value\. If you do, return it from your graveyard to the battlefield\.?$/i.test(s) || /^Choose up to one target artifact or creature card in your graveyard\. You get \{E\}\{E\}\. Then you may pay an amount of \{E\} equal to that card'?s mana value\. If you do, return it from your graveyard to the battlefield\.?$/i.test(s)) {
    const g = compileFn('Return up to one target artifact or creature card from your graveyard to the battlefield.', { sourceName });
    const en = compileFn('You get {E}{E}.', { sourceName });
    const e = g?.effects?.[0];
    if (!ok(g) || !ok(en) || g.effects.length !== 1 || e.kind !== 'return-from-graveyard' || e.to !== 'battlefield' || g.requirements.length !== 1 || g.requirements[0].kind !== 'graveyard-target' || en.effects.length !== 1 || en.effects[0].kind !== 'player-counter' || en.effects[0].counter !== 'energy') return null;
    return done([en.effects[0], { kind: 'b153A-pay-energy-return', bind: e.bind, payBind: 'b153Apay' }],
      [{ ...g.requirements[0], optional: true, label: 'up to one target artifact or creature card in your graveyard' }, { kind: 'yes-no', bind: 'b153Apay', label: "Pay {E} equal to that card's mana value to return it?" }]);
  }
  return null;
}

/** b128C watcher hook: does this event satisfy one of our watchers? undefined when the watcher is not ours. */
export function fitsB153A(w, ev, controllerId, game) {
  if (w.b153A !== 'opp-nontoken-creature') return undefined;
  if (ev?.type !== 'enters-battlefield' || ev.token || !ev.controllerId || ev.controllerId === controllerId) return false;
  return /\bCreature\b/.test(String(ev.typeLine || '').split('—')[0]);
}

const stackOf = (game, id) => (game.stack || []).find(x => x.kind === 'spell' && x.card?.instanceId === id) || null;

/** Conditions. Returns true/false, or undefined when the test is not ours. */
export function conditionHoldsB153A(game, controllerId, effect, bindings) {
  if (effect.test === 'b153A-control-changed') {
    const id = bindings[effect.bind], pid = bindings[effect.playerBind];
    const hit = id && locateCardInGame(game, id);
    return !!hit && hit.zone === 'battlefield' && !!pid && (hit.card.controllerId || hit.player.playerId) === pid;
  }
  if (effect.test === 'b153A-flag') return !!bindings[effect.flag];
  if (effect.test === 'b153A-bound') return !!bindings[effect.bind] && !(Array.isArray(bindings[effect.bind]) && !bindings[effect.bind].length);   // an "up to one" target that was chosen
  if (effect.test === 'b153A-colorless-spent') {
    const o = stackOf(game, bindings.sourceId);
    if (o) return !!o.b153AcSpent;
    return !!locateCardInGame(game, bindings.sourceId)?.card?.b153AcSpent;
  }
  return undefined;
}

/** Effects. Returns true when handled. */
export function applyB153A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b153A-')) return false;
  if (k === 'b153A-exile-self-from-graveyard') {
    const hit = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return true; }
    applyFx([{ kind: 'move-zone', bind: 'sourceId', fromZone: 'graveyard', to: 'exile' }]);
    return true;
  }
  if (k === 'b153A-bind-lib') {
    // "that player": the player my creature just damaged (never me), else the opponent whose turn it is (Blightwing Bandit)
    const alive = id => (game.players || []).find(p => p.playerId === id && !p.eliminated && p.playerId !== controllerId);
    const ep = alive(bindings.eventPlayer) || alive(game.activePlayerId);
    bindings[effect.as] = ep ? ep.playerId : null;
    if (!ep) notes.push('There is no such player.');
    return true;
  }
  if (k === 'b153A-reveal-steal') {
    const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind] && !x.eliminated);
    if (!p) { notes.push('There is no such player.'); return true; }
    const lib = [...(p.deck?.remainingLibrary || [])], rest = [];
    let found = null;
    for (const c of lib) { if (cardFitsWords(definitionFor(game, c), effect.filter)) { found = c; break; } rest.push(c); }
    for (const c of rest) moveCard(game, c.instanceId, 'graveyard', { onEvent: emit });
    if (found) moveCard(game, found.instanceId, 'battlefield', { controllerId, tapped: !!effect.tapped, onEvent: emit });
    notes.push(`${p.displayName} reveals ${rest.length + (found ? 1 : 0)} card${rest.length + (found ? 1 : 0) === 1 ? '' : 's'}${found ? `; ${definitionFor(game, found)?.name || 'a card'} enters under your control${effect.tapped ? ' tapped' : ''}` : ' and has no such card'}, and the rest go to their graveyard.`);
    bindings.lastMoved = found ? [found.instanceId] : [];
    return true;
  }
  if (k === 'b153A-reveal-x-legendary') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const n = (me?.deck?.battlefield || []).filter(c => (c.controllerId || me.playerId) === controllerId && /\bLegendary\b/.test(definitionFor(game, c)?.typeLine || '') && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')).length;
    notes.push(`X is ${n} (legendary creatures you control).`);
    if (n > 0) applyFx([{ ...effect.inner, count: n }]);
    return true;
  }
  if (k === 'b153A-pay-energy-return') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    const me = (game.players || []).find(p => p.playerId === controllerId);
    if (!bindings[effect.payBind] || !hit || hit.zone !== 'graveyard' || !me) { notes.push('No card is returned.'); return true; }
    const d = definitionFor(game, hit.card), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    me.counters = me.counters || {};
    if (Number(me.counters.energy || 0) < mv) { notes.push(`Not enough energy to pay ${mv}.`); return true; }
    me.counters.energy = Number(me.counters.energy || 0) - mv;
    notes.push(`${me.displayName} pays ${mv} energy.`);
    applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield', tapped: false }]);
    return true;
  }
  if (k === 'b153A-attack-returned') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('Nothing entered attacking.'); return true; }
    enterAttackingB130C(game, controllerId, hit.card, bindings);
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} enters the battlefield tapped and attacking.`);
    return true;
  }
  if (k === 'b153A-stun-not-mine') {
    let n = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = typeof id === 'string' && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player.playerId) === controllerId) continue;
      hit.card.counters = hit.card.counters || {};
      hit.card.counters.stun = Number(hit.card.counters.stun || 0) + 1;
      n++;
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} got a stun counter.`);
    return true;
  }
  if (k === 'b153A-remember-commander-target') {
    // before the counter takes the spell off the stack: does it target a commander the player controls?
    const o = (game.stack || []).find(x => x.id === (bindings[effect.bind] || effect.stackId));
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const cmd = new Set((me?.commanders || []).map(c => c.cardId).filter(Boolean));
    const ids = new Set();
    for (const v of Object.values(o?.effectBindings || {})) for (const x of [].concat(v)) if (typeof x === 'string') ids.add(x);
    bindings.__b153AcmdTarget = (me?.deck?.battlefield || []).some(c => ids.has(c.instanceId) && cmd.has(c.definitionId) && (c.controllerId || me.playerId) === controllerId);
    return true;
  }
  return false;
}
