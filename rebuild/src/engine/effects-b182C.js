// Card rules batch 72 (agent C): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
// Choices made as the ability resolves (after "unless … pays" / "you may pay" is answered) are asked by gatherB182C (ops.js).
import { definitionFor, locateCardInGame, moveCard, exiledWith } from './effects.js';
import { canTarget } from '../game/requirements.js';
import { attach } from '../game/attachments.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(String(d?.typeLine || '').split('\u2014')[0]);
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const perOpp = label => [{ kind: 'per-opponent-up-to-one', bind: 'perOppB182C', filter: 'creature', label }];

/** Whole-text reader: returns a compiled result or null. */
export function wholeB182C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const front = String(sourceName || '').split(' // ')[0];
  const isSelf = w => /^(?:this creature|this artifact|this enchantment|this permanent|him|her|it)$/i.test(w) || w.toLowerCase() === front.toLowerCase() || w.toLowerCase() === front.split(',')[0].toLowerCase();
  let m;

  // Don't Make a Sound
  if ((m = s.match(/^(counter target spell unless its controller pays \{\d+\})\. if they do, surveil (\d+)$/i))) {
    const a = c(`${m[1]}.`), b = c(`Surveil ${m[2]}.`);
    if (!ok(a) || !ok(b) || a.effects[0].kind !== 'unless-pays' || b.requirements.length !== 1) return null;
    return done([...a.effects, { kind: 'b182C-if-paid', effects: b.effects, ask: b.requirements }], a.requirements);
  }
  // Nicol Bolas, Planeswalker (-9)
  if ((m = s.match(/^(.+?) deals 7 damage to target player or planeswalker\. that player or that planeswalker's controller discards seven cards, then sacrifices seven permanents of their choice$/i)) && /nicol bolas/i.test(m[1])) {
    const a = c(`${m[1]} deals 7 damage to target player or planeswalker.`);
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'damage' || a.requirements.length !== 1) return null;
    return done([...a.effects, { kind: 'b182C-bolas', bind: a.effects[0].bind, n: 7 }], a.requirements);
  }
  // Havoc Eater
  if (/^for each opponent, goad up to one target creature that opponent controls\. put x \+1\/\+1 counters on this creature, where x is the total power of creatures goaded this way$/i.test(s))
    return done([{ kind: 'b182C-havoc', bind: 'perOppB182C' }], perOpp('Goad up to one creature of each opponent'));
  // Mass Mutiny
  if (/^for each opponent, gain control of up to one target creature that player controls until end of turn\. untap those creatures\. they gain haste until end of turn$/i.test(s))
    return done([{ kind: 'b182C-mutiny', bind: 'perOppB182C' }], perOpp('Up to one creature of each opponent'));
  // Elminster's Simulacrum
  if (/^for each opponent, you create a token that's a copy of up to one target creature that player controls$/i.test(s))
    return done([{ kind: 'b182C-simulacrum', bind: 'perOppB182C' }], perOpp('Copy up to one creature of each opponent'));
  // Raiyuu, Storm's Edge
  if (/^untap it\. if it's the first combat phase of the turn, there is an additional combat phase after this phase$/i.test(s)) {
    const a = c('Untap it. After this phase, there is an additional combat phase.');
    if (!ok(a) || a.effects.length !== 2 || a.effects[1].kind !== 'extra-combat') return null;
    return done([a.effects[0], { kind: 'condition', test: 'b114-first-combat', skip: 1 }, a.effects[1]]);
  }
  // Aquitect's Will
  if (/^put a flood counter on target land\. that land is an island in addition to its other types for as long as it has a flood counter on it\. if you control a merfolk, draw a card$/i.test(s)) {
    const a = c('Put a flood counter on target land. If you control a Merfolk, draw a card.');
    if (!ok(a) || a.effects[0]?.kind !== 'counter' || a.requirements.length !== 1) return null;
    return done([a.effects[0], { kind: 'b182C-flood', bind: a.effects[0].bind }, ...a.effects.slice(1)], a.requirements);
  }
  // Colfenor's Urn
  if (/^if three or more cards have been exiled with this artifact, sacrifice it\. if you do, return those cards to the battlefield under their owner's control$/i.test(s))
    return done([{ kind: 'b182C-urn', n: 3 }]);
  // Sigarda's Splendor
  if (/^draw a card if your life total is greater than or equal to the last noted life total for this enchantment\. then note your life total$/i.test(s))
    return done([{ kind: 'b182C-splendor' }]);
  // Wolverine, Best There Is
  if ((m = s.match(/^if (.+?) dealt damage to another creature this turn, put a \+1\/\+1 counter on (?:him|it|this creature)$/i)) && isSelf(m[1]))
    return done([{ kind: 'b182C-wolverine' }]);
  // Mr. Foxglove
  if (/^draw cards equal to the number of cards in defending player's hand minus the number of cards in your hand\. if you didn't draw cards this way, you may put a creature card from your hand onto the battlefield$/i.test(s))
    return done([{ kind: 'b182C-foxglove', bind: 'foxB182C' }]);
  // Exocrine
  if (/^it deals x damage to each player and each other creature$/i.test(s) && /exocrine/i.test(front))
    return done([{ kind: 'b101-damage-others', amount: 'X', players: 'all', sourceName }], [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }]);
  // Starving Revenant
  if (/^surveil 2\. then for each card you put on top of your library, you draw a card and you lose 3 life$/i.test(s)) {
    const a = c('Surveil 2.');
    if (!ok(a) || a.effects.length !== 1 || a.requirements.length !== 1) return null;
    return done([a.effects[0], { kind: 'b182C-revenant', bind: a.effects[0].bind, per: 3 }], a.requirements);
  }
  // Paradoxical Outcome
  if (/^return any number of target nonland, nontoken permanents you control to their owners' hands\. draw a card for each card returned to your hand this way$/i.test(s))
    return done([{ kind: 'b182C-outcome', bind: 'multiB182C' }], [{ kind: 'multi-target', bind: 'multiB182C', scope: 'target nontoken nonland permanent you control', min: 0, max: 99, label: 'Return any number of your nonland, nontoken permanents' }]);
  // Shakedown Heavy
  if (/^defending player may have you draw a card\. if they do, untap this creature and remove it from combat$/i.test(s))
    return done([{ kind: 'b182C-shakedown', bind: 'shakeB182C' }]);
  // Pia's Revolution
  if (/^return that card to your hand unless target opponent has this enchantment deal 3 damage to them$/i.test(s))
    return done([{ kind: 'b182C-pia', bind: 'piaB182C', playerBind: 'player0', n: 3 }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  // Archangel Avacyn
  if ((m = s.match(/^transform (.+?) at the beginning of the next upkeep$/i)) && /archangel avacyn/i.test(front) && isSelf(m[1]))
    return done([{ kind: 'delay', when: { event: 'upkeep', whose: 'any' }, effects: [{ kind: 'b181C-transform-front' }], requirements: [] }]);
  // Fangorn, Tree Shepherd ("that much" is the number of attacking Treefolk)
  if (/^add twice that much \{g\}$/i.test(s))
    return done([{ kind: 'b182C-twice-mana', color: 'G' }]);
  // Plasm Capture
  if (/^counter target spell\. at the beginning of your next first main phase, add x mana in any combination of colors, where x is that spell's mana value$/i.test(s)) {
    const a = c('Counter target spell.');
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'counter-spell') return null;
    return done([{ kind: 'b182C-plasm', bind: a.effects[0].bind, counter: a.effects[0] }], a.requirements);
  }
  // Assaultron Dominator
  if (/^(?:you may )?pay \{e\}\. if you do, put your choice of a \+1\/\+1, first strike, or trample counter on that creature$/i.test(s))
    return done([{ kind: 'may-pay', cost: '', lifeCost: 0, energy: 1, skip: 1 }, { kind: 'b182C-counter-choice', bind: 'counterB182C', options: ['+1/+1', 'first strike', 'trample'] }]);
  // Canoptek Wraith
  if (/^(?:you may )?pay \{3\} and sacrifice it\. if you do, choose a land you control\. then search your library for up to two basic land cards which have the same name as the chosen land, put them onto the battlefield tapped, then shuffle$/i.test(s))
    return done([{ kind: 'may-pay', cost: '{3}', lifeCost: 0, skip: 1 }, { kind: 'b182C-wraith', bind: 'wraithB182C' }]);
  // Armory Automaton
  if (/^(?:you may )?attach any number of target equipment to it$/i.test(s) && /armory automaton/i.test(front))
    return done([{ kind: 'b182C-armory', bind: 'multiB182C' }], [{ kind: 'multi-target', bind: 'multiB182C', scope: 'target equipment', min: 0, max: 99, label: 'Attach any number of Equipment' }]);
  return null;
}

/** ops.js: asks made as the ability resolves. `gather` is gatherRequirements bound to the resolving player. */
export function gatherB182C(game, top, player, bindings, ask, gather) {
  const name = definitionFor(game, top.card || { definitionId: top.sourceDefinitionId })?.name || 'Effect';
  const base = { playerId: player.playerId, source: name, cancellable: false };
  const card = (c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub: sub || definitionFor(game, c)?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId });
  for (const e of top.effects || []) {
    if (e.kind === 'b182C-if-paid' && bindings.unlessPaid) gather(e.ask);
    else if (e.kind === 'b182C-bolas') {
      const id = bindings[e.bind], who = playerOf(game, id) ? id : (onField(game, id)?.player.playerId || null);
      bindings.b182Cvictim = who;
      if (who) gather([{ kind: 'discard-cards', bind: 'b182Cdisc', playerBind: 'b182Cvictim', scope: 'target', amount: e.n },
        { kind: 'card-selection', bind: 'b182Csac', playerBind: 'b182Cvictim', scope: 'target', filter: 'permanent', amount: e.n, label: 'sacrifice' }]);
    } else if (e.kind === 'b182C-foxglove') {
      const d = playerOf(game, bindings.defendingPlayer), diff = d ? d.deck.hand.length - player.deck.hand.length : null;
      bindings[e.bind] = { diff, pick: null };
      if (diff === null || diff > 0) continue;
      const rows = player.deck.hand.filter(c => isType(definitionFor(game, c), 'Creature')).map(c => card(c));
      if (rows.length) bindings[e.bind].pick = ask('b182C:fox', () => ({ ...base, private: true, kind: 'choose-one', title: `${name} \u2014 put a creature`, prompt: 'You may put a creature card from your hand onto the battlefield.', options: rows, allowNone: true, noneLabel: 'Put nothing' }));
    } else if (e.kind === 'b182C-shakedown') {
      const d = playerOf(game, bindings.defendingPlayer);
      bindings[e.bind] = !!d && !d.eliminated && ask('b182C:shake', () => ({ ...base, playerId: d.playerId, kind: 'confirm', title: `${name} \u2014 ${d.displayName}`, prompt: `${d.displayName}: have ${player.displayName} draw a card? If you do, the attacker is untapped and removed from combat.`, yesLabel: 'They draw', noLabel: 'No' })) === true;
    } else if (e.kind === 'b182C-pia') {
      const o = playerOf(game, bindings[e.playerBind]);
      bindings[e.bind] = !!o && !o.eliminated && ask('b182C:pia', () => ({ ...base, playerId: o.playerId, kind: 'confirm', title: `${name} \u2014 ${o.displayName}`, prompt: `${o.displayName}: take ${e.n} damage? If you don't, ${player.displayName} gets the artifact card back.`, yesLabel: `Take ${e.n} damage`, noLabel: 'No' })) === true;
    } else if (e.kind === 'b182C-counter-choice' && bindings.mayPaid) {
      bindings[e.bind] = ask('b182C:counter', () => ({ ...base, kind: 'choose-one', title: `${name} \u2014 counter`, prompt: 'Which counter?', options: e.options.map(o => ({ id: o, label: o })) }));
    } else if (e.kind === 'b182C-wraith' && bindings.mayPaid && onField(game, bindings.sourceId)) {
      const lands = (player.deck.battlefield || []).filter(c => isType(definitionFor(game, c), 'Land')).map(c => card(c));
      const land = lands.length ? ask('b182C:land', () => ({ ...base, kind: 'choose-one', title: `${name} \u2014 choose a land`, prompt: 'Choose a land you control.', options: lands })) : null;
      const want = land ? nameOf(game, locateCardInGame(game, land).card) : null;
      const rows = player.deck.remainingLibrary.filter(c => { const d = definitionFor(game, c); return d?.name === want && /\bBasic\b/.test(d?.typeLine || '') && isType(d, 'Land'); }).map(c => card(c));
      const picks = !land ? [] : ask('b182C:search', () => ({ ...base, private: true, searchable: true, kind: 'choose-many', title: `${name} \u2014 search your library`, prompt: rows.length ? `Put up to two basic lands named ${want} onto the battlefield tapped. Your library is shuffled after.` : 'No basic land with that name. Your library is shuffled.', options: rows, min: 0, max: Math.min(2, rows.length) }));
      bindings[e.bind] = picks || [];
    } else if (e.kind === 'b182C-add-any') {
      const names = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
      bindings.b182Cmana = Array.from({ length: e.amount }, (_, i) => ask(`b182C:mana${i}`, () => ({ ...base, kind: 'choose-one', title: `${name} \u2014 mana ${i + 1} of ${e.amount}`, prompt: 'Which color?', options: Object.entries(names).map(([id, label]) => ({ id, label, mana: id })) })));
    }
  }
}

const picked = raw => (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.entries(raw) : []).filter(([, id]) => id && id !== 'none');

export function applyB182C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId), source = () => onField(game, bindings.sourceId);
  const move = (id, to, opts = {}) => moveCard(game, id, to, { onEvent: emit, ...opts });
  // each chosen creature is checked again: still that player's, still a creature, still targetable
  const legalPicks = () => picked(bindings[effect.bind]).filter(([pid, id]) => {
    const h = onField(game, id);
    return h && h.player.playerId === pid && isType(definitionFor(game, h.card), 'Creature') && canTarget(game, h.card, me, null);
  }).map(([, id]) => id);

  if (k === 'b182C-if-paid') { if (bindings.unlessPaid) run(effect.effects); return true; }
  if (k === 'b182C-bolas') {
    const who = bindings.b182Cvictim; if (!who) return true;
    for (const id of [].concat(bindings.b182Cdisc || [])) if (locateCardInGame(game, id)?.zone === 'hand') { move(id, 'graveyard'); emit({ type: 'discard', playerId: who, controllerId: who, sourceId: id, definitionId: locateCardInGame(game, id)?.card.definitionId, amount: 1 }); }
    for (const id of [].concat(bindings.b182Csac || [])) if (onField(game, id)) move(id, 'graveyard', { moveReason: 'sacrifice' });
    return true;
  }
  if (k === 'b182C-havoc') {
    const ids = legalPicks();
    let total = 0;
    for (const id of ids) { run([{ kind: 'goad', bind: 'b182Cg' }], { b182Cg: id }); const h = onField(game, id); total += Number(effectivePower(h.card, definitionFor(game, h.card), game)) || 0; }
    if (total > 0 && source()) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: total }]);
    return true;
  }
  if (k === 'b182C-mutiny') {
    for (const id of legalPicks()) run([{ kind: 'gain-control', bind: 'b182Cm', untilEndOfTurn: true, untap: true, haste: true }], { b182Cm: id });
    return true;
  }
  if (k === 'b182C-simulacrum') {
    for (const id of legalPicks()) run([{ kind: 'copy-token', bind: 'b182Cs' }], { b182Cs: id });
    return true;
  }
  if (k === 'b182C-flood') { const h = onField(game, bindings[effect.bind]); if (h) h.card.b182Cflood = true; return true; }
  if (k === 'b182C-urn') {
    const h = source();
    const ids = h ? exiledWith(game, bindings.sourceId).map(c => c.instanceId) : [];
    if (ids.length < effect.n) return true;
    run([{ kind: 'sacrifice', bind: 'sourceId' }]);
    if (!source()) run([{ kind: 'return-ids', ids, yours: false, tapped: false }]);
    return true;
  }
  if (k === 'b182C-splendor') {
    const card = bindings.sourceId ? locateCardInGame(game, bindings.sourceId)?.card : null;
    if (!card || !me) return true;
    if (card.b182Cnoted != null && Number(me.life) >= card.b182Cnoted) run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    card.b182Cnoted = Number(me.life);
    notes.push(`${nameOf(game, card)} notes ${me.life} life.`);
    return true;
  }
  if (k === 'b182C-wolverine') {
    const log = game.b120Damage?.turn === game.turnNumber ? game.b120Damage.by : {};
    const hit = Object.entries(log).some(([victim, by]) => victim !== bindings.sourceId && by.includes(bindings.sourceId));
    if (hit && source()) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }]);
    return true;
  }
  if (k === 'b182C-foxglove') {
    const v = bindings[effect.bind] || {};
    if (v.diff > 0) run([{ kind: 'draw', scope: 'you', amount: v.diff }]);
    else if (v.pick && v.pick !== 'none' && locateCardInGame(game, v.pick)?.zone === 'hand') {
      move(v.pick, 'battlefield', { controllerId });
      const c = locateCardInGame(game, v.pick).card;
      emit({ type: 'enters-battlefield', sourceId: c.instanceId, definitionId: c.definitionId, controllerId, ownerId: c.ownerId, typeLine: definitionFor(game, c)?.typeLine || '' });
    }
    return true;
  }
  if (k === 'b182C-revenant') {
    const d = bindings[effect.bind];
    const n = Array.isArray(d?.top) ? d.top.length : 0;
    // one draw and one loss of 3 for each card kept on top
    for (let i = 0; i < n; i++) run([{ kind: 'draw', scope: 'you', amount: 1 }, { kind: 'life', scope: 'you', amount: effect.per, deltaSign: -1 }]);
    return true;
  }
  if (k === 'b182C-outcome') {
    let back = 0;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (!h || h.player.playerId !== controllerId || h.card.token || isType(definitionFor(game, h.card), 'Land')) continue;
      const mine = h.card.ownerId === controllerId;
      move(id, 'hand');
      if (mine && locateCardInGame(game, id)?.zone === 'hand') back++;
    }
    if (back) run([{ kind: 'draw', scope: 'you', amount: back }]);
    return true;
  }
  if (k === 'b182C-shakedown') {
    if (!bindings[effect.bind]) return true;
    run([{ kind: 'draw', scope: 'you', amount: 1 }]);
    if (source()) run([{ kind: 'untap', bind: 'sourceId' }, { kind: 'remove-from-combat', bind: 'sourceId', untap: false }]);
    return true;
  }
  if (k === 'b182C-pia') {
    if (bindings[effect.bind]) run([{ kind: 'damage', amount: effect.n, bind: effect.playerBind, sourceName: "Pia's Revolution" }]);
    else if (locateCardInGame(game, bindings.eventCard)?.zone === 'graveyard') move(bindings.eventCard, 'hand');
    return true;
  }
  if (k === 'b182C-twice-mana') {
    const n = 2 * Math.max(0, Number(bindings.eventAmount || 0));
    if (n) run([{ kind: 'add-mana', amount: n, color: effect.color }]);
    return true;
  }
  if (k === 'b182C-plasm') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!obj) return true;
    const d = definitionFor(game, obj.card || { definitionId: obj.sourceDefinitionId });
    const xs = (String(d?.manaCost || '').match(/\{X\}/g) || []).length;
    const mv = Number(d?.manaValue ?? d?.cmc ?? 0) + xs * Number(obj.effectBindings?.X || 0);
    run([effect.counter]);
    if (mv > 0) {
      // your own untap, upkeep or draw step: this turn's first main phase is still to come
      const soon = game.activePlayerId === controllerId && ['untap', 'upkeep', 'draw', 'beginning'].includes(game.phase);
      game.delayedTriggers = [...(game.delayedTriggers || []), { id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, when: { event: 'precombat-main-start', whose: 'owner', afterTurn: soon ? game.turnNumber - 1 : game.turnNumber }, effects: [{ kind: 'b182C-add-any', amount: mv }], requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: locateCardInGame(game, bindings.sourceId)?.card?.definitionId || null, sourceName: 'Plasm Capture' }];
    }
    return true;
  }
  if (k === 'b182C-add-any') {
    for (const color of bindings.b182Cmana || []) run([{ kind: 'add-mana', amount: 1, color }]);
    return true;
  }
  if (k === 'b182C-counter-choice') {
    const counter = bindings[effect.bind];
    if (counter && onField(game, bindings.eventCard)) run([{ kind: 'counter', bind: 'eventCard', counter, amount: 1 }]);
    return true;
  }
  if (k === 'b182C-wraith') {
    if (!source()) { bindings.__notDone = true; return true; }
    move(bindings.sourceId, 'graveyard', { moveReason: 'sacrifice' });
    for (const id of bindings[effect.bind] || []) {
      if (locateCardInGame(game, id)?.zone !== 'remainingLibrary') continue;
      move(id, 'battlefield', { controllerId, tapped: true });
      const c = locateCardInGame(game, id).card;
      emit({ type: 'enters-battlefield', sourceId: id, definitionId: c.definitionId, controllerId, ownerId: c.ownerId, typeLine: definitionFor(game, c)?.typeLine || '' });
    }
    shuffleLibrary(me.deck);
    emit({ type: 'library-searched', playerId: controllerId, controllerId });
    return true;
  }
  if (k === 'b182C-armory') {
    const host = source();
    if (!host || !isType(definitionFor(game, host.card), 'Creature')) return true;
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const h = onField(game, id);
      if (h && /\bEquipment\b/.test(definitionFor(game, h.card)?.typeLine || '') && canTarget(game, h.card, me, host.card) && h.card.attachedTo !== host.card.instanceId) attach(game, id, host.card.instanceId);
    }
    return true;
  }
  return false;
}
