// Phase 14 batch 98, agent A: single cards from the sixth pass (tests/node/b397.mjs).
// Bishop of Binding, Betrayal at the Vault, Last Stand, Become Brutes, Cauldron's Gift, Feroz, Rofellos's Gift,
// Celestial Judgment, Cabal Therapist, Séance, Induced Amnesia, Total War, Dual Nature, Diplomatic Escort,
// Misinformation, Sizzling Soloist.
import { moveCard, locateCardInGame, definitionFor, exiledWith, resolveAmount } from './effects.js';
import { effectivePower } from './combat.js';
import { conditionHoldsB119B } from './effects-b119B.js';
import { canTargetPlayer } from '../game/requirements.js';

const norm = t => String(t || '').replace(/[\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const ok = r => r && r.supported && !r.unsupported.length && r.effects.length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);
const fieldHit = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const tline = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const cardName = (game, c) => definitionFor(game, c)?.name || 'a card';
const isCreatureCard = (game, c) => /\bCreature\b/.test(tline(game, c).split(' // ')[0]);
const isLand = (game, c) => /\bLand\b/.test(tline(game, c).split(' // ')[0]);
const creaturesOf = (game, players) => players.flatMap(p => (p.deck?.battlefield || []).filter(c => !c.phasedOut && /\bCreature\b/.test(tline(game, c))));

/** Whole-text readers, tried before the sentence-by-sentence compiler. */
export function wholeB208A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  if (!compileFn || !s) return null;
  const l = s.replace(/\s*\([^()]*\)/g, '').toLowerCase().replace(/\.$/, '');
  const c = t => compileFn(t, { sourceName });

  if (l === 'target vampire gets +x/+x until end of turn, where x is the power of the exiled card')
    return done([{ kind: 'b208A-bishop', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target vampire creature', label: 'target Vampire' }]);

  if (l === 'target creature you control deals damage equal to its power to each of two other target creatures')
    return done([{ kind: 'b208A-betrayal', bind: 'multiB208A', sourceBind: 'target0' }], [
      { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'Creature you control' },
      { kind: 'multi-target', bind: 'multiB208A', scope: 'target creature', min: 2, max: 2, excludeBind: 'target0', label: 'Choose two other creatures' }]);

  // Last Stand: the five basic-land counts, ending in "draw …, then discard that many cards".
  const last = l.match(/^(target opponent loses 2 life for each swamp you control\. (?:last stand|this spell) deals damage to target creature equal to the number of mountains you control\. create a 1\/1 green saproling creature token for each forest you control\. you gain 2 life for each plains you control)\. draw a card for each island you control, then discard that many cards$/);
  if (last) {
    const a = c('Target opponent loses 2 life for each Swamp you control. Test deals damage to target creature equal to the number of Mountains you control. Create a 1/1 green Saproling creature token for each Forest you control. You gain 2 life for each Plains you control.');
    const d = c('Draw a card for each Island you control.');
    if (!ok(a) || !ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw') return null;
    return done([...a.effects.map(e => (e.kind === 'damage' ? { ...e, sourceName } : e)), { kind: 'b208A-loot', bind: 'lootB208A', amount: d.effects[0].amount }],
      [...a.requirements, { kind: 'b208A-loot', bind: 'lootB208A', amount: d.effects[0].amount }]);
  }

  if (l === 'one or two target creatures each gain haste until end of turn. for each of those creatures, create a monster role token attached to it') {
    const a = c('One or two target creatures each gain haste until end of turn.');
    if (!ok(a) || a.effects[0].kind !== 'b101-each-bound' || a.requirements.length !== 1) return null;
    return done([{ ...a.effects[0], effects: [...a.effects[0].effects, { kind: 'b116B-role', role: 'monster', hostBind: '__each' }] }], a.requirements);
  }

  const gift = l.match(/^((?:adamant — )?if at least three black mana was spent to cast this spell, mill four cards\.) you may choose a creature card in your graveyard\. if you do, return it to the battlefield with an additional \+1\/\+1 counter on it$/);
  if (gift) {
    const a = c(gift[1]);
    if (!ok(a)) return null;
    return done([...a.effects, { kind: 'b208A-gift', bind: 'giftB208A' }], [{ kind: 'b208A-gift', bind: 'giftB208A' }]);
  }

  if (l === 'draw a card. you may put a permanent card with mana value 4 or less from your hand onto the battlefield') {
    const a = c('Draw a card.');
    if (!ok(a)) return null;
    return done([...a.effects, { kind: 'hand-to-battlefield-any', bind: 'deployB208A', tapped: false, optionalTarget: true }], [{ kind: 'b208A-deploy', bind: 'deployB208A', maxMv: 4 }]);
  }
  if (l === "create a feroz's ban token") return done([{ kind: 'b208A-ban' }]);

  if (l === 'reveal any number of green cards in your hand. return an enchantment card from your graveyard to your hand for each card revealed this way')
    return done([{ kind: 'b208A-rofellos', bind: 'backB208A' }], [
      { kind: 'b111-reveal-hand', bind: 'revealB208A', color: 'G', label: 'any number of green cards in your hand to reveal' },
      { kind: 'b208A-rofellos', bind: 'backB208A', revealBind: 'revealB208A' }]);

  if (l === 'for each different power among creatures on the battlefield, choose a creature with that power. destroy each creature not chosen this way')
    return done([{ kind: 'b208A-judgment', bind: 'keptB208A' }], [{ kind: 'b208A-judgment', bind: 'keptB208A' }]);

  if (/^sacrifice a creature\. when you do, choose a nonland card name, then target player reveals their hand and discards all cards with that name$/.test(l.replace(/^you may /, '')) && /^you may /.test(l))
    return done([{ kind: 'b208A-therapist', bind: 'therapyB208A' }], [{ kind: 'b208A-therapist', bind: 'therapyB208A' }]);

  if (l.replace(/^you may /, '') === "exile target creature card from your graveyard. if you do, create a token that's a copy of that card, except it's a spirit in addition to its other types. exile it at the beginning of the next end step") {
    const may = /^you may /.test(l);
    return done([...(may ? [{ kind: 'condition', test: 'chosen', bind: 'mayB208A', skip: 2 }] : []), { kind: 'move-zone', bind: 'grave0', to: 'exile' }, { kind: 'b208A-seance', bind: 'grave0' }],
      [...(may ? [{ kind: 'yes-no', bind: 'mayB208A', label: 'Exile target creature card from your graveyard?' }] : []), { kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card from your graveyard', label: 'target creature card from your graveyard' }]);
  }

  if (l === 'target player exiles all cards from their hand face down, then draws that many cards')
    return done([{ kind: 'b208A-amnesia', bind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
  if (l === "return the exiled cards to their owner's hand" && sourceName === 'Induced Amnesia')
    return done([{ kind: 'b208A-amnesia-back' }]);

  if (l === "destroy all untapped non-wall creatures that player controls that didn't attack, except for creatures the player hasn't controlled continuously since the beginning of the turn")
    return done([{ kind: 'b208A-total-war' }]);

  if (l === 'exile all tokens with the same name as that creature') return done([{ kind: 'b208A-same-name' }]);
  if (/^exile all tokens created with (?:this enchantment|dual nature)$/.test(l)) return done([{ kind: 'b208A-made-tokens' }]);

  if (l === 'counter target spell or ability that targets a creature')
    return done([{ kind: 'b208A-counter', bind: 'stack0' }], [{ kind: 'stack-target', bind: 'stack0', scope: 'spell or ability', targetsFilter: 'creature', label: 'target spell or ability that targets a creature' }]);

  if (l === "put up to three target cards from an opponent's graveyard on top of their library in any order")
    return done([{ kind: 'b208A-misinform', bind: 'oppGyB208A' }], [{ kind: 'b101-gy-cards', b208A: true, bind: 'oppGyB208A', max: 3, label: "up to three target cards from an opponent's graveyard" }]);

  if (/^target creature an opponent controls can't block this turn\. if this is the second time this ability has resolved this turn, that creature attacks during its controller's next combat phase if able$/.test(l)) {
    const a = c("Target creature an opponent controls can't block this turn.");
    const b = c('If this is the second time this ability has resolved this turn, draw a card.');
    if (!ok(a) || !ok(b) || b.effects.length !== 2 || b.effects[0].kind !== 'condition' || a.requirements.length !== 1) return null;
    return done([...a.effects, b.effects[0], { kind: 'b195B-must-next', bind: a.requirements[0].bind }], a.requirements);
  }
  return null;
}

/** effects-catalog.js / effects-b101.js gather hook: choices made as the spell or ability resolves (graveyard targets: as it is cast). */
export function gatherB208A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!(req.kind === 'b101-gy-cards' && req.b208A) && !(typeof req.kind === 'string' && req.kind.startsWith('b208A-'))) return false;
  const me = ctx.player;
  const name = ctx.sourceName || 'Card';
  const sourceId = bindings.sourceId || ctx.source?.instanceId || null;
  const row = (c, sub) => ({ id: c.instanceId, label: cardName(game, c), sub, instanceId: c.instanceId, definitionId: c.definitionId });
  const who = { ...base, cancellable: false };
  const set = v => { bindings[req.bind] = v; return true; };

  if (req.kind === 'b101-gy-cards') {
    const owners = living(game).filter(p => p.playerId !== me.playerId && (p.deck.graveyard || []).length);
    if (!owners.length) return set([]);
    const pid = owners.length === 1 ? owners[0].playerId : ask(`${key}:who`, () => ({ ...base, kind: 'choose-one', title: name, prompt: "Choose an opponent's graveyard.", options: owners.map(p => ({ id: p.playerId, label: `${p.displayName}'s graveyard (${p.deck.graveyard.length})` })) }));
    const rows = playerOf(game, pid)?.deck.graveyard || [];
    return set([].concat(ask(key, () => ({ ...base, kind: 'choose-many', title: name, prompt: 'Choose up to three cards. The first one you pick goes on top.', options: rows.map(c => row(c, 'Graveyard')), min: 0, max: Math.min(3, rows.length) })) || []));
  }
  if (req.kind === 'b208A-loot') {
    const n = Math.max(0, Number(resolveAmount(game, me.playerId, req.amount, { ...bindings, sourceId })) || 0);
    const coming = (me.deck.remainingLibrary || []).slice(0, n);
    const rows = [...(me.deck.hand || []).filter(c => c.instanceId !== sourceId).map(c => row(c, 'In your hand')), ...coming.map(c => row(c, 'You draw this'))];
    const k = Math.min(n, rows.length);
    if (!k) return set([]);
    if (k === rows.length) return set(rows.map(r => r.id));
    return set([].concat(ask(key, () => ({ ...who, private: true, kind: 'choose-many', title: name, prompt: `You draw ${coming.length}; choose ${k} card${k === 1 ? '' : 's'} to discard.`, options: rows, min: k, max: k })) || []));
  }
  if (req.kind === 'b208A-gift') {
    const milled = conditionHoldsB119B(game, me.playerId, { test: 'b119B-adamant', color: 'B', min: 3 }, { ...bindings, sourceId }) ? (me.deck.remainingLibrary || []).slice(0, 4) : [];
    const rows = [...(me.deck.graveyard || []).filter(c => isCreatureCard(game, c)).map(c => row(c, 'Your graveyard')), ...milled.filter(c => isCreatureCard(game, c)).map(c => row(c, 'You mill this'))];
    if (!rows.length) return set(null);
    return set(ask(key, () => ({ ...who, private: true, kind: 'choose-one', title: name, prompt: 'You may choose a creature card to return to the battlefield.', options: rows, allowNone: true, noneLabel: 'None' })) || null);
  }
  if (req.kind === 'b208A-deploy') {
    const fits = c => { const d = definitionFor(game, c), t = String(d?.typeLine || '').split(' // ')[0]; return /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(t) && !/\bAura\b/.test(t) && Number(d?.manaValue ?? d?.cmc ?? 0) <= req.maxMv; };
    const rows = [...(me.deck.hand || []).filter(fits).map(c => row(c, 'In your hand')), ...(me.deck.remainingLibrary || []).slice(0, 1).filter(fits).map(c => row(c, 'You draw this'))];
    if (!rows.length) return set(null);
    return set(ask(key, () => ({ ...who, private: true, kind: 'choose-one', title: name, prompt: `You may put a permanent card with mana value ${req.maxMv} or less onto the battlefield.`, options: rows, allowNone: true, noneLabel: 'None' })) || null);
  }
  if (req.kind === 'b208A-rofellos') {
    const rows = (me.deck.graveyard || []).filter(c => /\bEnchantment\b/.test(tline(game, c).split(' // ')[0])).map(c => row(c, 'Your graveyard'));
    const k = Math.min(rows.length, [].concat(bindings[req.revealBind] || []).length);
    if (!k) return set([]);
    if (k === rows.length) return set(rows.map(r => r.id));
    return set([].concat(ask(key, () => ({ ...who, kind: 'choose-many', title: name, prompt: `Return ${k} enchantment card${k === 1 ? '' : 's'} to your hand.`, options: rows, min: k, max: k })) || []));
  }
  if (req.kind === 'b208A-judgment') {
    const groups = new Map();
    for (const c of creaturesOf(game, living(game))) { const n = effectivePower(c, definitionFor(game, c), game); groups.set(n, [...(groups.get(n) || []), c]); }
    const kept = [];
    for (const [power, list] of [...groups].sort((a, b) => b[0] - a[0])) {
      const id = list.length === 1 ? list[0].instanceId : ask(`${key}:${power}`, () => ({ ...who, kind: 'choose-one', title: name, prompt: `Choose a creature with power ${power} to keep.`, options: list.map(c => row(c, playerOf(game, c.controllerId)?.displayName || '')) }));
      if (id) kept.push(id);
    }
    return set(kept);
  }
  if (req.kind === 'b208A-therapist') {
    const mine = creaturesOf(game, [me]);
    if (!mine.length) return set(null);
    const sac = ask(key, () => ({ ...who, kind: 'choose-one', title: name, prompt: 'You may sacrifice a creature.', options: mine.map(c => row(c, '')), allowNone: true, noneLabel: "Don't sacrifice" }));
    if (!sac) return set(null);
    const seen = [...new Set((game.players || []).flatMap(p => ['battlefield', 'graveyard', 'exile'].flatMap(z => p.deck?.[z] || [])).map(c => cardName(game, c)))];
    const named = String(ask(`${key}:name`, () => ({ ...who, private: true, kind: 'text', title: name, prompt: 'Choose a nonland card name.', suggestions: seen })) || '').trim();
    const targets = living(game).filter(p => canTargetPlayer(game, p, me, definitionFor(game, ctx.source || {}) || null));
    const pid = targets.length ? ask(`${key}:player`, () => ({ ...who, kind: 'choose-one', title: name, prompt: 'Target player.', options: targets.map(p => ({ id: p.playerId, label: p.displayName })) })) : null;
    return set({ sac, named, pid });
  }
  return false;
}

export function applyB208A(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);
  const moveOn = (id, to, extra = {}) => moveCard(game, id, to, { ...extra, onEvent: emit });
  if (k === 'b208A-bishop') {
    const n = exiledWith(game, bindings.sourceId).reduce((sum, c) => sum + Math.max(0, Number(effectivePower(c, definitionFor(game, c), game)) || 0), 0);
    if (!n || !fieldHit(game, bindings[effect.bind])) { notes.push('No +X/+X: there is no exiled card with power, or the target is gone.'); return; }
    run([{ kind: 'pump', bind: effect.bind, power: n, toughness: n, expires: 'cleanup' }]);
    return;
  }
  if (k === 'b208A-betrayal') {
    if (!fieldHit(game, bindings[effect.sourceBind])) { notes.push('Your creature is gone: no damage.'); return; }
    for (const id of [].concat(bindings[effect.bind] || []))
      if (fieldHit(game, id) && fieldHit(game, bindings[effect.sourceBind])) run([{ kind: 'damage-from-selected-creature', sourceId: bindings[effect.sourceBind], targetId: id, amount: { kind: 'source-power' } }]);
    return;
  }
  if (k === 'b208A-loot') {
    const n = Math.max(0, Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0);
    if (n) run([{ kind: 'draw', scope: 'you', amount: n }]);
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const card = (me?.deck?.hand || []).find(c => c.instanceId === id);
      if (!card) continue;
      const typeLine = tline(game, card), definitionId = card.definitionId, label = cardName(game, card);
      moveOn(id, 'graveyard');
      emit({ type: 'discard', playerId: controllerId, sourceId: id, definitionId, typeLine });
      notes.push(`${me.displayName} discards ${label}.`);
    }
    return;
  }
  if (k === 'b208A-gift') {
    const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'graveyard' || hit.player.playerId !== controllerId) return;
    moveOn(id, 'battlefield', { controllerId });
    if (fieldHit(game, id)) run([{ kind: 'counter', targetId: id, counter: '+1/+1', amount: 1 }]);
    return;
  }
  if (k === 'b208A-ban') {
    run([{ kind: 'create-token', amount: 1, name: "Feroz's Ban", typeLine: 'Token Artifact', oracleText: 'Creature spells cost {2} more to cast.', colors: [] }]);
    for (const id of bindings.lastCreated || []) {
      const card = fieldHit(game, id)?.card, d = card && game.cardDefinitions[card.definitionId];
      if (d?.name === "Feroz's Ban") Object.assign(d, { manaCost: '{6}', manaValue: 6, cmc: 6 });
    }
    return;
  }
  if (k === 'b208A-rofellos') {
    for (const id of [].concat(bindings[effect.bind] || [])) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') continue;
      const label = cardName(game, hit.card);
      moveOn(id, 'hand');
      notes.push(`${label} returns to your hand.`);
    }
    return;
  }
  if (k === 'b208A-judgment') {
    const kept = new Set([].concat(bindings[effect.bind] || []));
    const doomed = creaturesOf(game, living(game)).filter(c => !kept.has(c.instanceId)).map(c => c.instanceId);
    bindings.doomedB208A = doomed;
    if (doomed.length) run([{ kind: 'destroy-many', bind: 'doomedB208A' }]);
    return;
  }
  if (k === 'b208A-therapist') {
    const pick = bindings[effect.bind];
    const hit = pick ? fieldHit(game, pick.sac) : null;
    if (!hit || (hit.card.controllerId || hit.player.playerId) !== controllerId) { bindings.__notDone = true; return; }
    bindings.__notDone = false;
    notes.push(`${me.displayName} sacrifices ${cardName(game, hit.card)}.`);
    moveOn(pick.sac, 'graveyard', { moveReason: 'sacrifice' });
    if (pick.pid) run([{ kind: 'b207A-name-discard', bind: 'nameB208A', playerBind: 'playerB208A' }], { nameB208A: pick.named, playerB208A: pick.pid });
    return;
  }
  if (k === 'b208A-seance') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'exile') return;
    bindings.lastCreated = [];
    run([{ kind: 'copy-token', targetId: hit.card.instanceId, anyZone: true, except: { b180Csubtype: 'Spirit' } }]);
    if (bindings.lastCreated.length) run([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'exile-ids', fromBind: '__recent' }], requirements: [] }]);
    return;
  }
  if (k === 'b208A-amnesia') {
    const p = playerOf(game, bindings[effect.bind]);
    if (!p) return;
    const hand = (p.deck.hand || []).map(c => c.instanceId);
    for (const id of hand) {
      const card = locateCardInGame(game, id).card;
      card.faceDownExile = true;
      moveOn(id, 'exile');
      const at = locateCardInGame(game, id);
      if (at?.zone === 'exile') at.card.amnesiaB208A = bindings.sourceId;
    }
    notes.push(`${p.displayName} exiles ${hand.length} card${hand.length === 1 ? '' : 's'} face down.`);
    if (hand.length) run([{ kind: 'draw', scope: 'you', amount: hand.length }], null, p.playerId);
    return;
  }
  if (k === 'b208A-amnesia-back') {
    const ids = (game.players || []).flatMap(p => (p.deck?.exile || []).filter(c => c.amnesiaB208A === bindings.sourceId).map(c => c.instanceId));
    for (const id of ids) moveOn(id, 'hand');
    notes.push(`${ids.length} exiled card${ids.length === 1 ? ' returns' : 's return'} to hand.`);
    return;
  }
  if (k === 'b208A-total-war') {
    const p = playerOf(game, bindings.eventPlayer);
    if (!p) return;
    const attacked = new Set([...(bindings.eventAttacks || []).map(a => a.id), ...(game.combatState?.attackers || []).map(a => a.instanceId)]);
    bindings.doomedB208A = creaturesOf(game, [p]).filter(c => !c.tapped && !attacked.has(c.instanceId)
      && !/\bWall\b/.test(tline(game, c)) && Number(c.controlSinceTurn ?? c.enteredTurn ?? 0) < Number(game.turnNumber)).map(c => c.instanceId);
    if (bindings.doomedB208A.length) run([{ kind: 'destroy-many', bind: 'doomedB208A' }]);
    return;
  }
  if (k === 'b208A-same-name' || k === 'b208A-made-tokens') {
    let fits;
    if (k === 'b208A-same-name') {
      const card = locateCardInGame(game, bindings.eventCard)?.card;
      const want = card ? cardName(game, card) : null;
      fits = c => !!want && cardName(game, c) === want;
    } else fits = c => !!bindings.sourceId && (c.madeByB208A === bindings.sourceId || c.madeByB207B === bindings.sourceId);
    const ids = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.token && !c.phasedOut && fits(c)).map(c => c.instanceId));
    bindings.doomedB208A = ids;
    if (ids.length) run([{ kind: 'exile-many', bind: 'doomedB208A' }]);
    return;
  }
  if (k === 'b208A-counter') {
    const i = (game.stack || []).findIndex(x => x.id === bindings[effect.bind]);
    if (i < 0) { notes.push('It is no longer on the stack.'); return; }
    if (game.stack[i].kind === 'spell') { run([{ kind: 'counter-spell', bind: effect.bind }]); return; }
    const [obj] = game.stack.splice(i, 1);
    notes.push(`${obj.label || 'The ability'} is countered.`);
    return;
  }
  if (k === 'b208A-misinform') {
    for (const id of [].concat(bindings[effect.bind] || []).slice().reverse()) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard' || hit.player.playerId === controllerId) continue;
      notes.push(`${cardName(game, hit.card)} goes on top of its owner's library.`);
      moveOn(id, 'library', { position: 'top' });
    }
  }
}
