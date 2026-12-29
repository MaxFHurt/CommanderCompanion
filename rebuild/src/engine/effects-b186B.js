// Card rules batch 76 (agent B): by-hand cards from the popularity list. All code here; other files have only hook lines.
// Every reader matches its whole wording, so none of them can take over another card's line.
//  - Blight Herder, Ulamog's Nullifier: "put two cards your opponents own from exile into their owners' graveyards. If you do, …" (processors).
//  - Brass Herald: reveal the top four, creature cards of the chosen type to hand.
//  - Essence Reliquary: return another permanent you control and your Auras attached to it.
//  - Cathartic Parting: the owner shuffles the artifact or enchantment into their library.
//  - Thranduil's Decree: a countered permanent spell is exiled and may be cast free.
//  - Nissa, Genesis Mage (−10): any number of creature and/or land cards from the top ten.
//  - Splendid Agony: two -1/-1 counters among one or two target creatures.
//  - Wicked Slumber: tap up to two, then two stun counters, each on either of them.
//  - Once and Future: the two graveyard targets, and the adamant version.
//  - Lochmere Serpent: exile five cards from one opponent's graveyard, return this card.
//  - Zndrsplt's Judgment, Regna's Sanction: friend or foe for each player.
//  - Sculpted Sunburst: each player keeps one chosen creature.
//  - Wild Shape: one of three animal forms.
//  - Auditore Ambush: the target player searches for Ezio.
//  - Follow the Lumarets: one creature or land card, or two if you gained life.
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { graveyardLimitB187B } from './effects-b187B.js';   // b187B
import { lifeGainedB116A } from './effects-b116A.js';
import { effectivePower } from './combat.js';
import { shuffleLibrary } from './deck.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const headOf = d => String(d?.typeLine || '').split('\u2014')[0];
const isType = (d, t) => new RegExp(`\\b${t}\\b`, 'i').test(headOf(d));
const isPermanentCard = d => /\b(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)\b/.test(headOf(d));
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const living = game => (game.players || []).filter(p => !p.eliminated);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB186B(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });
  const ask = (bind, mode, extra = {}) => ({ kind: 'b186B-ask', bind, mode, ...extra });
  const self = String(sourceName || '').trim().toLowerCase();

  // --- Processors
  if ((m = s.match(/^(?:you may )?put two cards your opponents own from exile into their owners' graveyards\. if you do, (.+)$/i))) {
    const inner = c(`${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}.`);
    if (!ok(inner)) return null;
    return done([{ kind: 'b186B-process', bind: 'processB186B', then: inner.effects }], [...inner.requirements, ask('processB186B', 'process')]);
  }
  // --- Brass Herald
  if (/^reveal the top four cards of your library\. put all creature cards of the chosen type revealed this way into your hand and the rest on the bottom of your library in any order$/i.test(s))
    return done([{ kind: 'b186B-reveal-chosen-type', n: 4 }]);
  // --- Essence Reliquary
  if (/^return another target permanent you control and all auras you control attached to it to their owner's hand(?:\. activate only during your turn)?$/i.test(s)) {
    const a = c("Return another target permanent you control to its owner's hand.");
    return ok(a) && a.effects[0].kind === 'bounce' && a.requirements.length === 1 ? done([{ kind: 'b186B-bounce-with-auras', bind: a.effects[0].bind }], a.requirements) : null;
  }
  // --- Cathartic Parting
  if ((m = s.match(/^the owner of target artifact or enchantment an opponent controls shuffles it into their library\. (you may shuffle up to four target cards from your graveyard into your library)$/i))) {
    const a = c('Destroy target artifact or enchantment an opponent controls.'), b = c(`${m[1]}.`);
    if (!ok(a) || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || !ok(b)) return null;
    return done([{ kind: 'b186B-shuffle-in', bind: a.requirements[0].bind }, ...b.effects], [...a.requirements, ...b.requirements]);
  }
  // --- Thranduil's Decree
  if (/^counter target spell\. if a permanent spell is countered this way, exile it instead of putting it into its owner's graveyard\. you may cast that card without paying its mana cost for as long as it remains exiled$/i.test(s)) {
    const a = c('Counter target spell.');
    return ok(a) && a.effects.length === 1 && a.effects[0].kind === 'counter-spell' ? done([{ kind: 'b186B-counter-keep', bind: a.effects[0].bind }], a.requirements) : null;
  }
  // --- Nissa, Genesis Mage
  if (/^look at the top ten cards of your library\. you may put any number of creature and\/or land cards from among them onto the battlefield\. put the rest on the bottom of your library in a random order$/i.test(s)) {
    const a = c('Look at the top ten cards of your library. You may put a creature or land card from among them onto the battlefield. Put the rest on the bottom of your library in a random order.');
    if (!ok(a) || a.effects[0]?.kind !== 'dig' || a.requirements[0]?.kind !== 'dig' || !/creature/.test(a.effects[0].picks?.[0]?.filter || '') || !/land/.test(a.effects[0].picks[0].filter)) return null;
    const picks = [{ ...a.effects[0].picks[0], max: 10 }];
    return done([{ ...a.effects[0], picks }], [{ ...a.requirements[0], picks }]);
  }
  // --- Splendid Agony
  if (/^distribute two -1\/-1 counters among one or two target creatures$/i.test(s))
    return done([{ kind: 'b186B-distribute', bind: 'agonyB186B', counter: '-1/-1', total: 2 }], [{ kind: 'multi-target', bind: 'agonyB186B', scope: 'target creatures', min: 1, max: 2, label: 'Choose one or two creatures' }]);
  // --- Wicked Slumber
  if (/^(?:convoke )?tap up to two target creatures\. put a stun counter on either of them\. then put a stun counter on either of them$/i.test(s)) {
    const a = c('Tap up to two target creatures.');
    if (!ok(a) || a.effects[0].kind !== 'tap-many') return null;
    const b = a.effects[0].bind;
    return done([a.effects[0], { kind: 'b186B-stun-either', bind: 'stunB186B', from: b }], [...a.requirements, ask('stunB186B', 'stun', { from: b })]);
  }
  // --- Once and Future
  if (self === 'once and future' && /^return target card from your graveyard to your hand\. put up to one other target card from your graveyard on top of your library\. exile once and future\. adamant \u2014 if at least three green mana was spent to cast this spell, instead return those cards to your hand and exile once and future$/i.test(s))
    return done([{ kind: 'b186B-once-and-future', first: 'onceAB186B', second: 'onceBB186B' }, { kind: 'exile-self' }], [
      { kind: 'b101-gy-cards', b186B: 'mine', bind: 'onceAB186B', min: 1, max: 1, label: 'target card in your graveyard (to your hand)' },
      { kind: 'b101-gy-cards', b186B: 'mine', bind: 'onceBB186B', min: 0, max: 1, other: 'onceAB186B', label: 'up to one other card (top of your library)' }]);
  // --- Lochmere Serpent
  if (/^exile five target cards from an opponent's graveyard\. return (?:this card|lochmere serpent) from your graveyard to your hand(?:\. activate only as a sorcery)?$/i.test(s)) {
    const back = c('Return this card from your graveyard to your hand.');
    if (!ok(back)) return null;
    return done([{ kind: 'b186B-exile-then-return', bind: 'lochB186B', n: 5, then: back.effects }], [{ kind: 'b101-gy-cards', b186B: 'opponent', bind: 'lochB186B', min: 5, max: 5, label: "five cards from an opponent's graveyard" }]);
  }
  // --- friend or foe
  if (/^for each player, choose friend or foe\. each friend creates a token that's a copy of a creature they control\. each foe returns a creature they control to its owner's hand$/i.test(s))
    return done([{ kind: 'b186B-judgment', bind: 'ffB186B' }], [ask('ffB186B', 'friend-foe', { card: 'zndrsplt' })]);
  if (/^for each player, choose friend or foe\. each friend puts a \+1\/\+1 counter on each creature they control\. each foe chooses one untapped creature they control, then taps the rest$/i.test(s))
    return done([{ kind: 'b186B-sanction', bind: 'ffB186B' }], [ask('ffB186B', 'friend-foe', { card: 'regna' })]);
  // --- Sculpted Sunburst
  if (/^choose a creature you control, then each opponent chooses a creature they control with equal or lesser power\. if you chose a creature this way, exile each creature not chosen by any player this way$/i.test(s))
    return done([{ kind: 'b186B-sunburst', bind: 'sunB186B' }], [ask('sunB186B', 'sunburst')]);
  // --- Wild Shape
  if (/^choose one\. until end of turn, target creature you control has that base power and toughness, becomes that creature type, and gains that ability\. \u2022 1\/3 turtle with hexproof\. \u2022 1\/5 spider with reach\. \u2022 3\/3 elephant with trample$/i.test(s)) {
    const a = c('Target creature you control has base power and toughness 1/3 until end of turn.');
    if (!ok(a) || a.effects[0].kind !== 'animate') return null;
    return done([{ kind: 'b186B-wild-shape', bind: 'shapeB186B', target: a.effects[0].bind }], [...a.requirements, ask('shapeB186B', 'shape')]);
  }
  // --- Auditore Ambush (second mode)
  if ((m = s.match(/^target player searches their library and\/or graveyard for a card named (.+?), reveals it, and puts it into their hand\. if they search their library this way, they shuffle$/i)))
    return done([{ kind: 'b186B-named-search', bind: 'namedB186B', playerBind: 'playerB186B' }], [{ kind: 'player', bind: 'playerB186B', scope: 'player', label: 'target player' }, ask('namedB186B', 'named', { playerBind: 'playerB186B', name: m[1] })]);
  // --- Follow the Lumarets
  if (/^(?:infusion \u2014 )?look at the top four cards of your library\. you may reveal a creature or land card from among them and put it into your hand\. if you gained life this turn, you may instead reveal two creature and\/or land cards from among them and put them into your hand\. put the rest on the bottom of your library in a random order$/i.test(s))
    return done([{ kind: 'b186B-lumarets', bind: 'lumB186B' }], [ask('lumB186B', 'lumarets')]);
  return null;
}

const gainedLife = (game, me) => lifeGainedB116A(game, me) > 0;

/** Lochmere Serpent is activated from the graveyard (ops.js and legal.js skip the usual target check there): why it can't be, or null. */
export function noTargetsB186B(game, player, ability) {
  const limit = graveyardLimitB187B(game, player, ability); if (limit) return limit;   // b187B: Nemesis Phoenix ("Activate only …" on a graveyard ability was never checked)
  if (!/\bexile five target cards from an opponent's graveyard\b/i.test(String(ability?.effect || ''))) return null;
  return living(game).some(q => q.playerId !== player?.playerId && (q.deck.graveyard || []).length >= 5) ? null : 'No opponent has five cards in their graveyard to target.';
}

/** Cast-time graveyard targets (requirement kind b101-gy-cards with b186B): yours, or one opponent's. */
export function gatherGyB186B(game, ctx, req, bindings, ask, key, title, base, util) {
  const me = ctx.player;
  let from = me;
  if (req.b186B === 'opponent') {
    const owners = living(game).filter(p => p.playerId !== me.playerId && (p.deck.graveyard || []).length >= req.min);
    if (!owners.length) { bindings[req.bind] = []; return true; }
    const who = owners.length === 1 ? owners[0].playerId : ask(`${key}:who`, () => ({ ...base, kind: 'choose-one', title, prompt: "Choose the opponent's graveyard.", options: owners.map(p => ({ id: p.playerId, label: `${p.displayName}'s graveyard (${p.deck.graveyard.length})`, playerId: p.playerId })) }));
    from = playerOf(game, who) || owners[0];
  }
  const taken = [].concat(req.other ? bindings[req.other] || [] : []);
  const rows = (from.deck.graveyard || []).filter(x => !taken.includes(x.instanceId) && x.instanceId !== bindings.sourceId);
  bindings[req.bind] = rows.length ? [].concat(ask(key, () => ({ ...base, kind: 'choose-many', title, prompt: `Choose ${req.label}.`, min: Math.min(req.min, rows.length), max: Math.min(req.max, rows.length), options: rows.map(x => util.cardOption(game, x, from, 'Graveyard')) })) || []) : [];
  return true;
}

/** Choices made as the spell or ability resolves. */
export function gatherB186B(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b186B-ask') return false;
  const me = ctx.player, name = ctx.sourceName || 'Effect';
  const option = (x, q, where) => util.cardOption(game, x, q, where);
  const head = who => ({ ...base, playerId: who.playerId, cancellable: false, title: `${name} \u2014 ${who.displayName}` });
  const one = (k, who, prompt, rows, extra = {}) => ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-one', prompt, options: rows, ...extra }));
  const many = (k, who, prompt, rows, min, max, extra = {}) => [].concat(ask(`${key}:${k}`, () => ({ ...head(who), kind: 'choose-many', prompt, options: rows, min, max, ...extra })) || []);
  const creatures = q => (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature'));
  const required = (k, who, prompt, list) => !list.length ? null : list.length === 1 ? list[0].instanceId : one(k, who, prompt, list.map(x => option(x, who))) || list[0].instanceId;
  bindings[req.bind] = null;

  if (req.mode === 'process') {
    const rows = living(game).filter(p => p.playerId !== me.playerId).flatMap(q => (q.deck.exile || []).filter(x => !x.token).map(x => option(x, q, `${q.displayName}'s exile`)));
    if (rows.length >= 2) {
      const ids = many('pick', me, "You may put two cards your opponents own from exile into their owners' graveyards (choose two, or none).", rows, 0, 2);
      if (ids.length === 2) bindings[req.bind] = ids;
    }
    return true;
  }
  if (req.mode === 'stun') {
    const ids = [].concat(bindings[req.from] || []).filter(id => locateCardInGame(game, id)?.zone === 'battlefield');
    if (ids.length < 2) { bindings[req.bind] = [ids[0], ids[0]].filter(Boolean); return true; }
    const rows = ids.map(id => { const h = locateCardInGame(game, id); return option(h.card, h.player); });
    bindings[req.bind] = [1, 2].map(n => one(`stun${n}`, me, `Stun counter ${n} of 2: which of them gets it?`, rows) || ids[n - 1]);
    return true;
  }
  if (req.mode === 'friend-foe') {
    const picks = {};
    for (const q of living(game)) picks[q.playerId] = { side: one(`side:${q.playerId}`, me, `Friend or foe: ${q.playerId === me.playerId ? 'you' : q.displayName}?`, [{ id: 'friend', label: 'Friend' }, { id: 'foe', label: 'Foe' }]) || (q.playerId === me.playerId ? 'friend' : 'foe') };
    for (const q of living(game)) {
      const p = picks[q.playerId];
      if (req.card === 'zndrsplt') p.pick = required(`pick:${q.playerId}`, q, p.side === 'friend' ? 'Choose a creature you control to copy.' : "Choose a creature you control to return to its owner's hand.", creatures(q));
      else if (p.side === 'foe') p.pick = required(`pick:${q.playerId}`, q, 'Choose one untapped creature you control. Your others are tapped.', creatures(q).filter(x => !x.tapped));
    }
    bindings[req.bind] = picks;
    return true;
  }
  if (req.mode === 'sunburst') {
    const mine = required('mine', me, 'Choose a creature you control to keep.', creatures(me));
    if (!mine) return true;
    const kept = [mine];
    const power = x => Number(effectivePower(x, definitionFor(game, x), game) || 0);
    const limit = power(locateCardInGame(game, mine).card);
    for (const q of living(game).filter(p => p.playerId !== me.playerId)) {
      const id = required(`opp:${q.playerId}`, q, `Choose a creature you control with power ${limit} or less to keep.`, creatures(q).filter(x => power(x) <= limit));
      if (id) kept.push(id);
    }
    bindings[req.bind] = kept;
    return true;
  }
  if (req.mode === 'shape') {
    bindings[req.bind] = one('shape', me, 'Choose one.', [{ id: 'Turtle', label: '1/3 Turtle with hexproof' }, { id: 'Spider', label: '1/5 Spider with reach' }, { id: 'Elephant', label: '3/3 Elephant with trample' }]) || 'Turtle';
    return true;
  }
  if (req.mode === 'named') {
    const who = playerOf(game, bindings[req.playerBind]);
    if (!who) return true;
    const named = x => String(definitionFor(game, x)?.name || '').toLowerCase() === req.name.toLowerCase();
    const rows = [...(who.deck.graveyard || []).filter(named).map(x => option(x, who, 'Graveyard')), ...(who.deck.remainingLibrary || []).filter(named).map(x => option(x, who, 'Library'))];
    if (rows.length) bindings[req.bind] = one('pick', who, `You may take a card named ${req.name}.`, rows, { private: true, allowNone: true, noneLabel: 'None' }) || null;
    return true;
  }
  if (req.mode === 'lumarets') {
    const top = (me.deck.remainingLibrary || []).slice(0, 4);
    const rows = top.filter(x => { const d = definitionFor(game, x); return isType(d, 'Creature') || isType(d, 'Land'); }).map(x => option(x, me, 'Top of your library'));
    const max = Math.min(gainedLife(game, me.playerId) ? 2 : 1, rows.length);
    const all = top.map(x => definitionFor(game, x)?.name || 'a card').join(', ') || 'no cards';
    bindings[req.bind] = max ? many('pick', me, `Top four: ${all}. You may reveal ${max > 1 ? 'up to two creature and/or land cards' : 'a creature or land card'} and put ${max > 1 ? 'them' : 'it'} into your hand.`, rows, 0, max, { private: true }) : [];
    return true;
  }
  return true;
}

/** Applies a b186B-* effect. `run(effects, extraBindings, controllerId)` applies further effects; `emitFx` emits events. */
export function applyB186B(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b186B-')) return false;
  const me = playerOf(game, controllerId);
  const nameOf = x => definitionFor(game, x)?.name || 'a card';
  const zoneOf = id => (id ? locateCardInGame(game, id) : null);
  const onField = id => { const h = zoneOf(id); return h && h.zone === 'battlefield' ? h : null; };
  const opts = { onEvent: emitFx };
  const creatures = q => (q.deck.battlefield || []).filter(x => isType(definitionFor(game, x), 'Creature'));
  const move = (id, to, extra = {}) => moveCard(game, id, to, { ...opts, ...extra });
  const bottom = (q, cards) => { for (const x of cards) { const at = q.deck.remainingLibrary.indexOf(x); if (at >= 0) q.deck.remainingLibrary.push(...q.deck.remainingLibrary.splice(at, 1)); } };
  if (!me) return true;

  if (k === 'b186B-process') {
    const hits = [].concat(bindings[effect.bind] || []).map(zoneOf).filter(h => h && h.zone === 'exile' && h.player?.playerId !== controllerId);
    if (hits.length !== 2) { notes.push('No cards were put from exile into graveyards.'); return true; }
    for (const h of hits) { notes.push(`${nameOf(h.card)} is put from exile into ${h.player.displayName}'s graveyard.`); move(h.card.instanceId, 'graveyard'); }
    run(effect.then);
    return true;
  }
  if (k === 'b186B-reveal-chosen-type') {
    const type = zoneOf(bindings.sourceId)?.card?.chosenCreatureType || '';
    const top = (me.deck.remainingLibrary || []).slice(0, effect.n);
    const fits = x => { const d = definitionFor(game, x); return !!type && isType(d, 'Creature') && (new RegExp(`\\b${type}\\b`, 'i').test(String(d.typeLine || '').split('\u2014')[1] || '') || /\bChangeling\b/.test(d.oracleText || '')); };
    notes.push(`Revealed: ${top.map(nameOf).join(', ') || 'no cards'}.`);
    const take = top.filter(fits);
    bottom(me, top.filter(x => !take.includes(x)));
    for (const x of take) { notes.push(`${nameOf(x)} goes to ${me.displayName}'s hand.`); move(x.instanceId, 'hand'); }
    return true;
  }
  if (k === 'b186B-bounce-with-auras') {
    const h = onField(bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return true; }
    const auras = living(game).flatMap(q => q.deck.battlefield || []).filter(x => x.attachedTo === h.card.instanceId && (x.controllerId || controllerId) === controllerId && /\bAura\b/.test(definitionFor(game, x)?.typeLine || ''));
    for (const x of [h.card, ...auras]) { notes.push(`${nameOf(x)} returns to its owner's hand.`); move(x.instanceId, 'hand'); }
    return true;
  }
  if (k === 'b186B-shuffle-in') {
    const h = onField(bindings[effect.bind]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return true; }
    const x = h.card, owner = playerOf(game, x.ownerId) || h.player;
    notes.push(`${owner.displayName} shuffles ${nameOf(x)} into their library.`);
    move(x.instanceId, 'library');
    shuffleLibrary(owner.deck);
    return true;
  }
  if (k === 'b186B-counter-keep') {
    const obj = (game.stack || []).find(x => x.id === bindings[effect.bind]);
    const permanent = obj?.kind === 'spell' && isPermanentCard(definitionFor(game, obj.card));
    bindings.lastMoved = [];
    run([{ kind: 'counter-spell', bind: effect.bind, exile: permanent }]);
    const id = permanent ? [].concat(bindings.lastMoved || [])[0] : null;
    const h = zoneOf(id);
    if (h && h.zone === 'exile') {
      h.card.playPermission = { playerId: controllerId, until: 'forever', grantedTurn: game.turnNumber, castOnly: true, free: true, anyMana: false };
      if (h.player && h.player.playerId !== controllerId) {   // another player's card: kept with your exiled cards so you can cast it (as b114-permit does)
        const at = h.player.deck.exile.indexOf(h.card);
        if (at >= 0) { h.player.deck.exile.splice(at, 1); me.deck.exile.push(h.card); }
      }
      notes.push(`${me.displayName} may cast ${nameOf(h.card)} without paying its mana cost for as long as it stays exiled.`);
    }
    return true;
  }
  if (k === 'b186B-distribute') {
    const ids = [].concat(bindings[effect.bind] || []).filter(onField);
    const chosen = [].concat(bindings[effect.bind] || []).length;
    ids.forEach(id => run([{ kind: 'counter', bind: 'distB186B', counter: effect.counter, amount: chosen === 1 ? effect.total : 1 }], { distB186B: id }));
    return true;
  }
  if (k === 'b186B-stun-either') {
    let ids = [].concat(bindings[effect.bind] || []);
    if (!ids.length) { const t = [].concat(bindings[effect.from] || []); ids = t.length ? [t[0], t[t.length - 1]] : []; }
    for (const id of ids) if (onField(id)) run([{ kind: 'counter', bind: 'stunOneB186B', counter: 'stun', amount: 1 }], { stunOneB186B: id });
    return true;
  }
  if (k === 'b186B-once-and-future') {
    const onStack = (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId);
    const green = Number((onStack?.colorCounts || zoneOf(bindings.sourceId)?.card?.colorCounts || {}).G || 0);
    const mine = id => { const h = zoneOf(id); return h && h.zone === 'graveyard' && h.player?.playerId === controllerId ? h.card : null; };
    const first = [].concat(bindings[effect.first] || []).map(mine).filter(Boolean)[0];
    const second = [].concat(bindings[effect.second] || []).map(mine).filter(x => x && x !== first)[0];
    if (first) { notes.push(`${nameOf(first)} returns to ${me.displayName}'s hand.`); move(first.instanceId, 'hand'); }
    if (second) {
      if (green >= 3) { notes.push(`${nameOf(second)} returns to ${me.displayName}'s hand.`); move(second.instanceId, 'hand'); }
      else { notes.push(`${nameOf(second)} is put on top of ${me.displayName}'s library.`); move(second.instanceId, 'library', { position: 'top' }); }
    }
    return true;
  }
  if (k === 'b186B-exile-then-return') {
    const chosen = [].concat(bindings[effect.bind] || []);
    const legal = chosen.map(zoneOf).filter(h => h && h.zone === 'graveyard' && h.player?.playerId !== controllerId);
    if (!legal.length) { notes.push('No target is left: the ability does nothing.'); return true; }
    for (const h of legal) { notes.push(`${nameOf(h.card)} is exiled.`); move(h.card.instanceId, 'exile'); }
    run(effect.then);
    return true;
  }
  if (k === 'b186B-judgment' || k === 'b186B-sanction') {
    const picks = bindings[effect.bind] || {};
    const side = s => living(game).filter(q => picks[q.playerId]?.side === s);
    if (k === 'b186B-judgment') {
      for (const q of side('friend')) if (onField(picks[q.playerId].pick)) run([{ kind: 'copy-token', bind: 'copyB186B' }], { copyB186B: picks[q.playerId].pick }, q.playerId);
      for (const q of side('foe')) { const h = onField(picks[q.playerId].pick); if (h) { notes.push(`${nameOf(h.card)} returns to its owner's hand.`); move(h.card.instanceId, 'hand'); } }
      return true;
    }
    for (const q of side('friend')) for (const x of creatures(q)) run([{ kind: 'counter', bind: 'plusB186B', counter: '+1/+1', amount: 1 }], { plusB186B: x.instanceId }, q.playerId);
    for (const q of side('foe')) for (const x of creatures(q)) if (x.instanceId !== picks[q.playerId].pick && !x.tapped) run([{ kind: 'tap', bind: 'tapB186B' }], { tapB186B: x.instanceId });
    return true;
  }
  if (k === 'b186B-sunburst') {
    const kept = [].concat(bindings[effect.bind] || []).filter(Boolean);
    if (!kept.length) { notes.push('No creature was chosen: nothing is exiled.'); return true; }
    const gone = living(game).flatMap(creatures).filter(x => !kept.includes(x.instanceId));
    for (const x of gone) { notes.push(`${nameOf(x)} is exiled.`); move(x.instanceId, 'exile'); }
    return true;
  }
  if (k === 'b186B-wild-shape') {
    const h = onField(bindings[effect.target]);
    if (!h) { notes.push('The target is no longer on the battlefield.'); return true; }
    const form = { Turtle: ['1', '3', 'hexproof'], Spider: ['1', '5', 'reach'], Elephant: ['3', '3', 'trample'] }[bindings[effect.bind]];
    if (!form) return true;
    run([{ kind: 'animate', bind: effect.target, power: form[0], toughness: form[1], addTypes: [], subtypes: [bindings[effect.bind]], replaceSubtypes: true, keywords: [form[2]], colors: null, expires: 'cleanup' }]);
    return true;
  }
  if (k === 'b186B-named-search') {
    const who = playerOf(game, bindings[effect.playerBind]);
    if (!who) return true;
    const h = zoneOf(bindings[effect.bind]);
    const from = h && h.player === who && (h.zone === 'graveyard' || h.zone === 'library') ? h.zone : null;
    if (from) { notes.push(`${who.displayName} reveals ${nameOf(h.card)} and puts it into their hand.`); move(h.card.instanceId, 'hand'); }
    else notes.push(`${who.displayName} finds no card.`);
    if (from !== 'graveyard') shuffleLibrary(who.deck);
    return true;
  }
  if (k === 'b186B-lumarets') {
    const top = (me.deck.remainingLibrary || []).slice(0, 4);
    const take = top.filter(x => [].concat(bindings[effect.bind] || []).includes(x.instanceId)).slice(0, gainedLife(game, controllerId) ? 2 : 1);
    const rest = top.filter(x => !take.includes(x));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    bottom(me, rest);
    for (const x of take) { notes.push(`${me.displayName} reveals ${nameOf(x)} and puts it into their hand.`); move(x.instanceId, 'hand'); }
    return true;
  }
  return true;
}
