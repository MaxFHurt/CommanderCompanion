// Phase 14 batch 68 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Hisoka, Minamo Sensei: "Counter target spell if it has the same mana value as the discarded card." (the cost's discarded card: bindings.costManaValue)
//  - Rise // Fall: "Return target creature card from a graveyard and target creature on the battlefield to their owners' hands."
//    and "Target player reveals two cards at random from their hand, then discards each nonland card revealed this way."
//  - Reign of Chaos: "Destroy target Plains and target white creature." (two separate targets; each mode is its own pair)
//  - Quicksmith Rebel: 'Target artifact you control gains "{T}: This artifact deals 2 damage to any target" for as long as you control this creature.'
//    (the grant is tagged whileSource: combat.js pruneWhileSourceB135A removes it when the source leaves or changes controller)
//  - Insubordination: "At the beginning of the end step of enchanted creature's controller, this Aura deals 2 damage to that player unless that creature attacked this turn."
//  - Thirsting Axe: "At the beginning of your end step, if equipped creature didn't deal combat damage to a creature this turn, sacrifice it." (noteB178A, called from triggers.js,
//    records which creatures dealt combat damage to a CREATURE this turn: combat-damage-creature events whose target is a creature, not a planeswalker or battle)
//  - Doorman: "Until end of turn, target creature can't be blocked by creatures with power 2 or less and/or Walls." (two combat restrictions on the one target)
//  - Goblin Kites: "Target creature you control with toughness 2 or less gains flying until end of turn. Flip a coin at the beginning of the next end step. If you lose the flip, sacrifice that creature."
//  - Tyrannize: "Target player discards their hand unless they pay 7 life." (the unless-pays effect with a life price; ops.js asks the target player)
//  - Harvest Wurm: "Sacrifice it unless you return a basic land card from your graveyard to your hand." (an optional graveyard pick; none returned = sacrifice)
//  - Friendly Fire: "Target creature's controller reveals a card at random from their hand. Friendly Fire deals damage to that creature and that player equal to the revealed card's mana value."
//  - Agonizing Memories: "Look at target player's hand and choose two cards from it. Put them on top of that player's library in any order." (hand-pick, then the caster orders them: gatherB178A)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|artifact|enchantment)|test card)$/i.test(name) || name === full || name === short); };
const mvOfCard = (game, card) => { const d = definitionFor(game, card); return Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0)); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB178A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Hisoka: the mana value of the target spell (an {X} spell counts X as chosen) must equal that of the card discarded as the cost ----
  if (/^counter target spell if it has the same mana value as the discarded card$/i.test(s)) {
    const r = c('Counter target spell.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'counter-spell' || r.requirements.length !== 1 || q.kind !== 'stack-target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b178A-counter-same-mv', bind: e.bind }], r.requirements);
  }

  // ---- Rise: a graveyard pick (any graveyard) and a battlefield target, each returned to its OWNER's hand ----
  if (/^return target creature card from a graveyard and target creature on the battlefield to their owners' hands$/i.test(s)) {
    const a = c("Return target creature card from a graveyard to its owner's hand.");
    const b = c("Return target creature to its owner's hand.");
    const ea = a?.effects?.[0], qa = a?.requirements?.[0], eb = b?.effects?.[0], qb = b?.requirements?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || ea.kind !== 'return-from-graveyard' || ea.to !== 'hand' || a.requirements.length !== 1 || qa.kind !== 'graveyard-target' || qa.bind !== ea.bind) return null;
    if (eb.kind !== 'bounce' || b.requirements.length !== 1 || qb.kind !== 'target' || qb.bind !== eb.bind || qa.bind === qb.bind) return null;
    return done([ea, eb], [qa, qb]);
  }

  // ---- Fall: two cards at random from the target player's hand are revealed; each nonland one is discarded ----
  if (/^target player reveals two cards at random from their hand, then discards each nonland card revealed this way$/i.test(s)) {
    const r = c('Target player discards a card at random.');
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b101-discard-random' || r.requirements.length !== 1 || q.kind !== 'player' || r.effects[0].forPlayerBind !== q.bind) return null;
    return done([{ kind: 'b178A-reveal-discard-nonland', playerBind: q.bind, count: 2 }], r.requirements);
  }

  // ---- Reign of Chaos: "Destroy target Plains and target white creature." (two targets, one of each; the colour belongs to the creature) ----
  if ((m = s.match(/^destroy target (plains|island|swamp|mountain|forest) and target (white|blue|black|red|green) creature$/i))) {
    const a = c(`Destroy target ${m[1]}.`), b = c(`Destroy target ${m[2]} creature.`);
    const ea = a?.effects?.[0], qa = a?.requirements?.[0], eb = b?.effects?.[0], qb = b?.requirements?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || ea.kind !== 'destroy' || eb.kind !== 'destroy' || a.requirements.length !== 1 || b.requirements.length !== 1 || qa.kind !== 'target' || qb.kind !== 'target' || qa.bind !== ea.bind || qb.bind !== eb.bind) return null;
    const bind = 'targetB178A';
    return done([ea, { ...eb, bind }], [qa, { ...qb, bind }]);
  }

  // ---- Quicksmith Rebel: a quoted activated ability for as long as you control the source ----
  if ((m = s.match(/^target artifact you control gains "(\{T\}: This artifact deals (\d+) damage to any target)" for as long as you control (this creature|[^"]+)$/i)) && isSelf(m[3], sourceName)) {
    const a = c('Destroy target artifact you control.');
    const e = a?.effects?.[0], q = a?.requirements?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'destroy' || a.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b178A-grant-while', bind: e.bind, text: m[1] }], a.requirements);
  }

  // ---- Insubordination: damage to the enchanted creature's controller (the end step's player) unless that creature attacked this turn ----
  if ((m = s.match(/^(this aura|[^.]+?) deals (\d+) damage to that player unless that creature attacked this turn$/i)) && isSelf(m[1].replace(/^this aura$/i, 'this permanent'), sourceName)) {
    const r = c(`This Aura deals ${m[2]} damage to that player.`);
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'damage' || e.bind !== 'eventPlayer' || r.requirements.length) return null;
    return done([{ kind: 'b178A-unless-host-attacked', effects: r.effects }]);
  }

  // ---- Thirsting Axe: "if equipped creature didn't deal combat damage to a creature this turn, sacrifice it" ----
  if (/^(?:if )?equipped creature didn't deal combat damage to a creature this turn, sacrifice it$/i.test(s))
    return done([{ kind: 'b178A-sacrifice-equipped-undealt' }]);

  // ---- Doorman: both limits apply to the one target ----
  if ((m = s.match(/^until end of turn, target creature can't be blocked by creatures with power (\d+) or less and\/or walls$/i))) {
    const a = c(`Target creature can't be blocked by creatures with power ${m[1]} or less this turn.`), b = c("Target creature can't be blocked by Walls this turn.");
    const ea = a?.effects?.[0], eb = b?.effects?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || ea.kind !== 'combat-restriction' || eb.kind !== 'combat-restriction' || a.requirements.length !== 1 || b.requirements.length !== 1 || ea.expires !== 'cleanup' || eb.expires !== 'cleanup' || a.requirements[0].kind !== 'target') return null;
    if (ea.restriction !== `b116A-power-le:${m[1]}` || eb.restriction !== 'b137B-not-blocked-by:Wall') return null;
    return done([ea, { ...eb, bind: ea.bind }], a.requirements);
  }

  // ---- Goblin Kites: the flying now; at the next end step flip a coin, and on a loss sacrifice that creature (the creature is fixed as the delayed trigger is made) ----
  if ((m = s.match(/^target creature you control with toughness (\d+) or less gains flying until end of turn\. flip a coin at the beginning of the next end step\. if you lose the flip, sacrifice that creature$/i))) {
    const a = c(`Target creature you control with toughness ${m[1]} or less gains flying until end of turn.`), d = c('At the beginning of the next end step, flip a coin.');
    const ea = a?.effects?.[0], q = a?.requirements?.[0], ed = d?.effects?.[0];
    if (!ok(a) || !ok(d) || a.effects.length !== 1 || ea.kind !== 'grant-keyword' || ea.keyword !== 'flying' || a.requirements.length !== 1 || q.kind !== 'target' || q.bind !== ea.bind) return null;
    if (d.effects.length !== 1 || ed.kind !== 'delay' || ed.when?.event !== 'end-step' || (ed.effects || []).length !== 1 || ed.effects[0].kind !== 'flip-coin' || d.requirements.length) return null;
    return done([ea, { ...ed, effects: [ed.effects[0], { kind: 'condition', test: 'coin', won: false, skip: 1 }, { kind: 'sacrifice', bind: ea.bind }] }], a.requirements);
  }

  // ---- Tyrannize: the target player may pay life instead; the same unless-pays path as a mana price, asked by ops.js (b178Alife) ----
  if ((m = s.match(/^(target player [^.]+?) unless (?:that player|they) pays? (\d+) life$/i))) {
    const r = c(`${m[1]} unless that player pays {${m[2]}}.`);
    const u = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || u.kind !== 'unless-pays' || u.cost !== `{${m[2]}}` || u.xFromPower || r.effects.length < 2 || r.requirements.length !== 1 || q.kind !== 'player' || q.bind !== u.payerBind) return null;
    return done([{ ...u, cost: `${m[2]} life`, b178Alife: Number(m[2]) }, ...r.effects.slice(1)], r.requirements);
  }

  // ---- Harvest Wurm: you may return a basic land card from your graveyard to your hand; if you don't (or can't), sacrifice this ----
  if ((m = s.match(/^sacrifice (it|this creature|[^.]+?) unless you return a basic land card from your graveyard to your hand$/i)) && (/^it$/i.test(m[1]) || isSelf(m[1], sourceName))) {
    const r = c('Return a basic land card from your graveyard to your hand.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'graveyard-to-hand-many' || r.requirements.length !== 1 || q.kind !== 'graveyard-multi' || q.filter !== 'basic land' || q.max !== 1) return null;
    return done([{ kind: 'b178A-return-or-sacrifice', bind: q.bind }], [{ ...q, min: 0, label: 'a basic land card in your graveyard to return (or none: sacrifice this creature)' }]);
  }

  // ---- Friendly Fire: one random card of the creature's controller; its mana value is the damage to BOTH that creature and that player ----
  if ((m = s.match(/^target creature's controller reveals a card at random from their hand\. ([^.]+?) deals damage to that creature and that player equal to the revealed card's mana value$/i)) && isSelf(m[1], sourceName)) {
    const r = c('Destroy target creature.');
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'destroy' || r.requirements.length !== 1 || q.kind !== 'target' || q.bind !== e.bind) return null;
    return done([{ kind: 'b178A-friendly-fire', bind: e.bind, sourceName }], r.requirements);
  }

  // ---- Agonizing Memories: the caster looks at the hand, picks two (private), then chooses which goes on top ----
  if (/^look at target player's hand and choose two cards from it\. put them on top of that player's library in any order$/i.test(s)) {
    const r = c("Look at target player's hand.");
    const q = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || q.kind !== 'player') return null;
    return done([{ kind: 'b178A-hand-to-top', playerBind: q.bind, cardsBind: 'handPickB178A', orderBind: 'orderB178A' }],
      [q, { kind: 'hand-pick', bind: 'handPickB178A', playerBind: q.bind, filter: '', min: 2, max: 2, label: 'two cards from their hand' }, { kind: 'b178A-order', bind: 'orderB178A', cardsBind: 'handPickB178A', playerBind: q.bind }]);
  }
  return null;
}

/** Effects of this module (called from effects.js applyEffectsUnsafe for kinds starting 'b178A-'). */
export function applyB178A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const nameOf = c => definitionFor(game, c)?.name || 'a card';

  if (k === 'b178A-counter-same-mv') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    if (!obj || obj.kind !== 'spell') { notes.push('The targeted spell is no longer on the stack.'); return true; }
    const discarded = bindings.costManaValue;
    if (discarded === undefined || discarded === null) { notes.push('No card was discarded, so nothing is countered.'); return true; }
    // the spell's mana value: printed value plus X for each {X} in its cost
    const xs = (String(definitionFor(game, obj.card)?.manaCost || '').match(/\{X\}/g) || []).length;
    const mv = mvOfCard(game, obj.card) + xs * Math.max(0, Number(obj.effectBindings?.X || 0));
    if (mv !== Number(discarded)) { notes.push(`${obj.label || nameOf(obj.card)} has mana value ${mv}, not ${Number(discarded)}, so it isn't countered.`); return true; }
    notes.push(...run([{ kind: 'counter-spell', bind: effect.bind }]));
    return true;
  }

  if (k === 'b178A-reveal-discard-nonland') {
    const p = (game.players || []).find(q => q.playerId === bindings[effect.playerBind]);
    if (!p) { notes.push('There is no such player.'); return true; }
    const hand = p.deck?.hand || [];
    const pool = hand.slice(), picked = [];
    for (let i = 0; i < effect.count && pool.length; i++) picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!picked.length) { notes.push(`${p.displayName} has no cards in hand.`); return true; }
    notes.push(`${p.displayName} reveals ${picked.map(nameOf).join(' and ')}.`);
    let n = 0;
    for (const card of picked) {
      if (/\bLand\b/.test(String(definitionFor(game, card)?.typeLine || '').split('\u2014')[0])) continue;
      const nm = nameOf(card), tl = definitionFor(game, card)?.typeLine || '', def = card.definitionId, id = card.instanceId;
      moveCard(game, id, 'graveyard', { onEvent: emit });
      emit({ type: 'discard', playerId: p.playerId, sourceId: id, definitionId: def, typeLine: tl });
      bindings.discardedCards = [...(bindings.discardedCards || []), id];
      notes.push(`${p.displayName} discards ${nm}.`);
      n++;
    }
    if (!n) notes.push('Every revealed card was a land card, so nothing is discarded.');
    return true;
  }

  if (k === 'b178A-unless-host-attacked') {
    const aura = locateCardInGame(game, bindings.sourceId), host = aura?.card?.attachedTo ? locateCardInGame(game, aura.card.attachedTo) : null;
    if (host && host.zone === 'battlefield' && host.card.attackedTurn === game.turnNumber) { notes.push(`${nameOf(host.card)} attacked this turn, so there is no damage.`); return true; }
    notes.push(...run(effect.effects));
    return true;
  }

  if (k === 'b178A-sacrifice-equipped-undealt') {
    const eq = locateCardInGame(game, bindings.sourceId), hostId = eq?.card?.attachedTo, host = hostId ? locateCardInGame(game, hostId) : null;
    if (!eq || eq.zone !== 'battlefield' || !host || host.zone !== 'battlefield') { notes.push('Nothing is equipped.'); return true; }
    if (game.b178A && game.b178A.turn === game.turnNumber && game.b178A.by[hostId]) { notes.push(`${nameOf(host.card)} dealt combat damage to a creature this turn, so it is not sacrificed.`); return true; }
    if ((host.card.controllerId || host.player?.playerId) !== controllerId) { notes.push(`${nameOf(host.card)} is not yours to sacrifice.`); return true; }
    bindings.__b178Ahost = hostId;
    notes.push(...run([{ kind: 'sacrifice', bind: '__b178Ahost' }]));
    return true;
  }

  if (k === 'b178A-return-or-sacrifice') {
    const id = [].concat(bindings[effect.bind] || []).find(x => { const h = locateCardInGame(game, x); return h && h.zone === 'graveyard'; });
    if (id) {
      const nm = nameOf(locateCardInGame(game, id).card);
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${nm} returns to hand, so the creature stays.`);
      return true;
    }
    notes.push('No basic land card was returned, so it is sacrificed.');
    notes.push(...run([{ kind: 'sacrifice', bind: 'sourceId' }]));
    return true;
  }

  if (k === 'b178A-friendly-fire') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target creature is gone.'); return true; }
    const owner = (game.players || []).find(q => q.playerId === (hit.card.controllerId || hit.player?.playerId)), hand = owner?.deck?.hand || [];
    if (!owner) return true;
    if (!hand.length) { notes.push(`${owner.displayName} has no card to reveal.`); return true; }
    const card = hand[Math.floor(Math.random() * hand.length)], mv = mvOfCard(game, card);
    notes.push(`${owner.displayName} reveals ${nameOf(card)} at random (mana value ${mv}).`);
    if (mv > 0) {
      bindings.__b178Ap = owner.playerId;
      notes.push(...run([{ kind: 'damage', amount: mv, bind: effect.bind, sourceName: effect.sourceName }, { kind: 'damage', amount: mv, bind: '__b178Ap', sourceName: effect.sourceName }]));
    }
    return true;
  }

  if (k === 'b178A-hand-to-top') {
    const p = (game.players || []).find(q => q.playerId === bindings[effect.playerBind]);
    const ids = [].concat(bindings[effect.orderBind] || bindings[effect.cardsBind] || []).filter(id => (p?.deck?.hand || []).some(c => c.instanceId === id));
    if (!p || !ids.length) { notes.push('No card is put on top of the library.'); return true; }
    for (const id of ids.slice().reverse()) moveCard(game, id, 'library', { position: 'top', onEvent: emit });   // the first one ends up on top
    notes.push(`${ids.length} card${ids.length === 1 ? '' : 's'} from ${p.displayName}'s hand ${ids.length === 1 ? 'is' : 'are'} put on top of their library.`);
    return true;
  }

  if (k === 'b178A-grant-while') {
    const tgt = locateCardInGame(game, bindings[effect.bind]), src = locateCardInGame(game, bindings.sourceId);
    if (!tgt || tgt.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    if (!src || src.zone !== 'battlefield' || (src.card.controllerId || src.player?.playerId) !== controllerId) { notes.push('The source is no longer under your control, so nothing is gained.'); return true; }
    tgt.card.temporaryGrants = [...(tgt.card.temporaryGrants || []), { text: effect.text, until: 'permanent', turn: game.turnNumber, whileSource: src.card.instanceId, whileController: controllerId }];
    tgt.card.grantedText = [...(tgt.card.grantedText || []), effect.text];
    notes.push(`${nameOf(tgt.card)} gains "${effect.text}" for as long as you control ${nameOf(src.card)}.`);
    return true;
  }
  return false;
}

/** Called from triggers.js for every event: which creatures dealt combat damage to a creature this turn (Thirsting Axe). */
export function noteB178A(game, event) {
  if (!event || event.type !== 'combat-damage-creature' || !event.sourceId || !event.targetId || !(Number(event.amount || 0) > 0)) return;
  const hit = locateCardInGame(game, event.targetId);
  if (!hit || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || '').split('\u2014')[0])) return;   // planeswalkers and battles are not creatures
  const turn = Number(game.turnNumber || 0);
  const m = game.b178A && game.b178A.turn === turn ? game.b178A : (game.b178A = { turn, by: {} });
  m.by[event.sourceId] = true;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB178A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b178A-order') return false;
  const picked = [].concat(bindings[req.cardsBind] || []);
  const q = (game.players || []).find(x => x.playerId === bindings[req.playerBind]);
  if (picked.length < 2 || !q) { bindings[req.bind] = picked; return true; }
  const rows = picked.map(id => (q.deck?.hand || []).find(c => c.instanceId === id)).filter(Boolean);
  if (rows.length < 2) { bindings[req.bind] = rows.map(c => c.instanceId); return true; }
  const top = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title: `${ctx?.sourceName || 'The spell'} \u2014 order`, prompt: 'Which card goes on top of their library? The other goes just below it.',
    options: rows.map(c => util.cardOption(game, c, q, 'Their hand')) }));
  const first = rows.find(c => c.instanceId === top) || rows[0];
  bindings[req.bind] = [first.instanceId, ...rows.filter(c => c !== first).map(c => c.instanceId)];
  return true;
}
