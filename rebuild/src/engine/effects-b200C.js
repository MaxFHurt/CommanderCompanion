// Phase 14 batch 90 (agent C). All code here; other files have only hook lines.
//  - Fatigue: "Target player skips their next draw step."
//  - Ember Gale: "… can't block this turn. <name> deals 1 damage to each white and/or blue creature that player controls."
//  - Structural Collapse: an artifact and a land of the target player's choice, then damage to that player.
//  - Dissension in the Ranks: "Target blocking creature fights another target blocking creature."
//  - Redeem: prevent all damage that would be dealt this turn to up to two target creatures.
//  - Waylay: three Knight tokens, exiled at the beginning of the next cleanup step (flow.js).
//  - Growth Cycle: +3/+3, and +2/+2 more for each card of this name in your graveyard.
//  - Impelled Giant, Keldon Battlewagon: +X/+0 where X is the power of the creature tapped as the cost (ops.js records it).
//  - Karona's Zealot: damage to it this turn is dealt to target creature instead (the b179B redirect shield).
//  - Pretender's Claim: tap all lands the defending player controls.
//  - Rune of Protection: Lands, Charm Peddler, Circle of Solace: one-damage shields.
//  - Lightning Surge: 4 damage, or 6 that can't be prevented with threshold.
//  - Petra Sphinx, Vexing Arcanix, Magus of the Scroll: a card name chosen as the ability resolves.
//  - Desecrator Hag: the greatest-power creature card in your graveyard returns (you pick among ties).
//  - Mind Warp: look at a hand, choose X cards, they are discarded.
//  - Sink into Takenuma: sweep Swamps, then that player discards that many.
//  - Planeswalker's Favor, Induce Despair: +X/+X or -X/-X from a revealed card's mana value.
//  - Icy Prison: sacrificed unless any player pays {3}.
//  - Serendib Djinn: sacrifice a land; an Island means 3 damage to you.
//  - Rogue Skycaptain: a wage counter, pay {2} for each or an opponent takes it.
//  - Illuminate: damage, plus what each kicker adds.
import { definitionFor, locateCardInGame, moveCard, changeControl } from './effects.js';
import { effectivePower } from './combat.js';
import { planMana, playerManaAvailability } from './rules.js';
import { payMana } from './transactions.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'").trim();
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const esc = x => String(x || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;
const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const isType = (game, card, type) => new RegExp(`\\b${type}\\b`).test(String(definitionFor(game, card)?.typeLine || '').split('—')[0]);
const nameOf = (game, card) => definitionFor(game, card)?.name || 'Card';
const controllerOf = h => h.card.controllerId || h.player?.playerId;
const COLORS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const target = (bind, scope, extra = {}) => ({ kind: 'target', bind, scope, label: scope, ...extra });
const aPlayer = (bind = 'playerB200C', scope = 'player') => ({ kind: 'player', bind, scope, label: scope === 'opponent' ? 'Target opponent' : 'Target player' });

/** Whole-text reader: a compiled result or null. */
export function wholeB200C(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/ Flashback (?:\{[^}]+\})+$/i, '').replace(/^Sweep — /i, 'Sweep — ');
  if (!compileFn || !s) return null;
  const l = s.toLowerCase().replace(/\.$/, '');
  const c = t => compileFn(t, { sourceName });
  const full = String(sourceName || '').split(' // ')[0].trim().toLowerCase();
  const SELF = `(?:this creature|this artifact|this enchantment|${[full, full.split(',')[0]].filter(Boolean).map(esc).join('|') || 'this creature'})`;
  const rx = p => new RegExp(`^${p}$`);
  let m;

  if (l === 'target player skips their next draw step') return done([{ kind: 'b200C-skip-draw', playerBind: 'playerB200C' }], [aPlayer()]);

  if ((m = l.match(rx(`creatures target player controls can't block this turn\\. ${SELF} deals (\\d+) damage to each (white|blue|black|red|green) and/or (white|blue|black|red|green) creature that player controls`)))) {
    const r = c("Creatures target player controls can't block this turn.");
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return done([...r.effects, { kind: 'b200C-damage-colors', playerBind: r.requirements[0].bind, amount: Number(m[1]), colors: [COLORS[m[2]], COLORS[m[3]]] }], r.requirements);
  }

  if ((m = l.match(rx(`target player sacrifices an artifact and a land of their choice\\. ${SELF} deals (\\d+) damage to that player`)))) {
    const a = c('Target player sacrifices an artifact of their choice.'), b = c('Target player sacrifices a land of their choice.');
    const q = a?.requirements?.[1], w = b?.requirements?.[1];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || q?.kind !== 'card-selection' || w?.kind !== 'card-selection') return null;
    const second = 'cardsLandB200C';
    return done([a.effects[0], { ...b.effects[0], bind: second, playerBind: a.effects[0].playerBind }, { kind: 'b200C-damage-player', playerBind: a.effects[0].playerBind, amount: Number(m[1]) }],
      [a.requirements[0], q, { ...w, bind: second, playerBind: q.playerBind }]);
  }

  if (l === 'target blocking creature fights another target blocking creature')
    return done([{ kind: 'fight', sourceBind: 'target0', targetBind: 'target1' }],
      [target('target0', 'target blocking creature'), target('target1', 'target blocking creature', { excludeBind: 'target0', label: 'another target blocking creature' })]);

  if (l === 'prevent all damage that would be dealt this turn to up to two target creatures')
    return done([{ kind: 'b200C-shield-many', bind: 'multiB200C' }], [{ kind: 'multi-target', bind: 'multiB200C', scope: 'target creature', min: 0, max: 2, label: 'up to two target creatures' }]);

  if ((m = s.match(/^(Create three 2\/2 white Knight creature tokens)\. Exile them at the beginning of the next cleanup step\.?$/i))) {
    const r = c(`${m[1]}.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return done([{ kind: 'b200C-until-cleanup', fx: r.effects[0] }]);
  }

  if ((m = l.match(rx(`target creature gets \\+3/\\+3 until end of turn\\. it gets an additional \\+2/\\+2 until end of turn for each card named (${SELF}) in your graveyard`)))) {
    const r = c('Target creature gets +3/+3 until end of turn.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b200C-pump-named', bind: r.effects[0].bind, name: m[1], per: 2 }], r.requirements);
  }

  if (l === 'this creature gets +x/+0 until end of turn, where x is the power of the creature tapped this way') return done([{ kind: 'b200C-pump-tapped' }]);

  if (l === 'all damage that would be dealt to it this turn is dealt to target creature instead')
    return done([{ kind: 'b179B-redirect', bind: 'sourceId', amount: 99999, to: { bind: 'targetDestB200C' } }], [target('targetDestB200C', 'target creature')]);

  if (l === 'tap all lands defending player controls') return done([{ kind: 'b200C-tap-defender-lands' }]);

  if (l === 'the next time a land source of your choice would deal damage to you this turn, prevent that damage')
    return done([{ kind: 'b110-prevent-from', bind: 'chosenSource0', to: 'you', once: true }], [{ kind: 'b110-pick-source', bind: 'chosenSource0', colors: [], types: ['land'], label: 'a land source of damage' }]);

  if (l === 'the next time a source of your choice would deal damage to target creature this turn, prevent that damage')
    return done([{ kind: 'b200C-shield-from', bind: 'chosenSource0', targetBind: 'target0' }], [target('target0', 'target creature'), { kind: 'b110-pick-source', bind: 'chosenSource0', colors: [], label: 'a source of damage' }]);

  if (l === 'the next time a creature of the chosen type would deal damage to you this turn, prevent that damage') return done([{ kind: 'b200C-shield-type' }]);

  if (rx(`${SELF} deals 4 damage to any target\\. threshold — if there are seven or more cards in your graveyard, instead ${SELF} deals 6 damage to that permanent or player and the damage can't be prevented`).test(l)) {
    const r = c(`${sourceName} deals 4 damage to any target.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b200C-surge', fx: r.effects[0] }], r.requirements);
  }

  // ---- a card name, chosen as it resolves
  if ((m = l.match(/^target player chooses a card name, then reveals the top card of their library\. if that card has the chosen name, that player puts it into their hand\. (?:if it doesn't, the player puts it into their graveyard|otherwise, they put it into their graveyard and this artifact deals (\d+) damage to them)$/)))
    return done([{ kind: 'b200C-name-top', bind: 'nameB200C', playerBind: 'playerB200C', damage: Number(m[1] || 0) }], [aPlayer(), { kind: 'b200C-name', bind: 'nameB200C', playerBind: 'playerB200C' }]);
  if ((m = l.match(rx(`choose a card name, then reveal a card at random from your hand\\. if that card has the chosen name, ${SELF} deals (\\d+) damage to any target`)))) {
    const r = c(`${sourceName} deals ${m[1]} damage to any target.`);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b200C-name-random', bind: 'nameB200C', fx: r.effects[0] }], [...r.requirements, { kind: 'b200C-name', bind: 'nameB200C' }]);
  }

  if (l === 'return to your hand the creature card in your graveyard with the greatest power. if two or more cards are tied for greatest power, you choose one of them')
    return done([{ kind: 'b200C-return', bind: 'greatestB200C' }], [{ kind: 'b200C-greatest', bind: 'greatestB200C' }]);

  if (l === "look at target player's hand and choose x cards from it. that player discards those cards")
    return done([{ kind: 'b200C-discard', playerBind: 'playerB200C', cardsBind: 'pickB200C' }], [aPlayer(), { kind: 'b200C-hand-pick', bind: 'pickB200C', playerBind: 'playerB200C' }]);

  if (l === "sweep — return any number of swamps you control to their owner's hand. target player discards a card for each swamp returned this way")
    return done([{ kind: 'b163B-sweep', sub: 'Swamp', bind: 'sweepB200C', mul: 0, fx: { kind: 'b200C-nothing' } }, { kind: 'b200C-discard', playerBind: 'playerB200C', cardsBind: 'pickB200C' }],
      [{ kind: 'b163B-bf-pick', bind: 'sweepB200C', sub: 'Swamp', label: 'any number of Swamps you control to return to your hand' }, aPlayer(),
        { kind: 'b200C-hand-pick', bind: 'pickB200C', playerBind: 'playerB200C', sweepBind: 'sweepB200C' }]);

  if (l === "target opponent reveals a card at random from their hand. target creature gets +x/+x until end of turn, where x is the revealed card's mana value")
    return done([{ kind: 'b200C-favor', playerBind: 'playerB200C', bind: 'target0' }], [aPlayer('playerB200C', 'opponent'), target('target0', 'target creature')]);
  if (l === "target creature gets -x/-x until end of turn, where x is the revealed card's mana value")
    return done([{ kind: 'b200C-despair', bind: 'target0' }], [target('target0', 'target creature')]);

  if (rx(`sacrifice ${SELF} unless any player pays \\{3\\}`).test(l))
    return done([{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{3}', skip: 1 }, { kind: 'sacrifice', bind: 'sourceId' }], [{ kind: 'b190C-anypay', bind: 'b190C-anypay', cost: '{3}' }]);

  if (rx(`sacrifice a land\\. if you sacrifice an island this way, ${SELF} deals 3 damage to you`).test(l)) {
    const r = c('Sacrifice a land.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length !== 1) return null;
    return done([r.effects[0], { kind: 'b200C-island-damage', bind: r.effects[0].bind, amount: 3 }], r.requirements);
  }

  if (rx(`put a wage counter on ${SELF}\\. you may pay \\{2\\} for each wage counter on it\\. if you don't, remove all wage counters from ${SELF} and an opponent gains control of it`).test(l))
    return done([{ kind: 'counter', bind: 'sourceId', counter: 'wage', amount: 1 }, { kind: 'b200C-wage', bind: 'wageB200C' }], [{ kind: 'b200C-wage', bind: 'wageB200C' }]);

  if (rx(`${SELF} deals x damage to target creature\\. if this spell was kicked with its \\{2\\}\\{r\\} kicker, it deals x damage to that creature's controller\\. if this spell was kicked with its \\{3\\}\\{u\\} kicker, you draw x cards`).test(l))
    return done([{ kind: 'b200C-illuminate', bind: 'target0' }], [target('target0', 'target creature')]);

  return null;
}

/** ops.js: "Tap an untapped red creature you control other than this creature" (Impelled Giant) is part of the cost. */
export function tapCostB200C(game, card, ability, costTapIds, ask, force, base) {
  if (!/^Tap an untapped red creature you control other than this creature$/i.test(String(ability.cost || '').trim())) return null;
  const me = playerOf(game, card.controllerId) || (game.players || []).find(p => p.deck.battlefield.includes(card));
  const rows = (me?.deck?.battlefield || []).filter(c => c.instanceId !== card.instanceId && !c.tapped && !c.phasedOut && isType(game, c, 'Creature') && (definitionFor(game, c)?.colors || []).includes('R'));
  if (!rows.length) return force ? null : 'You need another untapped red creature to tap.';
  const id = rows.length === 1 ? rows[0].instanceId : [].concat(ask('cost:tap-red', () => ({ ...base, kind: 'choose-one', title: `${nameOf(game, card)} — pay cost`, prompt: 'Choose an untapped red creature to tap.', options: rows.map(c => ({ id: c.instanceId, label: nameOf(game, c), sub: 'Battlefield', instanceId: c.instanceId, definitionId: c.definitionId })) })))[0];
  costTapIds.push(id);
  return null;
}
/** ops.js: remember what was tapped and its power then. */
export function tappedB200C(game, costTapIds, bindings) {
  if (costTapIds.length !== 1) return;
  const h = onField(game, costTapIds[0]);
  if (!h) return;
  bindings.tappedIdB200C = h.card.instanceId;
  bindings.tappedPowerB200C = Number(effectivePower(h.card, definitionFor(game, h.card), game) || 0);
}

/** flow.js, cleanup step: exile what was made "until the next cleanup step". True when something left. */
export function cleanupB200C(game, onEvent, log) {
  let any = false;
  for (const p of game.players || []) for (const card of [...(p.deck?.battlefield || [])].filter(c => c.exileCleanupB200C)) {
    delete card.exileCleanupB200C;
    const n = nameOf(game, card);
    moveCard(game, card.instanceId, 'exile', { onEvent });
    log(`${n} is exiled.`);
    any = true;
  }
  return any;
}

/** effects-catalog.js gather hook: the choices made as it resolves. */
export function gatherB200C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (typeof req.kind !== 'string' || !req.kind.startsWith('b200C-')) return false;
  const me = ctx.player, name = ctx.source ? nameOf(game, ctx.source) : 'Card';
  const set = v => { bindings[req.bind] = v; return true; };
  const row = (c, sub) => ({ id: c.instanceId, label: nameOf(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
  const them = req.playerBind ? playerOf(game, bindings[req.playerBind]) : null;
  if (req.kind === 'b200C-name') {
    const who = them || me;
    const seen = [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => nameOf(game, c)))];
    return set(String(ask(key, () => ({ ...base, playerId: who.playerId, cancellable: false, private: true, kind: 'text', title: `${name} — ${who.displayName}`, prompt: 'Choose a card name.', suggestions: seen })) || '').trim());
  }
  if (req.kind === 'b200C-greatest') {
    const cards = (me.deck?.graveyard || []).filter(c => isType(game, c, 'Creature'));
    const power = c => Number(effectivePower(c, definitionFor(game, c), game)) || 0;   // a */* card counts as it is in the graveyard
    const best = Math.max(...cards.map(power)), rows = cards.filter(c => power(c) === best);
    if (rows.length < 2) return set(rows[0]?.instanceId || null);
    return set(ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title: name, prompt: 'Choose which creature card returns to your hand.', options: rows.map(c => row(c, `Power ${best}`)) })));
  }
  if (req.kind === 'b200C-hand-pick') {
    if (!them) return set([]);
    const rows = [...(them.deck?.hand || [])];
    // Sink into Takenuma: the Swamps go back to hand before the discard, so their owner can lose them.
    const swept = req.sweepBind ? [].concat(bindings[req.sweepBind] || []) : [];
    if (req.sweepBind) for (const id of swept) { const h = onField(game, id); if (h && h.card.ownerId === them.playerId) rows.push(h.card); }
    const n = Math.min(rows.length, req.sweepBind ? swept.length : Math.max(0, Number(bindings.X || 0)));
    if (!n) return set([]);
    if (n === rows.length) return set(rows.map(c => c.instanceId));
    // Mind Warp: the caster chooses; Sink into Takenuma: the player discarding does.
    const chooser = req.sweepBind ? them : me;
    return set(ask(key, () => ({ ...base, playerId: chooser.playerId, cancellable: false, private: true, kind: 'choose-many', title: name, prompt: `Choose ${n} card${n === 1 ? '' : 's'} to be discarded.`, options: rows.map(c => row(c, `${them.displayName}'s hand`)), min: n, max: n })));
  }
  if (req.kind === 'b200C-wage') {
    const src = onField(game, bindings.sourceId || ctx.source?.instanceId);
    if (!src) return set({});
    const cost = `{${2 * (Number(src.card.counters?.wage || 0) + 1)}}`;
    const plan = planMana(playerManaAvailability(me, game), cost, 0, { lifeAvailable: 0 });
    if (plan.ok && ask(`${key}:pay`, () => ({ ...base, cancellable: false, kind: 'confirm', title: nameOf(game, src.card), prompt: `Pay ${cost} in wages? If you don't, an opponent gains control of ${nameOf(game, src.card)}.`, yesLabel: `Pay ${cost}`, noLabel: 'No' }))) return set({ pay: true });
    const opps = (game.players || []).filter(p => p.playerId !== me.playerId && !p.eliminated);
    const to = opps.length < 2 ? opps[0]?.playerId : ask(`${key}:opp`, () => ({ ...base, cancellable: false, kind: 'choose-one', title: nameOf(game, src.card), prompt: `Which opponent gains control of ${nameOf(game, src.card)}?`, options: opps.map(p => ({ id: p.playerId, label: p.displayName })) }));
    return set({ pay: false, to });
  }
  return false;
}

/** Apply a b200C-* effect. */
export function applyB200C(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind, me = playerOf(game, controllerId);
  const pump = (bind, p, t) => run([{ kind: 'pump', bind, power: p, toughness: t, expires: 'cleanup' }]);
  if (k === 'b200C-nothing') return;
  if (k === 'b200C-discard') {
    const ids = [].concat(bindings[effect.cardsBind] || []);
    if (ids.length && playerOf(game, bindings[effect.playerBind])) run([{ kind: 'discard', scope: 'you', amount: ids.length, bind: effect.playerBind, cardsBind: effect.cardsBind }]);
    return;
  }
  if (k === 'b200C-skip-draw') {
    const q = playerOf(game, bindings[effect.playerBind]);
    if (q) { q.skipNextDraw = Number(q.skipNextDraw || 0) + 1; notes.push(`${q.displayName} will skip their next draw step.`); }
    return;
  }
  if (k === 'b200C-damage-colors') {
    const q = playerOf(game, bindings[effect.playerBind]);
    const ids = (q?.deck?.battlefield || []).filter(c => !c.phasedOut && isType(game, c, 'Creature') && (definitionFor(game, c)?.colors || []).some(x => effect.colors.includes(x))).map(c => c.instanceId);
    for (const id of ids) if (onField(game, id)) run([{ kind: 'damage', bind: 'oneB200C', amount: effect.amount }], { oneB200C: id });
    return;
  }
  if (k === 'b200C-damage-player') { if (playerOf(game, bindings[effect.playerBind])) run([{ kind: 'damage', bind: effect.playerBind, amount: effect.amount }]); return; }
  if (k === 'b200C-shield-many') {
    for (const id of [].concat(bindings[effect.bind] || [])) if (onField(game, id)) run([{ kind: 'prevent-damage', bind: 'oneB200C', amount: 99999, expires: 'cleanup' }], { oneB200C: id });
    return;
  }
  if (k === 'b200C-until-cleanup') {
    const before = new Set((game.players || []).flatMap(p => p.deck.battlefield.map(c => c.instanceId)));
    run([effect.fx]);
    for (const p of game.players || []) for (const c of p.deck.battlefield) if (!before.has(c.instanceId) && c.token) c.exileCleanupB200C = true;
    return;
  }
  if (k === 'b200C-pump-named') {
    const n = (me?.deck?.graveyard || []).filter(c => nameOf(game, c).toLowerCase() === effect.name).length;
    if (n && onField(game, bindings[effect.bind])) pump(effect.bind, effect.per * n, effect.per * n);
    return;
  }
  if (k === 'b200C-pump-tapped') {
    if (!onField(game, bindings.sourceId)) return;
    const h = onField(game, bindings.tappedIdB200C);
    const n = h ? Number(effectivePower(h.card, definitionFor(game, h.card), game) || 0) : Number(bindings.tappedPowerB200C || 0);
    pump('sourceId', Math.max(0, n), 0);
    return;
  }
  if (k === 'b200C-tap-defender-lands') {
    const aura = locateCardInGame(game, bindings.sourceId)?.card, attacker = aura?.attachedTo;
    let d = (game.combatState?.attackers || []).find(a => a.instanceId === attacker)?.defenderId || bindings.defendingPlayer;
    if (d && !playerOf(game, d)) { const h = onField(game, d); d = h ? controllerOf(h) : null; }
    const q = playerOf(game, d);
    if (!q) return;
    for (const c of q.deck.battlefield || []) if (isType(game, c, 'Land') && !c.tapped && !c.phasedOut) c.tapped = true;
    notes.push(`${q.displayName}'s lands are tapped.`);
    return;
  }
  if (k === 'b200C-shield-from') {
    const src = bindings[effect.bind], to = bindings[effect.targetBind];
    if (!src || !onField(game, to)) return;
    game.damagePrevention = [...(game.damagePrevention || []), { targetId: to, sourceId: src, amount: 99999, oneShot: true, expires: 'cleanup' }];
    notes.push('The next damage from that source is prevented.');
    return;
  }
  if (k === 'b200C-shield-type') {
    const type = locateCardInGame(game, bindings.sourceId)?.card?.chosenCreatureType;
    if (!type) { notes.push('No creature type was chosen.'); return; }
    game.damagePrevention = [...(game.damagePrevention || []), { targetId: controllerId, amount: 99999, oneShot: true, expires: 'cleanup', b200C: { type } }];
    notes.push(`The next damage a ${type} would deal to you this turn is prevented.`);
    return;
  }
  if (k === 'b200C-surge') {
    if ((me?.deck?.graveyard || []).length < 7) { run([effect.fx]); return; }
    const was = game.unpreventableTurn;
    game.unpreventableTurn = game.turnNumber;
    try { run([{ ...effect.fx, amount: 6 }]); } finally { if (was === undefined) delete game.unpreventableTurn; else game.unpreventableTurn = was; }
    return;
  }
  if (k === 'b200C-name-top') {
    const q = playerOf(game, bindings[effect.playerBind]), top = q?.deck?.remainingLibrary?.[0];
    if (!q) return;
    if (!top) { notes.push(`${q.displayName}'s library is empty.`); return; }
    const n = nameOf(game, top), hit = n.toLowerCase().split(' // ').includes(String(bindings[effect.bind] || '').toLowerCase()) || n.toLowerCase() === String(bindings[effect.bind] || '').toLowerCase();
    notes.push(`${q.displayName} names “${bindings[effect.bind]}” and reveals ${n}.`);
    moveCard(game, top.instanceId, hit ? 'hand' : 'graveyard', { onEvent: emit });
    if (!hit && effect.damage) run([{ kind: 'damage', bind: effect.playerBind, amount: effect.damage }]);
    return;
  }
  if (k === 'b200C-name-random') {
    const hand = me?.deck?.hand || [];
    if (!hand.length) { notes.push('There is no card to reveal.'); return; }
    const card = hand[Math.floor(Math.random() * hand.length)], n = nameOf(game, card), want = String(bindings[effect.bind] || '').toLowerCase();
    notes.push(`${me.displayName} names “${bindings[effect.bind]}” and reveals ${n}.`);
    if (n.toLowerCase() === want || n.toLowerCase().split(' // ').includes(want)) run([effect.fx]);
    return;
  }
  if (k === 'b200C-return') {
    const id = bindings[effect.bind];
    if (id && me?.deck?.graveyard.some(c => c.instanceId === id)) { notes.push(`${nameOf(game, locateCardInGame(game, id).card)} returns to your hand.`); moveCard(game, id, 'hand', { onEvent: emit }); }
    return;
  }
  if (k === 'b200C-favor') {
    const hand = playerOf(game, bindings[effect.playerBind])?.deck?.hand || [];
    if (!hand.length) { notes.push('There is no card to reveal.'); return; }
    const card = hand[Math.floor(Math.random() * hand.length)], d = definitionFor(game, card), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
    notes.push(`${nameOf(game, card)} is revealed (mana value ${mv}).`);
    if (mv && onField(game, bindings[effect.bind])) pump(effect.bind, mv, mv);
    return;
  }
  if (k === 'b200C-despair') {
    const mv = Number(bindings.revealedManaValueB191B || 0);
    if (mv && onField(game, bindings[effect.bind])) pump(effect.bind, -mv, -mv);
    return;
  }
  if (k === 'b200C-island-damage') {
    const hit = [].concat(bindings[effect.bind] || []).some(id => { const h = locateCardInGame(game, id); return h && h.zone !== 'battlefield' && /\bIsland\b/.test(String(definitionFor(game, h.card)?.typeLine || '')); });
    if (hit) run([{ kind: 'damage', amount: effect.amount, toController: true }]);
    return;
  }
  if (k === 'b200C-wage') {
    const src = onField(game, bindings.sourceId), got = bindings[effect.bind] || {};
    if (!src) return;
    if (got.pay) {
      const cost = `{${2 * Number(src.card.counters?.wage || 0)}}`, plan = planMana(playerManaAvailability(me, game), cost, 0, { lifeAvailable: 0 });
      if (plan.ok) { payMana(game, me, plan.chosen); notes.push(`${me.displayName} pays ${cost}.`); return; }
    }
    delete src.card.counters.wage;
    const to = got.to || (game.players || []).find(p => p.playerId !== controllerId && !p.eliminated)?.playerId;
    if (to) { changeControl(game, src.card.instanceId, to, { bindings }); notes.push(`${playerOf(game, to)?.displayName} gains control of ${nameOf(game, src.card)}.`); }
    return;
  }
  if (k === 'b200C-illuminate') {
    const h = onField(game, bindings[effect.bind]);
    if (!h) return;
    const x = Math.max(0, Number(bindings.X || 0)), owner = controllerOf(h);
    const paid = (bindings.kickedWithB200C || []).map(v => String(v).toUpperCase());
    run([{ kind: 'damage', bind: effect.bind, amount: x }]);
    if (paid.includes('{2}{R}')) run([{ kind: 'damage', bind: 'ownerB200C', amount: x }], { ownerB200C: owner });
    if (paid.includes('{3}{U}') && x) run([{ kind: 'draw', scope: 'you', amount: x }]);
  }
}

/** effects-b111.js shieldFitsB111: Circle of Solace's shield covers damage from creatures of the chosen type only. */
export function shieldFitsB200C(game, shield, sourceId) {
  const h = onField(game, sourceId), d = h ? definitionFor(game, h.card) : null;
  if (!d || !/\bCreature\b/.test(String(d.typeLine || '').split('—')[0])) return false;
  return new RegExp(`\\b${esc(shield.b200C.type)}\\b`, 'i').test(String(d.typeLine).split('—')[1] || '') || /(?:^|\n)Changeling\b/.test(String(d.oracleText || ''));
}
