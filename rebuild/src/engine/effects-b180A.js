// Phase 14 batch 70 (agent A, fourth pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Grist, the Hunger Tide +1: create the Insect, mill a card; while the milled card is an Insect card, a loyalty counter and again.
//  - Ram Through: the bite; with trample, the damage beyond lethal is dealt to the other creature's controller.
//  - Painful Quandary: "That player loses 5 life unless they discard a card." (that player is asked)
//  - Thousand-Year Storm: one copy per instant or sorcery spell you cast earlier this turn (priorMineB180A, transactions.js).
//  - Koma, Cosmos Serpent: "Tap target permanent. Its activated abilities can't be activated this turn."
//  - Perpetual Timepiece: "Shuffle any number of target cards from your graveyard into your library."
//  - Scheming Symmetry: two different target players, each searches and puts the card on top (ops.js their-search).
//  - Rise of the Witch-king: each player sacrifices a creature; if you did, you may return another permanent card.
//  - Drakuseth: 4 damage to any target and 3 to each of up to two other targets.
//  - Ocelot Pride / Renewed Solidarity: copies of your tokens that entered this turn (with the city's blessing / of the chosen type).
//  - Eladamri, Korvecdal: reveal a creature card from your hand, or the top card of your library.
//  - Finale of Revelation: X 10 or more shuffles the graveyard in first, untaps up to five lands, no maximum hand size.
//  - Avatar's Wrath: airbend every creature but the one chosen;
//    opponents can't cast spells from anywhere but their hands until your next turn (casting.js, phase.js).
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { cardHasKeyword, effectivePower, effectiveToughness } from './combat.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const typeOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');
const nameOf = (game, card) => definitionFor(game, card)?.name || 'a card';
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const selfRe = sourceName => { const full = String(sourceName || ''); return `(?:${[...new Set([full, full.split(',')[0], 'this creature', 'this spell'])].filter(Boolean).map(esc).join('|')})`; };
const PERMANENT = /\b(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)\b/;

/** Single-clause reader (compileSingleClauseRaw). */
export function compileB180A(c) {
  const s = norm(c).replace(/\.$/, '');
  if (/^until your next turn, your opponents can't cast spells from anywhere other than their hands$/i.test(s)) return done([{ kind: 'b180A-hand-only' }]);
  if (/^if you have the city's blessing, for each token you control that entered this turn, create a token that's a copy of it$/i.test(s)) return done([{ kind: 'b180A-token-copies', need: 'blessing' }]);
  if (/^for each token you control of the chosen type that entered this turn, create a token that's a copy of it$/i.test(s)) return done([{ kind: 'b180A-token-copies', need: 'chosen-type' }]);
  return null;
}

/** Avatar's Wrath's first sentence, which the general reader took as one long target description with no effect. */
function wrathAirbend(s, c, sourceName) {
  const m = s.match(new RegExp(`^choose up to one target creature, then airbend all other creatures(\\. until your next turn, your opponents can't cast spells from anywhere other than their hands(?:\\. exile ${selfRe(sourceName)})?)?$`, 'i'));
  if (!m) return null;
  const r = c('Airbend target creature.');
  const e = r?.effects?.[0], q = r?.requirements?.[0];
  if (!ok(r) || r.effects.length !== 1 || e.kind !== 'b123B-airbend' || r.requirements.length !== 1 || q.bind !== e.bind) return null;
  const rest = m[1] ? c(`${m[1].replace(/^\. /, '').replace(/^u/, 'U')}.`) : null;
  if (m[1] && (!ok(rest) || rest.requirements.length || !rest.effects.some(x => x.kind === 'b180A-hand-only'))) return null;
  return done([{ kind: 'b180A-airbend-others', bind: 'sparedB180A', airbend: e }, ...(rest ? rest.effects : [])], [{ ...q, bind: 'sparedB180A', optional: true, label: 'up to one creature to spare' }]);
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB180A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  const spare = wrathAirbend(s, c, sourceName);
  if (spare) return spare;

  if (/^create a 1\/1 black and green insect creature token, then mill a card\. if an insect card was milled this way, put a loyalty counter on grist and repeat this process$/i.test(s)) {
    const t = c('Create a 1/1 black and green Insect creature token.');
    return ok(t) && t.effects.length === 1 && t.effects[0].kind === 'create-token' ? done([{ kind: 'b180A-grist', token: t.effects[0] }]) : null;
  }

  if (/^target creature you control deals damage equal to its power to target creature you don't control\. if the creature you control has trample, excess damage is dealt to that creature's controller instead$/i.test(s)) {
    const r = c("Target creature you control deals damage equal to its power to target creature you don't control.");
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'damage-from-selected-creature' || r.requirements.length !== 2) return null;
    return done([{ kind: 'b180A-ram', sourceBind: e.sourceBind, targetBind: e.targetBind }], r.requirements);
  }

  if ((m = s.match(/^that player loses (\d+) life unless they discard a card$/i))) {
    const spec = { kind: 'b180A-unless-discard', bind: 'unlessB180A', playerBind: 'eventPlayer', amount: Number(m[1]) };
    return done([{ ...spec }], [{ ...spec }]);
  }

  if (/^copy it for each other instant and sorcery spell you've cast before it this turn\. you may choose new targets for the copies$/i.test(s)) return done([{ kind: 'b180A-storm-copies' }]);

  if (/^tap target permanent\. its activated abilities can't be activated this turn$/i.test(s)) {
    const r = c('Tap target permanent.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || !e.bind || r.requirements.length !== 1 || r.requirements[0].bind !== e.bind) return null;
    return done([e, { kind: 'b175A-no-activate', bind: e.bind }], r.requirements);
  }

  if (/^shuffle any number of target cards from your graveyard into your library$/i.test(s)) {
    const r = c('Shuffle up to three target cards from your graveyard into your library.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b171C-shuffle-in' || r.requirements.length !== 1) return null;
    return done(r.effects, [{ ...r.requirements[0], max: 99, label: 'any number of cards in your graveyard' }]);
  }

  if (/^choose two target players\. each of them searches their library for a card, then shuffles and puts that card on top$/i.test(s)) {
    const reqs = [{ kind: 'player', bind: 'playerAB180A', scope: 'player', label: 'first target player' },
      { kind: 'player', bind: 'playerBB180A', scope: 'player', label: 'second target player', excludeBind: 'playerAB180A' }];
    return done([{ kind: 'their-search', playersB180A: reqs.map(r => r.bind), filter: 'any card', toTop: true, optional: false }], reqs);
  }

  if (/^each player sacrifices a creature(?: of their choice)?\. if you sacrificed a creature this way, you may return another permanent card from your graveyard to the battlefield$/i.test(s)) {
    const r = c('Each player sacrifices a creature.');
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'sacrifice-many' || r.requirements.length !== 1) return null;
    const back = { kind: 'b180A-witch-king', bind: 'returnB180A', sacBind: e.bind };
    return done([{ kind: 'b180A-note-creatures' }, e, back], [...r.requirements, { ...back }]);
  }

  if ((m = s.match(new RegExp(`^${selfRe(sourceName)} deals (\\d+) damage to any target and (\\d+) damage to each of up to two other targets$`, 'i')))) {
    const first = { kind: 'target', bind: 'targetB180A', scope: 'any target', label: `${m[1]} damage` };
    const rest = { kind: 'multi-target', bind: 'othersB180A', scope: 'any target', min: 0, max: 2, excludeBind: 'targetB180A', label: `up to two other targets for ${m[2]} damage each` };
    return done([{ kind: 'b180A-split-damage', bind: 'targetB180A', others: 'othersB180A', amount: Number(m[1]), rest: Number(m[2]), sourceName }], [first, rest]);
  }

  if (/^reveal a card from your hand or the top card of your library\. if you reveal a creature card this way, put it onto the battlefield(?:\. activate only during your turn)?$/i.test(s)) {   // legal.js enforces the restriction
    const spec = { kind: 'b180A-reveal-creature', bind: 'revealB180A' };
    return done([{ ...spec }], [{ ...spec }]);
  }

  if ((m = s.match(new RegExp(`^draw x cards\\. if x is 10 or more, instead shuffle your graveyard into your library, draw x cards, untap up to five lands, and you have no maximum hand size for the rest of the game(\\. exile ${selfRe(sourceName)})?$`, 'i')))) {
    const d = c('Draw X cards.');
    const x = m[1] ? c(`Exile ${sourceName}.`) : null;
    if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || (m[1] && (!ok(x) || x.requirements.length))) return null;
    const spec = { kind: 'b180A-finale', bind: 'landsB180A' };
    return done([{ ...spec, draw: d.effects[0] }, ...(x ? x.effects : [])], [...d.requirements, { ...spec }]);
  }
  return null;
}

/**
 * ops.js, activation costs that were never paid: "Exile this artifact" (Perpetual Timepiece) and
 * "Tap two untapped creatures you control" (Eladamri). `tap` is null when the cost has no such part.
 */
export function extraCostsB180A(cost, name) {
  const full = String(name || '').split(' // ')[0];
  const names = ['this (?:artifact|creature|enchantment|land|permanent|token|Aura|Equipment|Vehicle)', ...[full, full.split(',')[0]].filter(Boolean).map(esc)];
  const exileSelf = new RegExp(`(?:^|, )Exile (?:${names.join('|')})(?=, |$)`, 'i').test(String(cost || ''));
  const m = String(cost || '').match(/(?:^|, )[Tt]ap (an|another|two|three|four|five|six|seven|\d+) untapped (creatures?|artifacts?|lands?|[A-Z][a-z]+) you control(?=, |$)/);
  if (!m) return { exileSelf, tap: null };
  const n = { an: 1, another: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 }[m[1].toLowerCase()] ?? Number(m[1]);
  const word = m[2] === 'Elves' ? 'Elf' : m[2] === 'Dwarves' ? 'Dwarf' : m[2].replace(/s$/, '');
  return { exileSelf, tap: { n, word, another: m[1].toLowerCase() === 'another' } };
}
/** May this permanent be tapped for "Tap N untapped <word> you control"? */
export function fitsTapCostB180A(def, word) {
  const type = String(def?.typeLine || ''), w = new RegExp(`\\b${esc(word)}\\b`, 'i');
  return w.test(type) || (/^[A-Z]/.test(word) && /\bCreature\b|\bKindred\b/.test(type) && /(?:^|\n)Changeling\b/.test(String(def?.oracleText || '')));
}

/** triggers.js / casting.js: why this player can't cast from that zone (Avatar's Wrath), or null. */
export function handLockB180A(game, player, card) {
  if (!(game.handLocksB180A || []).some(l => l.by !== player.playerId)) return null;
  const inHand = (player.deck?.hand || []).some(x => x.instanceId === card?.instanceId);
  return inHand ? null : "Avatar's Wrath: you can't cast spells from anywhere other than your hand.";
}

const isCreatureType = (game, card, type) => {
  const d = definitionFor(game, card);
  return new RegExp(`\\b${esc(type)}\\b`, 'i').test(String(d?.typeLine || '').split('—')[1] || '') || (/\bCreature\b|\bKindred\b/.test(d?.typeLine || '') && /(?:^|\n)Changeling\b/.test(String(d?.oracleText || '')));
};
const myCreatures = p => game => (p?.deck?.battlefield || []).filter(c => /\bCreature\b/.test(typeOf(game, c).split('—')[0]));

/** Apply: returns true when it handled the effect. */
export function applyB180A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  const me = playerOf(game, controllerId);

  if (k === 'b180A-grist') {
    for (let guard = 0; guard < 500; guard++) {
      run([{ ...effect.token }]);
      const top = me.deck.remainingLibrary[0];
      run([{ kind: 'mill', scope: 'you', amount: 1 }]);
      if (!top) break;
      // Grist is itself an Insect creature card while not on the battlefield.
      const insect = /\bCreature\b|\bKindred\b/.test(typeOf(game, top)) && isCreatureType(game, top, 'Insect') || /^Grist, the Hunger Tide\b/.test(nameOf(game, top));
      if (!insect) break;
      run([{ kind: 'counter', bind: 'sourceId', counter: 'loyalty', amount: 1 }]);
    }
    return true;
  }

  if (k === 'b180A-ram') {
    const src = locateCardInGame(game, bindings[effect.sourceBind]), tgt = locateCardInGame(game, bindings[effect.targetBind]);
    if (!src || src.zone !== 'battlefield') { notes.push('The creature you control is no longer on the battlefield.'); return true; }
    if (!tgt || tgt.zone !== 'battlefield') { notes.push('The target creature is no longer on the battlefield.'); return true; }
    const sd = definitionFor(game, src.card), td = definitionFor(game, tgt.card), power = Math.max(0, Number(effectivePower(src.card, sd, game)) || 0);
    const need = Math.max(0, Number(effectiveToughness(tgt.card, td, game)) - Number(tgt.card.damageMarked || 0));
    const lethal = cardHasKeyword(src.card, sd, 'deathtouch', game) ? Math.min(1, need) : need;
    const hit = cardHasKeyword(src.card, sd, 'trample', game) ? Math.min(power, lethal) : power;
    const owner = tgt.card.controllerId || tgt.player.playerId;
    if (power - hit > 0) run([{ kind: 'damage-from-selected-creature', sourceId: src.card.instanceId, targetId: owner, amount: power - hit }]);
    if (hit > 0) run([{ kind: 'damage-from-selected-creature', sourceId: src.card.instanceId, targetId: tgt.card.instanceId, amount: hit }]);
    return true;
  }

  if (k === 'b180A-unless-discard') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who || who.eliminated) return true;
    const a = (bindings[effect.bind] || {})[who.playerId];
    if (a && who.deck.hand.some(c => c.instanceId === a)) run([{ kind: 'discard', playerId: who.playerId, amount: 1, cardIds: [a] }]);
    else {
      bindings.__b180Aw = who.playerId;
      run([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, playerId: who.playerId }]);
    }
    return true;
  }

  if (k === 'b180A-storm-copies') {
    const obj = (game.stack || []).find(x => x.id === bindings.eventStackId);
    if (!obj) { notes.push('That spell is no longer on the stack.'); return true; }
    const n = Number(obj.priorMineB180A || 0);
    if (n < 1) { notes.push('No other instant or sorcery was cast before it this turn, so there are no copies.'); return true; }
    run([{ kind: 'copy-stack', bind: 'eventStackId', soft: true, times: n, retarget: true }]);
    return true;
  }

  if (k === 'b180A-note-creatures') { bindings.__b180Amine = myCreatures(me)(game).map(c => c.instanceId); return true; }
  if (k === 'b180A-witch-king') {
    const before = bindings.__b180Amine || [], now = new Set((me.deck.battlefield || []).map(c => c.instanceId));
    const chosen = [].concat((bindings[effect.sacBind] || {})[controllerId] || []);
    if (!before.some(id => !now.has(id) && chosen.includes(id))) { notes.push('You sacrificed no creature.'); return true; }
    const id = bindings[effect.bind];
    if (!id) return true;
    const hit = locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard' || chosen.includes(id) || !me.deck.graveyard.some(c => c.instanceId === id) || !PERMANENT.test(typeOf(game, hit.card))) return true;
    run([{ kind: 'return-from-graveyard', bind: effect.bind, to: 'battlefield' }]);
    return true;
  }

  if (k === 'b180A-split-damage') {
    const list = [[bindings[effect.bind], effect.amount], ...[].concat(bindings[effect.others] || []).filter(id => id !== bindings[effect.bind]).slice(0, 2).map(id => [id, effect.rest])];
    for (const [id, amount] of list) {
      const hit = id && !playerOf(game, id) ? locateCardInGame(game, id) : null;
      if (!id || (!playerOf(game, id) && hit?.zone !== 'battlefield')) continue;   // that target is gone: the others still take their damage
      bindings.__b180Ad = id;
      run([{ kind: 'damage', amount, bind: '__b180Ad', sourceName: effect.sourceName }]);
    }
    return true;
  }

  if (k === 'b180A-token-copies') {
    let type = null;
    if (effect.need === 'blessing') {
      const src = locateCardInGame(game, bindings.sourceId)?.card;
      if (!me.citysBlessing && (me.deck.battlefield || []).length >= 10 && /(?:^|\n)\s*Ascend\b/i.test(String(definitionFor(game, src)?.oracleText || ''))) me.citysBlessing = true;
      if (!me.citysBlessing) return true;
    } else {
      type = String(locateCardInGame(game, bindings.sourceId)?.card?.chosenCreatureType || '');
      if (!type) { notes.push('No creature type was chosen.'); return true; }
    }
    const tokens = (me.deck.battlefield || []).filter(c => c.token && c.enteredTurn === game.turnNumber && (!type || isCreatureType(game, c, type))).map(c => c.instanceId);
    for (const id of tokens) { bindings.__b180Ac = id; run([{ kind: 'copy-token', bind: '__b180Ac' }]); }
    return true;
  }

  if (k === 'b180A-reveal-creature') {
    const chosen = [].concat(bindings[effect.bind] || [])[0];
    let card = chosen ? me.deck.hand.find(c => c.instanceId === chosen) : me.deck.remainingLibrary[0];
    if (!card) { notes.push('There is no card to reveal.'); return true; }
    notes.push(`${me.displayName} reveals ${nameOf(game, card)}.`);
    if (/\bCreature\b/.test(typeOf(game, card).split('—')[0].split('//')[0])) moveCard(game, card.instanceId, 'battlefield', { controllerId, onEvent: emit });
    return true;
  }

  if (k === 'b180A-finale') {
    const big = Number(bindings.X || 0) >= 10;
    if (big) {
      const lib = me.deck.remainingLibrary;
      for (const c of me.deck.graveyard.splice(0)) { c.zone = 'library'; lib.push(c); }
      for (let j = lib.length - 1; j > 0; j--) { const r = Math.floor(Math.random() * (j + 1)); [lib[j], lib[r]] = [lib[r], lib[j]]; }
      notes.push(`${me.displayName} shuffles their graveyard into their library.`);
    }
    run([{ ...effect.draw }]);
    if (big) {
      for (const id of [].concat(bindings[effect.bind] || []).slice(0, 5)) {
        const hit = locateCardInGame(game, id);
        if (hit?.zone === 'battlefield' && /\bLand\b/.test(typeOf(game, hit.card))) run([{ kind: 'untap', bind: (bindings.__b180Al = id, '__b180Al') }]);
      }
      run([{ kind: 'no-max-hand-size' }]);
    }
    return true;
  }

  if (k === 'b180A-airbend-others') {
    const spared = bindings[effect.bind] || null;
    const others = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => c.instanceId !== spared && /\bCreature\b/.test(typeOf(game, c).split('—')[0])).map(c => c.instanceId));
    for (const id of others) { if (locateCardInGame(game, id)?.zone !== 'battlefield') continue; bindings.__b180Aa = id; run([{ ...effect.airbend, bind: '__b180Aa' }]); }
    return true;
  }

  if (k === 'b180A-hand-only') {
    game.handLocksB180A = [...(game.handLocksB180A || []).filter(l => l.by !== controllerId), { by: controllerId }];
    notes.push("Until your next turn, your opponents can't cast spells from anywhere other than their hands.");
    return true;
  }
  return false;
}

/** Questions asked for the effect (effects-catalog.js). */
export function gatherB180A(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx?.player, name = ctx?.sourceName || 'Effect';

  if (req.kind === 'b180A-unless-discard') {
    const q = playerOf(game, bindings[req.playerBind]);
    const hand = q?.deck?.hand || [];
    let id = null;
    if (hand.length) {
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, private: true, kind: 'choose-many', title: `${name} — ${q.displayName}`, prompt: `Discard a card, or choose none and lose ${req.amount} life.`, options: hand.map(c => util.cardOption(game, c, q, 'Your hand')), min: 0, max: 1 }));
      id = [].concat(pick || [])[0] || null;
    }
    if (q) bindings[req.bind] = { [q.playerId]: id };
    return true;
  }

  if (req.kind === 'b180A-witch-king') {
    const rows = (me.deck.graveyard || []).filter(c => PERMANENT.test(typeOf(game, c).split('—')[0].split('//')[0]));
    const sacrificing = [].concat((bindings[req.sacBind] || {})[me.playerId] || []).length > 0;
    let id = null;
    if (sacrificing && rows.length) id = [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: 'You may return another permanent card from your graveyard to the battlefield.', options: rows.map(c => util.cardOption(game, c, me, 'Your graveyard')), min: 0, max: 1 })) || [])[0] || null;
    bindings[req.bind] = id;
    return true;
  }

  if (req.kind === 'b180A-reveal-creature') {
    const rows = (me.deck.hand || []).filter(c => /\bCreature\b/.test(typeOf(game, c).split('—')[0].split('//')[0]));
    let id = null;
    if (rows.length) id = [].concat(ask(key, () => ({ ...base, private: true, kind: 'choose-many', title, prompt: 'Reveal a creature card from your hand, or choose none to reveal the top card of your library.', options: rows.map(c => util.cardOption(game, c, me, 'Your hand')), min: 0, max: 1 })) || [])[0] || null;
    bindings[req.bind] = id;
    return true;
  }

  if (req.kind === 'b180A-finale') {
    let ids = [];
    if (Number(bindings.X || 0) >= 10) {
      const rows = util.alivePlayers(game).flatMap(q => (q.deck.battlefield || []).filter(c => c.tapped && /\bLand\b/.test(typeOf(game, c))).map(c => util.cardOption(game, c, q, `${q.displayName}'s land`)));
      if (rows.length) ids = [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: 'Untap up to five lands.', options: rows, min: 0, max: Math.min(5, rows.length) })) || []);
    }
    bindings[req.bind] = ids;
    return true;
  }
  return false;
}
