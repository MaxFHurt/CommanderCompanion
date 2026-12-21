// Phase 15 batch 48 (agent A): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Howl of the Horde: "When you next cast an instant or sorcery spell this turn, copy that spell. … Raid — If you attacked this turn, when you next cast … copy that spell an additional time."
//    (the older delayed copy, plus a second one behind the raid condition)
//  - Night Nurse: "Choose target permanent card in your graveyard that was put there from anywhere this turn. Return it to your hand." (b152A graveyard pick, any arrival)
//  - Gideon, Champion of Justice (0): becomes a Human Soldier creature, P/T = loyalty counters (counted as it resolves), indestructible, damage to him prevented
//  - Garruk, Veiled Butcher (-3): "Each opponent discards two cards. For each opponent who didn't discard two nonland cards this way, you draw a card."
//  - Archmage's Newt: flashback granted to an instant/sorcery card in your graveyard, {0} instead if the Newt is saddled
//  - Meticulous Excavation: "Return target permanent you control to its owner's hand. If it has unearth, instead exile it, then return that card to its owner's hand."
//  - Thief of Existence: "When you cast this spell, exile up to one target … If you do, SELF gains \"When this creature leaves the battlefield, …\"" (the grant waits on the spell and is given as it enters: ops.js)
//  - Jeleva, Nephalia's Scourge: "each player exiles the top X cards of their library, where X is the amount of mana spent to cast Jeleva" (exiled with Jeleva: moveCard links them to the source)
//  - Delif's Cone: "This turn, when target creature you control attacks and isn't blocked, you may gain life equal to its power. If you do, it assigns no combat damage this turn."
//    (a delayed watcher on that creature's 'unblocked' event, triggers.js dueDelayedTriggers -> dueB158A; a yes/no asked when it triggers)
//  - Ghost Ark: "each artifact creature card in your graveyard gains unearth {3} until end of turn" (the card's text gains an Unearth line, so legal.js offers it; phase.js cleanup takes it away)
//  - Amy Pond: "choose a suspended card you own and remove that many time counters from it" (a question before resolving; the last counter casts it as time travel does)
//  - Lockjaw: "put a +1/+1 counter on SELF. When you do, SELF and up to one other target creature you control can't be blocked this turn." (the counter, then two can't-be-blocked effects)
//  - Nightshade Assassin: "you may reveal X black cards in your hand. If you do, target creature gets -X/-X until end of turn." (a choose-any-number question of black cards; X = how many)
//  - Practical Research: "Draw four cards. Then discard two cards unless you discard an instant or sorcery card." (one question before resolving, over the hand plus the cards about to be drawn)
//  - Thought-Stalker Warlock: "Choose target opponent. If they lost life this turn, they reveal their hand, you choose a nonland card from it, and they discard that card. Otherwise, they discard a card."
//    (one question as it resolves: if they lost life this turn the caster picks a nonland card, else the opponent picks their own discard)
//  - Ancestral Communion: "When you cast this spell …, copy this spell. You may choose a new target for the copy."
import { definitionFor, locateCardInGame, moveCard, resolveAmount } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (n, sourceName) => {
  const a = String(n || '').toLowerCase(), b = String(sourceName || '').toLowerCase();
  return !!a && (a === b || (b.includes(',') && a === b.split(',')[0].trim()) || /^(?:this (?:planeswalker|permanent|card)|test card|selfname)$/.test(a));
};

/** Whole-text reader: returns a compiled result or null. */
export function wholeB158A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Howl of the Horde
  if (/^when you next cast an instant or sorcery spell this turn, copy that spell\. you may choose new targets for the copy\. raid [—-] if you attacked this turn, when you next cast an instant or sorcery spell this turn, copy that spell an additional time\. you may choose new targets for the copy\.?$/i.test(s)) {
    const a = compileFn('When you next cast an instant or sorcery spell this turn, copy that spell. You may choose new targets for the copy.', { sourceName });
    const c = compileFn('If you attacked this turn, draw a card.', { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'delay' || !ok(c) || c.effects[0]?.kind !== 'condition' || c.effects[0].skip !== 1) return null;
    return done([d, { ...c.effects[0] }, structuredClone(d)]);
  }

  // --- Night Nurse
  if (/^choose target permanent card in your graveyard that was put there from anywhere this turn\. return it to your hand\.?$/i.test(s)) {
    return done([{ kind: 'b152A-return-chosen', bind: 'b158Agy', to: 'hand', tapped: false }], [{ kind: 'b101-gy-cards', b152A: true, bind: 'b158Agy', max: 1, mine: true, fromBfTurn: true, anyArrival: true, required: true, types: 'permanent', label: 'a permanent card put into your graveyard this turn' }]);
  }

  // --- Gideon, Champion of Justice (0)
  if ((m = s.match(/^until end of turn, (.+?) becomes a human soldier creature with power and toughness each equal to the number of loyalty counters on (?:him|her|it) and gains indestructible\. (?:he|she|it)'?s still a planeswalker\. prevent all damage that would be dealt to (?:him|her|it) this turn\.?$/i)) && isSelf(m[1], sourceName)) {
    return done([
      { kind: 'set-x', amount: { kind: 'b101-source-counters', counter: 'loyalty' } },
      { kind: 'animate', bind: 'sourceId', power: 'X', toughness: 'X', addTypes: ['Creature'], subtypes: ['Human', 'Soldier'], keywords: [], colors: null, expires: 'cleanup' },
      { kind: 'grant-keyword', bind: 'sourceId', keyword: 'indestructible', enabled: true, expires: 'cleanup' },
      { kind: 'prevent-damage', bind: 'sourceId', amount: 999, expires: 'cleanup' },
    ]);
  }

  // --- Garruk, Veiled Butcher (-3)
  if (/^each opponent discards two cards\. for each opponent who didn'?t discard two nonland cards this way, you draw a card\.?$/i.test(s)) {
    const a = compileFn('Each opponent discards two cards.', { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'discard' || a.effects[0].scope !== 'each-opponent' || Number(a.effects[0].amount) !== 2) return null;
    return done([a.effects[0], { kind: 'b158A-opps-short-draw' }], a.requirements);
  }

  // --- Archmage's Newt
  if (/^target instant or sorcery card in your graveyard gains flashback until end of turn\. the flashback cost is equal to its mana cost\. that card gains flashback \{0\} until end of turn instead if (?:this creature|it) is saddled\.?$/i.test(s)) {
    return done([{ kind: 'b158A-flashback', bind: 'grave0', freeIfSaddled: true }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target instant or sorcery card in your graveyard', label: 'instant or sorcery card in your graveyard', optional: false }]);
  }

  // --- Meticulous Excavation
  if (/^return target permanent you control to its owner'?s hand\. if it has unearth, instead exile it, then return that card to its owner'?s hand\.?(?: activate only during your turn\.?)?$/i.test(s)) {
    const a = compileFn("Return target permanent you control to its owner's hand.", { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'bounce' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'b158A-bounce-unearth', bind: e.bind }], a.requirements);
  }

  // --- Thief of Existence
  if ((m = s.match(/^(exile up to one target [^"]+?)\. if you do, (.+?) gains "([^"]+)"\.?$/i)) && isSelf(m[2], sourceName)) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'exile' || !e.optionalTarget || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== e.bind) return null;
    return done([e, { kind: 'b158A-stack-grant', bind: e.bind, text: m[3] }], a.requirements);
  }

  // --- Jeleva, Nephalia's Scourge
  if ((m = s.match(/^each player exiles the top x cards of their library, where x is the amount of mana spent to cast (.+?)\.?$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'set-x', amount: { kind: 'b101-mana-spent' } }, { kind: 'b158A-each-exile-top', amount: 'X' }]);

  // --- Delif's Cone
  if (/^this turn, when target creature you control attacks and isn'?t blocked, you may gain life equal to its power\. if you do, it assigns no combat damage this turn\.?$/i.test(s))
    return done([{ kind: 'b158A-watch-unblocked', bind: 'target0' }], [{ kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }]);

  // --- Ghost Ark
  if ((m = s.match(/^each (artifact creature|creature|artifact) cards? in your graveyard gains unearth ((?:\{[^}]+\})+) until end of turn\.?$/i)))
    return done([{ kind: 'b158A-grant-unearth', types: m[1].toLowerCase().split(' '), cost: m[2] }]);

  // --- Amy Pond
  if (/^choose a suspended card you own and remove that many time counters from it\.?$/i.test(s))
    return done([{ kind: 'b158A-remove-time', bind: 'b158Asus' }], [{ kind: 'b158A-suspended-pick', bind: 'b158Asus', label: 'a suspended card you own' }]);

  // --- Lockjaw (the "if you've cast a noncreature spell this turn" of the trigger arrives as a leading condition)
  if ((m = s.match(/^(if [^,]+, )?put a \+1\/\+1 counter on (.+?)\. when you do, (.+?) and up to one other target creature you control can'?t be blocked this turn\.?$/i)) && isSelf(m[2], sourceName) && isSelf(m[3], sourceName)) {
    const a = compileFn(`${m[1] || ''}Put a +1/+1 counter on this creature. When you do, this creature can't be blocked this turn.`, { sourceName });
    const b = compileFn("Up to one other target creature you control can't be blocked this turn.", { sourceName });
    const fx = ok(a) ? [...a.effects] : [];
    const cond = m[1] ? fx.shift() : null;
    if (!ok(a) || a.requirements.length || (m[1] && (!cond || cond.kind !== 'condition' || cond.skip !== 1)) || fx.length !== 2 || fx[0].kind !== 'counter' || fx[0].bind !== 'sourceId' || fx[1].kind !== 'combat-restriction' || fx[1].bind !== 'sourceId') return null;
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'combat-restriction' || b.effects[0].restriction !== 'cant-be-blocked' || !b.effects[0].optionalTarget || b.requirements.length !== 1 || !b.requirements[0].notSource) return null;
    return done([...(cond ? [{ ...cond, skip: 3 }] : []), ...fx, b.effects[0]], b.requirements);   // the whole sentence is under the condition
  }

  // --- Nightshade Assassin
  if ((m = s.match(/^you may reveal x (white|blue|black|red|green) cards in your hand\. if you do, target creature gets -x\/-x until end of turn\.?$/i))) {
    const a = compileFn('Target creature gets -X/-X until end of turn.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'pump' || e.power !== '-X' || e.toughness !== '-X' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].bind !== e.bind) return null;
    return done([{ kind: 'b158A-reveal-count', bind: 'b158Arev', skip: 1 }, e], [...a.requirements, { kind: 'b158A-reveal-pick', bind: 'b158Arev', color: m[1].toLowerCase(), label: `reveal any number of ${m[1].toLowerCase()} cards from your hand (X)` }]);
  }

  // --- Practical Research
  if ((m = s.match(/^draw (a|one|two|three|four|five|six|seven) cards?\. then discard (a|one|two|three|four) cards? unless you discard an? (instant or sorcery|creature|land|artifact|enchantment|planeswalker) card\.?$/i))) {
    const d = compileFn(`Draw ${m[1]} ${/^(a|one)$/i.test(m[1]) ? 'card' : 'cards'}.`, { sourceName });
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].scope !== 'you' || d.requirements.length) return null;
    const draw = NUMW[m[1].toLowerCase()], n = NUMW[m[2].toLowerCase()];
    return done([d.effects[0], { kind: 'b158A-discard-unless', bind: 'b158Adu' }], [{ kind: 'b158A-discard-unless', bind: 'b158Adu', draw, n, filter: m[3].toLowerCase(), label: `discard ${n} card${n === 1 ? '' : 's'}, or one ${m[3].toLowerCase()} card` }]);
  }

  // --- Thought-Stalker Warlock
  if (/^choose target opponent\. if they lost life this turn, they reveal their hand, you choose a nonland card from it, and they discard that card\. otherwise, they discard a card\.?$/i.test(s))
    return done([{ kind: 'b158A-warlock', playerBind: 'player0', bind: 'b158Awl' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }, { kind: 'b158A-warlock-pick', bind: 'b158Awl', playerBind: 'player0', label: "a nonland card from the opponent's hand, or their own discard" }]);

  // --- Ancestral Communion: the cast trigger's copy (the spell is still on the stack)
  if (/^copy this spell\. you may choose a new target for the copy\.?$/i.test(s)) return done([{ kind: 'b158A-copy-this-spell' }]);

  return null;
}

/** Effects. Returns true when handled. */
export function applyB158A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b158A-')) return false;
  const nameOf = c => definitionFor(game, c)?.name || 'A card';
  if (k === 'b158A-opps-short-draw') {
    // one card for each opponent that did not discard two nonland cards (from the cards just discarded)
    const ids = new Set([].concat(bindings.discardedCards || []));
    let n = 0;
    for (const p of game.players || []) {
      if (p.eliminated || p.playerId === controllerId) continue;
      const nonland = (p.deck.graveyard || []).filter(c => ids.has(c.instanceId) && !/\bLand\b/.test(String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0])).length;
      if (nonland < 2) n++;
    }
    if (!n) { notes.push('Every opponent discarded two nonland cards.'); return true; }
    applyFx([{ kind: 'draw', scope: 'you', amount: n }]);
    return true;
  }
  if (k === 'b158A-flashback') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in the graveyard.'); return true; }
    const src = locateCardInGame(game, bindings.sourceId)?.card;
    const free = !!effect.freeIfSaddled && !!src && src.saddledTurn === game.turnNumber;
    hit.card.grantedFlashback = { turn: game.turnNumber, playerId: controllerId, ...(free ? { cost: '{0}' } : {}) };
    notes.push(`${nameOf(hit.card)} gains flashback${free ? ' {0}' : ''} until end of turn.`);
    return true;
  }
  if (k === 'b158A-bounce-unearth') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('It is no longer on the battlefield.'); return true; }
    const d = definitionFor(game, hit.card);
    if (/\bunearth\b/i.test(`${d?.oracleText || ''} ${(d?.keywords || []).join(' ')}`)) {
      const id = hit.card.instanceId, nm = nameOf(hit.card);
      moveCard(game, id, 'exile', { onEvent: emit });
      const again = locateCardInGame(game, id);
      if (again && again.zone === 'exile') moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${nm} is exiled, then returned to its owner's hand.`);
      return true;
    }
    applyFx([{ kind: 'bounce', bind: effect.bind }]);
    return true;
  }
  if (k === 'b158A-stack-grant') {
    // "If you do, <this> gains "…"": only when the chosen permanent really went to exile
    const ex = locateCardInGame(game, bindings[effect.bind]);
    if (!bindings[effect.bind] || !ex || ex.zone !== 'exile') { notes.push('Nothing was exiled, so no ability is gained.'); return true; }
    const onStack = (game.stack || []).find(x => x?.kind === 'spell' && x.card?.instanceId === bindings.sourceId);
    if (onStack) { onStack.grantsB158A = [...(onStack.grantsB158A || []), effect.text]; notes.push(`${nameOf(onStack.card)} gains "${effect.text}".`); return true; }
    const me = locateCardInGame(game, bindings.sourceId);
    if (me && me.zone === 'battlefield') {
      me.card.temporaryGrants = [...(me.card.temporaryGrants || []), { text: effect.text, until: 'permanent', turn: game.turnNumber }];
      me.card.grantedText = [...(me.card.grantedText || []), effect.text];
      notes.push(`${nameOf(me.card)} gains "${effect.text}".`);
    }
    return true;
  }
  if (k === 'b158A-each-exile-top') {
    const n = Math.max(0, Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0);
    const seats = (game.players || []).filter(p => !p.eliminated);
    const at = Math.max(0, seats.findIndex(p => p.playerId === (game.activePlayerId || controllerId)));
    for (const p of [...seats.slice(at), ...seats.slice(0, at)]) {
      let got = 0;
      for (let i = 0; i < n; i++) { const c = p.deck.remainingLibrary[0]; if (!c) break; moveCard(game, c.instanceId, 'exile', { onEvent: emit }); got++; }
      notes.push(`${p.displayName} exiles the top ${got} card${got === 1 ? '' : 's'} of their library.`);
    }
    return true;
  }
  if (k === 'b158A-watch-unblocked') {
    const id = [].concat(bindings[effect.bind] || [])[0], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is gone, so nothing is watched.'); return true; }
    const src = locateCardInGame(game, bindings.sourceId)?.card, turn = Number(game.turnNumber || 0);
    game.delayedTriggers = [...(game.delayedTriggers || []), {
      id: `delayed:${Date.now()}:${Math.random()}`, controllerId, ownerId: controllerId, sourceId: bindings.sourceId || null, sourceDefinitionId: src?.definitionId || null,
      sourceName: (src && definitionFor(game, src)?.name) || "Delif's Cone",
      when: { event: 'unblocked', afterTurn: turn - 1, b158A: { cardId: id, untilTurn: turn } },
      effects: [{ kind: 'condition', test: 'chosen', bind: 'mayDo0', skip: 2 }, { kind: 'life', scope: 'you', amount: { kind: 'event-card-power' }, deltaSign: 1 }, { kind: 'b158A-no-damage', bind: 'eventCard' }],
      requirements: [{ kind: 'yes-no', bind: 'mayDo0', label: 'gain life equal to its power? (it then assigns no combat damage this turn)' }],
    }];
    notes.push(`${nameOf(hit.card)} is watched until end of turn.`);
    return true;
  }
  if (k === 'b158A-no-damage') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (hit && hit.zone === 'battlefield') hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'no-combat-damage', expires: 'cleanup' }];
    notes.push('It assigns no combat damage this turn.');
    return true;
  }
  if (k === 'b158A-grant-unearth') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    let n = 0;
    for (const c of me?.deck?.graveyard || []) {
      const tl = String(definitionFor(game, c)?.typeLine || '').split('\u2014')[0];
      if (!effect.types.every(t => new RegExp(`\\b${t}\\b`, 'i').test(tl))) continue;
      const line = `Unearth ${effect.cost}`;
      if ((c.grantedText || []).includes(line)) continue;
      c.grantedText = [...(c.grantedText || []), line]; c.b158AUnearth = true; n++;   // phase.js cleanup removes it again
    }
    notes.push(n ? `${n} card${n === 1 ? '' : 's'} in your graveyard gain${n === 1 ? 's' : ''} unearth ${effect.cost} until end of turn.` : 'No card gains unearth.');
    return true;
  }
  if (k === 'b158A-remove-time') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const hit = bindings[effect.bind] && locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'exile' || !hit.card.suspended || Number(hit.card.counters?.time || 0) < 1 || hit.card.ownerId && hit.card.ownerId !== controllerId) { notes.push('There is no suspended card to remove counters from.'); return true; }
    const card = hit.card, n = Math.max(0, Number(bindings.eventAmount || 0)), had = Number(card.counters.time || 0), took = Math.min(n, had);
    card.counters.time = had - took;
    notes.push(`${nameOf(card)} loses ${took} time counter${took === 1 ? '' : 's'}.`);
    emit({ type: 'counter-removed', sourceId: card.instanceId, controllerId, counter: 'time', amount: took });
    // the last time counter removed from a suspended card: it is cast without paying its mana cost (as time travel does)
    if (card.counters.time === 0 && game.flow && !game.flow.freeCast) { delete card.counters.time; card.suspendCast = true; game.flow.freeCast = { playerId: me.playerId, instanceId: card.instanceId }; notes.push(`${nameOf(card)} may be cast without paying its mana cost.`); }
    return true;
  }
  if (k === 'b158A-reveal-count') {
    const picked = [].concat(bindings[effect.bind] || []).filter(Boolean);
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const real = picked.filter(id => (me?.deck?.hand || []).some(c => c.instanceId === id));   // still in hand
    bindings.X = real.length;
    if (!real.length) { bindings.skipEffects = effect.skip || 0; notes.push('No cards were revealed.'); return true; }
    notes.push(`${me?.displayName || 'You'} reveal${me ? 's' : ''} ${real.map(id => nameOf(me.deck.hand.find(c => c.instanceId === id))).join(', ')}.`);
    return true;
  }
  if (k === 'b158A-discard-unless') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const ids = [].concat(bindings[effect.bind] || []).filter(id => (me?.deck?.hand || []).some(c => c.instanceId === id));   // only what is still in hand (a card never drawn is not discarded)
    if (!ids.length) { notes.push('Nothing is discarded.'); return true; }
    applyFx([{ kind: 'discard', scope: 'you', amount: ids.length, cardIds: ids }]);
    return true;
  }
  if (k === 'b158A-warlock') {
    const q = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    const ids = [].concat(bindings[effect.bind] || []).filter(id => (q?.deck?.hand || []).some(c => c.instanceId === id));
    if (!q || !ids.length) { notes.push('No card is discarded.'); return true; }
    applyFx([{ kind: 'discard', scope: 'you', playerId: q.playerId, amount: ids.length, cardIds: ids }]);
    return true;
  }
  if (k === 'b158A-copy-this-spell') {
    if (bindings.eventStackId) applyFx([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, retarget: true }]);
    else applyFx([{ kind: 'copy-self', retarget: true }]);
    return true;
  }
  return false;
}

/** triggers.js dueDelayedTriggers: null when `d` is not one of these watchers; otherwise whether it is due now and whether it stays. */
export function dueB158A(game, d, event) {
  const w = d?.when?.b158A;
  if (!w) return null;
  if (Number(game.turnNumber || 0) > Number(w.untilTurn || 0)) return { due: false, keep: false };   // "this turn" is over
  const hit = event?.type === 'unblocked' && event.sourceId === w.cardId;
  return { due: hit, keep: true };   // it can be unblocked again in an extra combat this turn
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB158A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b158A-reveal-pick') {
    const me = ctx?.player, C = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[req.color];
    const rows = (me?.deck?.hand || []).filter(c => (util.defOf(game, c)?.colors || []).includes(C) && c.instanceId !== bindings.sourceId);
    if (!rows.length) { bindings[req.bind] = []; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', private: false, title, prompt: `Reveal any number of ${req.color} cards from your hand. X is how many (none: nothing happens).`, min: 0, max: rows.length, options: rows.map(c => util.cardOption(game, c, me, 'Your hand')) }));
    return true;
  }
  if (req.kind === 'b158A-warlock-pick') {
    const q = util.playerById(game, bindings[req.playerBind]), me = ctx?.player;
    if (!q) { bindings[req.bind] = []; return true; }
    const T = game.b114Tally, lost = T && T.turn === Number(game.turnNumber || 0) ? Number(T.lifeLost?.[q.playerId] || 0) : 0;
    const hand = q.deck.hand || [];
    if (lost > 0) {   // they lost life this turn: they reveal their hand and the caster chooses a nonland card
      const fits = hand.filter(c => !/\bLand\b/.test(String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]));
      if (!fits.length) { bindings[req.bind] = []; return true; }
      bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title: `${ctx.sourceName} — ${q.displayName}'s hand`, prompt: `${q.displayName} lost life this turn, so they reveal their hand. Choose a nonland card; they discard it.`,
        options: hand.map(c => ({ ...util.cardOption(game, c, q, util.defOf(game, c)?.typeLine || ''), disabled: !fits.includes(c) })), min: 1, max: 1 }));
      return true;
    }
    if (!hand.length) { bindings[req.bind] = []; return true; }
    if (hand.length === 1) { bindings[req.bind] = [hand[0].instanceId]; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', private: true, title: `${ctx.sourceName} — Discard`, prompt: `${q.displayName}: choose a card to discard.`, options: hand.map(c => util.cardOption(game, c, q, 'Your hand')), min: 1, max: 1 }));
    return true;
  }
  if (req.kind === 'b158A-discard-unless') {
    const me = ctx?.player, coming = (me?.deck?.remainingLibrary || []).slice(0, Number(req.draw || 0));
    const hand = [...(me?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId), ...coming];
    const fits = c => { const tl = String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]; return req.filter === 'instant or sorcery' ? /\b(?:Instant|Sorcery)\b/.test(tl) : new RegExp(`\\b${req.filter}\\b`, 'i').test(tl); };
    const opt = c => util.cardOption(game, c, me, coming.includes(c) ? 'You draw this' : 'Your hand');
    if (!hand.length) { bindings[req.bind] = []; return true; }
    const special = hand.filter(fits);
    if (special.length) {
      const pick = ask(`${key}:unless`, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title, prompt: `Discard ${req.n === 1 ? 'a card' : `${req.n} cards`}, unless you discard one ${req.filter} card instead.`,
        options: [{ id: '__many', label: `Discard ${req.n} card${req.n === 1 ? '' : 's'}` }, ...special.map(c => ({ ...opt(c), sub: `Discard only this ${req.filter} card` }))] }));
      if (pick && pick !== '__many') { bindings[req.bind] = [pick]; return true; }
    }
    const need = Math.min(Number(req.n || 1), hand.length);
    bindings[req.bind] = need === hand.length ? hand.map(c => c.instanceId) : [].concat(ask(`${key}:many`, () => ({ ...base, cancellable: false, kind: 'choose-many', private: true, title, prompt: `Choose ${need} card${need === 1 ? '' : 's'} to discard (including the cards you are about to draw).`, options: hand.map(opt), min: need, max: need })));
    return true;
  }
  if (req.kind !== 'b158A-suspended-pick') return false;
  const me = ctx?.player, rows = (me?.deck?.exile || []).filter(c => c.suspended && Number(c.counters?.time || 0) > 0 && (!c.ownerId || c.ownerId === me.playerId));
  if (!rows.length) { bindings[req.bind] = null; return true; }
  bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: 'Choose a suspended card you own.', options: rows.map(c => util.cardOption(game, c, me, `${Number(c.counters.time)} time counter${Number(c.counters.time) === 1 ? '' : 's'}`)) }));
  return true;
}
