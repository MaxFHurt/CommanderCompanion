// Card rules batch 105 (agent C, seventh pass): by-hand cards from the popularity list. All code here; other files have only hook
// lines. Every reader matches its whole wording, so none can take over another card's line. Choices made as the spell or ability
// resolves are asked by gatherB215C (hooked in ops.js).
//  Command the Stage, Path of Mettle, Rhuk (Hexgold Nabber), Myth Realized, Unlucky Witness, Brad Boimler, Hulkling (Young
//  Avenger), Ancestral Knowledge, Lim-Dûl's Hex, Vengeful Strangler (with Strangling Grasp's upkeep), Metzali (Path of Mettle's back), Charisma, Witness the Future, Ego Drain, Runic Repetition, Melira (the Living Cure).
import { definitionFor, locateCardInGame, moveCard, copyableDef, applyEffects } from './effects.js';
import { attach } from '../game/attachments.js';
import { cardHasKeyword } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/[ \t]+/g, ' ').replace(/\u2019/g, "'").trim().replace(/\.(?=["']?$)/, '').toLowerCase();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const onField = (game, id) => { const h = id && locateCardInGame(game, id); return h?.zone === 'battlefield' ? h : null; };
const ctrlOf = h => h.card.controllerId || h.player.playerId;
const front = d => String(d?.typeLine || '').split('//')[0];
const allField = game => (game.players || []).flatMap(p => p.deck?.battlefield || []);
const isEquipment = (game, c) => /\bEquipment\b/.test(front(definitionFor(game, c)));

const PATH_ATTACK = 'Whenever you attack with at least two creatures that have first strike, double strike, vigilance, and/or haste';
const RHUK_TRIGGER = /^Whenever an equipped creature you control other than (?:Rhuk(?:, Hexgold Nabber)?|this creature) attacks or dies$/i;
const HULKLING = 'hulkling becomes a copy of up to one other target creature until end of turn, except his name is hulkling, young avenger, he\'s 4/4, and he has flying and this ability';
const MYTH = 'until end of turn, this enchantment becomes a monk avatar creature in addition to its other types and gains "this creature\'s power and toughness are each equal to the number of lore counters on it"';

/** Whole-text readers. Returns a compile result or null. */
export function wholeB215C(text, compileFn, sourceName = '') {
  const s = norm(text), name = String(sourceName || '');
  if (!s) return null;
  // Command the Stage: the intervening "if" about last turn.
  if (s === 'if an opponent was dealt noncombat damage last turn, return this card from your graveyard to your hand')
    return done([{ kind: 'condition', test: 'b215C-noncombat-last', iv: true, skip: 1 }, { kind: 'return-self-hand', fromGraveyard: true }]);
  // Ancestral Knowledge.
  if (s === 'look at the top ten cards of your library, then exile any number of them and put the rest back on top of your library in any order') {
    const r = compileFn('Look at the top ten cards of your library, then put them back in any order.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'dig' || r.requirements.length !== 1 || r.requirements[0].kind !== 'dig') return null;
    const picks = [{ min: 0, max: 10, filter: '', all: false, to: 'exile' }];
    return done([{ ...r.effects[0], picks }], [{ ...r.requirements[0], picks }]);
  }
  // Lim-Dûl's Hex.
  if (s === 'for each player, this enchantment deals 1 damage to that player unless they pay {b} or {3}')
    return done([{ kind: 'b215C-hex', bind: 'hexB215C' }]);
  // Command the Stage's spell: "each other Wizard token" leaves out the Cadet just made (it got a counter too).
  if (/^create a 2\/2 colorless wizard soldier creature token named cadet, then put a \+1\/\+1 counter on each other wizard token you control(?:\.?\nat the beginning of each upkeep, if an opponent was dealt noncombat damage last turn, return this card from your graveyard to your hand)?$/.test(s)) {
    const r = compileFn('Create a 2/2 colorless Wizard Soldier creature token named Cadet.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'create-token' && !r.requirements.length ? done([...r.effects, { kind: 'b215C-cadet' }]) : null;
  }
  // Path of Mettle.
  if (name.startsWith('Path of Mettle') && s === 'it deals 1 damage to each creature that doesn\'t have first strike, double strike, vigilance, or haste')
    return done([{ kind: 'damage-each', amount: 1, filter: 'creature|nokeyword:first strike|nokeyword:double strike|nokeyword:vigilance|nokeyword:haste', creatures: 'all', players: null, sourceName: 'Path of Mettle' }]);
  // Rhuk.
  if (name.startsWith('Rhuk') && s === 'you may attach all equipment attached to that creature to rhuk')
    return done([{ kind: 'condition', test: 'chosen', bind: 'mayB215C', skip: 1 }, { kind: 'b215C-take-equipment' }], [{ kind: 'yes-no', bind: 'mayB215C', label: 'Attach its Equipment to Rhuk?' }]);
  // Myth Realized.
  if (s === MYTH) return done([{ kind: 'b215C-myth' }]);
  // Brad Boimler.
  if (s === 'until end of turn, if one or more counters would be put on a permanent you control, that many plus one of each of those kinds of counters are put on that permanent instead')
    return done([{ kind: 'b215C-counter-plus' }]);
  // Unlucky Witness: one of the two, not both.
  if (s === 'exile the top two cards of your library. until your next end step, you may play one of those cards') {
    const r = compileFn('Exile the top two cards of your library. Until your next end step, you may play those cards.');
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'impulse' && !r.effects[0].noPermission && !r.requirements.length ? done([...r.effects, { kind: 'b215C-one-of' }]) : null;
  }
  // Hulkling.
  if (name === 'Hulkling, Young Avenger' && s === HULKLING)
    return done([{ kind: 'b215C-hulkling', bind: 'target0', optionalTarget: true }], [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one other target creature', optional: true, notSource: true }]);
  // Vengeful Strangler (back face Strangling Grasp).
  if (s === 'return it to the battlefield transformed under your control attached to target creature or planeswalker an opponent controls')
    return done([{ kind: 'b215C-return-aura', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature or planeswalker an opponent controls', label: 'target creature or planeswalker an opponent controls' }]);
  // Strangling Grasp (the back face's own trigger): the enchanted permanent's controller, not the player whose upkeep it is.
  if (s === 'enchanted permanent\'s controller sacrifices a nonland permanent of their choice, then that player loses 1 life')
    return done([{ kind: 'b215C-grasp', bind: 'graspB215C' }]);
  // Metzali, Tower of Triumph (Path of Mettle's back face).
  if (s === 'choose a creature at random that attacked this turn. destroy that creature')
    return done([{ kind: 'b215C-random-attacker' }]);
  // Charisma: "the other creature" is the one the enchanted creature damaged.
  if (s === 'gain control of the other creature for as long as this aura remains on the battlefield')
    return done([{ kind: 'b110-gain-control-while', bind: 'damagedB188C', mode: 'battlefield' }]);
  // Runic Repetition (the card is picked as it resolves: exiled cards do not move in between).
  if (s === 'return target exiled card with flashback you own to your hand')
    return done([{ kind: 'b215C-flashback-back', bind: 'runicB215C' }]);
  // Witness the Future: "You look at … , then put …" after the shuffle-in.
  { const m = String(text || '').match(/^(Target player shuffles up to four target cards from their graveyard into their library\. )You look at the top four cards of your library, then put (one of those cards into your hand and the rest on the bottom of your library in a random order\.)$/i);
    if (m) { const r = compileFn(`${m[1]}Look at the top four cards of your library. Put ${m[2]}`); return ok(r) ? r : null; } }
  return null;
}

/** Single sentences (effects.js compileSingleClauseRaw). */
export function compileMoreB215C(c) {
  if (norm(c) === 'if you don\'t control a faerie, exile a card from your hand') return done([{ kind: 'b215C-ego-exile', bind: 'egoB215C' }]);
  return null;
}

const controlsFaerie = (game, pid) => (game.players || []).some(p => (p.deck?.battlefield || []).some(c => (c.controllerId || p.playerId) === pid && (/\bFaerie\b/.test(front(definitionFor(game, c)).split('\u2014')[1] || '') || /(?:^|\n)Changeling\b/.test(String(definitionFor(game, c)?.oracleText || '')))));
const flashbackCard = (game, c) => /(?:^|\n)Flashback(?: |\u2014)/.test(String(definitionFor(game, c)?.oracleText || ''));

/** ops.js: the choices made as the spell resolves. */
export function gatherB215C(game, top, you, bindings, ask, pay) {
  for (const e of (top.effects || []).filter(x => typeof x?.kind === 'string' && x.kind.startsWith('b215C-'))) {
    const source = top.name || top.sourceName || 'Card';
    const opt = c => { const d = definitionFor(game, c); return { id: c.instanceId, label: d?.name || 'Card', sub: d?.typeLine || '', instanceId: c.instanceId, definitionId: c.definitionId }; };
    const choose = (key, prompt, cards) => ask(`b215C:${key}`, () => ({ playerId: you.playerId, cancellable: false, kind: 'choose-one', private: true, source, title: source, prompt, options: cards.map(opt) }));
    if (e.kind === 'b215C-hex') {
      const all = game.players || [], at = Math.max(0, all.findIndex(p => p.playerId === game.activePlayerId));
      const order = all.map((_, i) => all[(at + i) % all.length]).filter(p => p && !p.eliminated), paying = [];
      for (const p of order) {   // every player answers first; the mana is taken once all have
        const costs = ['{B}', '{3}'].filter(c => pay.plan(p, c).ok);
        const got = costs.length ? ask(`b215C:hex:${p.playerId}`, () => ({ playerId: p.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: `${p.displayName}: pay, or take 1 damage from ${source}.`, options: [...costs.map(c => ({ id: c, label: `Pay ${c}` })), { id: 'damage', label: 'Take 1 damage' }] })) : 'damage';
        if (costs.includes(got)) paying.push([p, got]);
      }
      for (const [p, cost] of paying) pay.commit(p, pay.plan(p, cost), `${p.displayName} pays ${cost} (${source}).`);
      bindings[e.bind] = order.filter(p => !paying.some(x => x[0] === p)).map(p => p.playerId);
    } else if (e.kind === 'b215C-grasp') {
      const host = onField(game, onField(game, bindings.sourceId)?.card.attachedTo);
      bindings[e.bind] = null;
      if (!host) continue;
      const who = (game.players || []).find(p => p.playerId === ctrlOf(host));
      const mine = allField(game).filter(c => (c.controllerId || '') === who.playerId && !/\bLand\b/.test(front(definitionFor(game, c)).split('\u2014')[0]));
      bindings[e.bind] = mine.length <= 1 ? mine[0]?.instanceId || null : ask('b215C:grasp', () => ({ playerId: who.playerId, cancellable: false, kind: 'choose-one', source, title: source, prompt: `${who.displayName}: sacrifice which nonland permanent?`, options: mine.map(opt) }));
    } else if (e.kind === 'b215C-ego-exile') {
      const hand = you.deck.hand || [];
      if (controlsFaerie(game, you.playerId) || !hand.length) { bindings[e.bind] = null; continue; }
      bindings[e.bind] = hand.length === 1 ? hand[0].instanceId : choose('ego', 'Exile which card from your hand?', hand);
    } else if (e.kind === 'b215C-flashback-back') {
      const rows = (game.players || []).flatMap(p => p.deck?.exile || []).filter(c => c.ownerId === you.playerId && !c.faceDown && !c.hiddenExile && flashbackCard(game, c));
      bindings[e.bind] = !rows.length ? null : rows.length === 1 ? rows[0].instanceId : choose('runic', 'Return which exiled card with flashback to your hand?', rows);
    }
  }
}

/** Effects made here (effects.js dispatches every kind that starts with "b215C-" to this function). */
export function applyB215C(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const nm = c => definitionFor(game, c)?.name || 'a card';
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  if (k === 'b215C-hex') {
    for (const id of bindings[effect.bind] || []) notes.push(...applyEffects(game, controllerId, [{ kind: 'damage', bind: 'hexPlayerB215C', amount: 1 }], { ...bindings, hexPlayerB215C: id, onEvent: emit, skipEffects: 0 }));
    return;
  }
  if (k === 'b215C-grasp') {
    const host = onField(game, onField(game, bindings.sourceId)?.card.attachedTo);
    if (!host) { notes.push('Nothing is enchanted.'); return; }
    const who = ctrlOf(host), h = onField(game, bindings[effect.bind]);
    if (h && ctrlOf(h) === who) { notes.push(`${nm(h.card)} is sacrificed.`); move(h.card.instanceId, 'graveyard', { moveReason: 'sacrifice' }); }
    notes.push(...applyEffects(game, controllerId, [{ kind: 'life', scope: 'you', deltaSign: -1, playerId: who, amount: 1 }], { ...bindings, onEvent: emit, skipEffects: 0 }));
    return;
  }
  if (k === 'b215C-random-attacker') {
    const pool = allField(game).filter(c => c.attackedTurn === game.turnNumber && /\bCreature\b/.test(front(definitionFor(game, c))));
    if (!pool.length) { notes.push('No creature attacked this turn.'); return; }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    notes.push(`${nm(pick)} is chosen at random.`, ...applyEffects(game, controllerId, [{ kind: 'destroy', bind: 'randomB215C' }], { ...bindings, randomB215C: pick.instanceId, onEvent: emit, skipEffects: 0 }));
    return;
  }
  if (k === 'b215C-cadet') {
    const made = new Set(bindings.lastCreated || []);
    const ids = allField(game).filter(c => (c.controllerId || '') === controllerId && c.token && !made.has(c.instanceId) && /\bWizard\b/.test(front(definitionFor(game, c)).split('\u2014')[1] || '')).map(c => c.instanceId);
    for (const id of ids) notes.push(...applyEffects(game, controllerId, [{ kind: 'counter', bind: 'cadetB215C', counter: '+1/+1', amount: 1 }], { ...bindings, cadetB215C: id, onEvent: emit, skipEffects: 0 }));
    return;
  }
  if (k === 'b215C-take-equipment') {
    const to = onField(game, bindings.sourceId);
    if (!to || !/\bCreature\b/.test(front(definitionFor(game, to.card)))) { notes.push('Rhuk is no longer a creature on the battlefield, so nothing is attached.'); return; }
    // The creature as it is now (an attack), or as it last was (it died).
    const host = onField(game, bindings.eventCard);
    const ids = host ? allField(game).filter(c => c.attachedTo === host.card.instanceId).map(c => c.instanceId) : (bindings.eventLast?.equipB215C || []);
    let n = 0;
    for (const id of ids) {
      const h = onField(game, id);
      if (!h || !isEquipment(game, h.card) || h.card.instanceId === to.card.instanceId) continue;
      if (!host && h.card.attachedTo && h.card.attachedTo !== bindings.eventCard) continue;   // moved on since
      attach(game, h.card.instanceId, to.card.instanceId);
      n++;
    }
    notes.push(n ? `${n} Equipment attach${n === 1 ? 'es' : ''} to ${nm(to.card)}.` : 'No Equipment is attached.');
    return;
  }
  if (k === 'b215C-myth') {
    const h = onField(game, bindings.sourceId);
    if (!h) { notes.push('It is no longer on the battlefield.'); return; }
    h.card.temporaryEffects = [...(h.card.temporaryEffects || []), { kind: 'animate', addTypes: ['Creature'], subtypes: ['Monk', 'Avatar'], ptCounterB215C: 'lore', expires: 'cleanup' }];
    notes.push(`${nm(h.card)} becomes a Monk Avatar creature until end of turn; its power and toughness are its lore counters.`);
    return;
  }
  if (k === 'b215C-counter-plus') {
    game.counterPlusB215C = [...(game.counterPlusB215C || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, playerId: controllerId }];
    notes.push('Until end of turn, one more counter of each kind is put on permanents you control.');
    return;
  }
  if (k === 'b215C-one-of') {
    const group = `b215C-${bindings.sourceId}-${game.turnNumber}-${Math.random().toString(36).slice(2, 8)}`;
    for (const id of bindings.lastMoved || []) { const h = locateCardInGame(game, id); if (h?.zone === 'exile' && h.card.playPermission) h.card.playPermission.groupB181B = group; }
    notes.push('Only one of them may be played.');
    return;
  }
  if (k === 'b215C-hulkling') {
    const on = onField(game, bindings.sourceId), from = onField(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!on || !from || from.card === on.card) { notes.push('Nothing is copied.'); return; }
    const own = definitionFor(game, on.card), base = copyableDef(game, from.card);
    const line = String(own?.oracleText || '').split('\n').find(l => /^Whenever you cast a noncreature spell, Hulkling becomes a copy/.test(l));
    const keywords = [...(base.keywords || [])];
    if (!keywords.some(x => /^flying$/i.test(x))) keywords.push('Flying');
    const oracleText = [/(?:^|\n)Flying\b/.test(base.oracleText || '') ? '' : 'Flying', base.oracleText, line].filter(Boolean).join('\n');
    on.card.copyDef = { ...base, definitionId: on.card.definitionId, name: 'Hulkling, Young Avenger', power: '4', toughness: '4', keywords, oracleText };
    on.card.copyUntilTurn = game.turnNumber;
    notes.push(`Hulkling becomes a copy of ${base.name} until end of turn.`);
    return;
  }
  if (k === 'b215C-return-aura') {
    const self = locateCardInGame(game, bindings.sourceId), host = onField(game, bindings[effect.bind]);
    if (!self || self.zone !== 'graveyard') { notes.push('The card is no longer in the graveyard.'); return; }
    if (!host || ctrlOf(host) === controllerId || !/\b(?:Creature|Planeswalker)\b/.test(front(definitionFor(game, host.card)))) { notes.push('There is nothing to attach it to, so it stays in the graveyard.'); return; }
    self.card.activeFaceIndex = 1;
    const moved = move(self.card.instanceId, 'battlefield', { controllerId });
    const card = moved?.card || self.card;
    card.activeFaceIndex = 1;
    attach(game, card.instanceId, host.card.instanceId);
    notes.push(`${nm(card)} returns to the battlefield attached to ${nm(host.card)}.`);
    return;
  }
  if (k === 'b215C-flashback-back') {
    const h = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'exile' || h.card.ownerId !== controllerId) { notes.push('No exiled card with flashback comes back.'); return; }
    notes.push(`${nm(h.card)} returns to ${me?.displayName || 'your'}'s hand.`);
    move(h.card.instanceId, 'hand');
    return;
  }
  if (k === 'b215C-ego-exile') {
    const h = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    if (!h || h.zone !== 'hand') return;
    notes.push(`${me?.displayName || 'You'} exile${me ? 's' : ''} ${nm(h.card)} from their hand.`);
    move(h.card.instanceId, 'exile');
  }
}

// --- hooks ----------------------------------------------------------------

/** effects.js moveCard (last-known information): the Equipment attached to the permanent as it leaves. */
export function equipmentOnB215C(game, id) { return allField(game).filter(c => c.attachedTo === id && isEquipment(game, c)).map(c => c.instanceId); }

/** triggers.js queueTriggers: players dealt noncombat damage, by turn (this one and the last). */
export function noteB215C(game, event) {
  if (event?.type !== 'damage-player' || event.combat || !(Number(event.amount || 0) > 0) || !event.playerId) return;
  const turn = Number(game.turnNumber || 0);
  const kept = (game.noncombatB215C || []).filter(x => x.turn >= turn - 1);
  game.noncombatB215C = kept.some(x => x.turn === turn && x.playerId === event.playerId) ? kept : [...kept, { turn, playerId: event.playerId }];
}

/** effects.js conditionHolds. */
export function conditionHoldsB215C(game, controllerId, effect) {
  if (effect?.test !== 'b215C-noncombat-last') return undefined;
  return (game.noncombatB215C || []).some(x => x.turn === Number(game.turnNumber || 0) - 1 && x.playerId !== controllerId);
}

export const triggerKnownB215C = t => String(t || '') === PATH_ATTACK || RHUK_TRIGGER.test(String(t || ''));

/** triggers.js triggerMatches. */
export function triggerMatchB215C(game, row, t, event) {
  if (t === PATH_ATTACK) {
    if (event.type !== 'attackers-declared' || event.controllerId !== row.player.playerId) return false;
    const n = (event.attackers || []).filter(id => { const h = onField(game, id); return h && ['first strike', 'double strike', 'vigilance', 'haste'].some(w => cardHasKeyword(h.card, definitionFor(game, h.card), w, game)); }).length;
    return n >= 2;
  }
  if (RHUK_TRIGGER.test(t)) {
    if (event.sourceId === row.card.instanceId || event.controllerId !== row.player.playerId) return false;
    if (event.type === 'attacks') return equipmentOnB215C(game, event.sourceId).length > 0;
    if (event.type === 'dies') return /\bCreature\b/.test(String(event.typeLine || '').split('//')[0]) && (event.last?.equipB215C || []).length > 0;
    return false;
  }
  return undefined;
}

/** replacements.js counterCount: Brad Boimler's extra counter(s). */
export function counterPlusB215C(game, controllerId) {
  return (game.counterPlusB215C || []).filter(x => x.turn === game.turnNumber && x.playerId === controllerId).length;
}

/** Every place a player gets poison counters: Melira, the Living Cure. Returns how many are really put on that player. */
export function poisonGainB215C(game, player, amount) {
  if (!player || !(amount > 0)) return amount;
  if (player.poisonCapB215C === game.turnNumber) return 0;
  const melira = (player.deck?.battlefield || []).some(c => (c.controllerId || player.playerId) === player.playerId && !c.phasedOut && /If you would get one or more poison counters, instead you get one poison counter and you can't get additional poison counters this turn/i.test(String(definitionFor(game, c)?.oracleText || '').replace(/\u2019/g, "'")));
  if (!melira) return amount;
  player.poisonCapB215C = game.turnNumber;
  return 1;
}
