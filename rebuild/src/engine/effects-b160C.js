// Phase 15 batch 50 (agent C): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Pistus Strike: "Destroy target creature with flying. Its controller gets a poison counter." (the controller is remembered before the destroy)
//  - Grip of Amnesia: "Counter target spell unless its controller exiles all cards from their graveyard. Draw a card." (the spell's controller is asked as it resolves, ops.js)
//  - Fear of Falling: "Target creature defending player controls gets -2/-0 and loses flying until your next turn."
//  - Stampede Surfer: "for each opponent, you create a 2/2 green Boar creature token that's tapped and attacking that opponent."
//  - Priest of the Wakening Sun / Pack Guardian: "you may reveal (discard) a <type> card from (your) hand. If you do, <effects>" (a hand pick as it resolves)
//  - Wrench Mind: "Target player discards two cards unless they discard an artifact card." (that player chooses)
//  - Saving Grasp: "Return target creature you own to your hand."
//  - Browbeat / Breaking Point / Book Burning: "Any player may have SELF deal N damage to them. If no one does, <effects>" (every player in turn order is asked until one takes it)
//  - Vision of Love / Reckless Detective: "You may sacrifice an artifact or discard a card. If you do, <effects>" (one pick over both choices)
//  - Shisato / Brine Elemental / Avizoa: "that player (each opponent, you) skips their next untap step" (the player's skipNextUntap list, flow.js: nothing of theirs untaps once)
//  - Ruin Processor: "You may put a card an opponent owns from exile into that player's graveyard. If you do, <effects>"
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const CARD_TYPES = ['artifact', 'creature', 'land', 'enchantment', 'instant', 'sorcery', 'planeswalker'];
const typeWord = w => { const x = String(w || '').toLowerCase(); return CARD_TYPES.includes(x) ? x : (CREATURE_TYPES.includes(x[0]?.toUpperCase() + x.slice(1)) ? x : null); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB160C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;
  // ---- Pistus Strike: "<first sentence>. Its controller gets a poison counter." ----
  if ((m = s.match(/^(.+?\.) its controller gets (a|one|two|three|\d+) poison counters?\.?$/i))) {
    const n = NUMW[m[2].toLowerCase()] ?? Number(m[2]);
    const r = compileFn(`${m[1]} Its controller gains 1 life.`, { sourceName });
    const fx = r?.effects || [], last = fx[fx.length - 1];
    if (!ok(r) || fx.length < 3 || fx[0].kind !== 'remember-controller' || last.kind !== 'life' || last.amount !== 1 || last.deltaSign !== 1 || !last.forPlayerBind || last.forPlayerBind !== fx[0].as) return null;
    if (fx.slice(1, -1).some(e => e.forPlayerBind)) return null;
    return done([...fx.slice(0, -1), { kind: 'player-counter', counter: 'poison', amount: n, scope: 'you', playerBind: last.forPlayerBind }], r.requirements);
  }
  // ---- Grip of Amnesia: the spell's controller may exile their graveyard to stop the counter ----
  if ((m = s.match(/^counter target spell unless its controller exiles all cards from their graveyard\.((?: draw a card\.)?)$/i))) {
    const r = compileFn(`Counter target spell unless its controller pays {1}.${m[1]}`, { sourceName });
    const u = r?.effects?.[0];
    if (!ok(r) || u?.kind !== 'unless-pays' || u.payerBind !== 'eventPlayer' || r.effects[1]?.kind !== 'counter-spell') return null;
    return done([{ ...u, cost: '{0}', b160Cgy: true }, ...r.effects.slice(1)], r.requirements);
  }
  // ---- Fear of Falling: -N/-0 and loses a keyword until your next turn ----
  if ((m = s.match(/^(target creature (?:defending player|an opponent) controls) gets ([+-]\d+\/[+-]\d+) and loses (flying) until your next turn\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)} gets ${m[2]} until your next turn.`, { sourceName });
    const p = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || p.kind !== 'pump' || p.expires !== 'your-next-turn' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([p, { kind: 'b160C-lose-keyword', bind: p.bind, keyword: m[3].toLowerCase() }], r.requirements);
  }
  // ---- Stampede Surfer: one attacking token for each opponent, attacking that opponent ----
  if ((m = s.match(/^for each opponent, you create (an? .+? token) that'?s tapped and attacking that opponent\.?$/i))) {
    const r = compileFn(`Create ${m[1]} that's tapped and attacking.`, { sourceName });
    const t = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || t.kind !== 'create-token' || !t.attacking || !t.tapped || t.amount !== 1) return null;
    return done([{ kind: 'b160C-token-each-opp', token: t }]);
  }
  // ---- Priest of the Wakening Sun / Pack Guardian: pick a card from your hand; if you do, the rest ----
  if ((m = s.match(/^(?:you may )?(reveal|discard) an? ([a-z]+) card(?: from your hand)?\. if you do, (.+)$/i)) && typeWord(m[2])) {
    const inner = compileFn(m[3], { sourceName });
    if (!ok(inner) || inner.requirements.length || inner.unsupported.length || inner.effects.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b160C-)/.test(e.kind) || e.skip || e.bind === 'target0')) return null;
    const bind = 'handPickB160C', verb = m[1].toLowerCase();
    return done([{ kind: 'b160C-hand-pick', bind, mode: verb, skip: inner.effects.length }, ...inner.effects], [{ kind: 'hand-card', bind, filter: typeWord(m[2]), label: `${verb === 'reveal' ? 'a' : 'a'} ${m[2].toLowerCase()} card to ${verb}` }]);
  }
  // ---- Wrench Mind: the target player chooses ----
  if ((m = s.match(/^target player discards (a|one|two|three) cards? unless they discard an? ([a-z]+) card\.?$/i)) && typeWord(m[2])) {
    const n = NUMW[m[1].toLowerCase()];
    return done([{ kind: 'b160C-discard-unless', bind: 'duB160C', playerBind: 'player0' }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'b160C-discard-unless-pick', bind: 'duB160C', playerBind: 'player0', n, filter: typeWord(m[2]), label: `discard ${n} card${n === 1 ? '' : 's'}, or one ${m[2].toLowerCase()} card` }]);
  }
  // ---- Saving Grasp: a creature you OWN (the target menu offers cards you own, even under another player's control) ----
  if ((m = s.match(/^return target (creature|permanent|artifact|enchantment) you own to your hand\.?$/i))) {
    const r = compileFn(`Return target ${m[1]} you own to its owner's hand.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || !/you own$/.test(r.requirements[0].scope || '')) return null;
    return done(r.effects, r.requirements);
  }
  // ---- Browbeat / Breaking Point / Book Burning: any player may take the damage ----
  if ((m = s.match(/^any player may have ([^.,]+?) deal (\d+) damage to them\. if no one does, (.+)$/i)) && (/^(?:this spell|selfname)$/i.test(m[1]) || isSelf(m[1], sourceName))) {
    const inner = compileFn(m[3], { sourceName });
    if (!ok(inner) || inner.unsupported.length || inner.effects.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b160C-)/.test(e.kind) || e.skip)) return null;
    return done([{ kind: 'b160C-any-player-takes', bind: 'anyTakesB160C', amount: Number(m[2]), sourceName, skip: inner.effects.length }, ...inner.effects], [...inner.requirements, { kind: 'b160C-any-player-takes', bind: 'anyTakesB160C', amount: Number(m[2]) }]);
  }
  // ---- Vision of Love / Reckless Detective: sacrifice a permanent or discard a card ----
  if ((m = s.match(/^you may sacrifice an? (artifact|creature|land|enchantment) or discard a (nonland )?card\. if you do, (.+)$/i))) {
    const inner = compileFn(m[3], { sourceName });
    if (!ok(inner) || inner.requirements.length || inner.unsupported.length || inner.effects.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b160C-)/.test(e.kind) || e.skip || e.bind === 'target0')) return null;
    return done([{ kind: 'b160C-sac-or-discard', bind: 'sacDiscB160C', skip: inner.effects.length }, ...inner.effects], [{ kind: 'b160C-sac-or-discard', bind: 'sacDiscB160C', type: m[1].toLowerCase(), nonland: !!m[2], label: `sacrifice an ${m[1].toLowerCase()} or discard a ${m[2] ? 'nonland ' : ''}card` }]);
  }
  // ---- Ruin Processor ----
  if ((m = s.match(/^(?:you may )?put a card an opponent owns from exile into that player'?s graveyard\. if you do, (.+)$/i))) {
    const inner = compileFn(m[1], { sourceName });
    if (!ok(inner) || inner.requirements.length || inner.unsupported.length || inner.effects.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b160C-)/.test(e.kind) || e.skip || e.bind === 'target0')) return null;
    return done([{ kind: 'b160C-exile-to-graveyard', bind: 'exileGyB160C', skip: inner.effects.length }, ...inner.effects], [{ kind: 'b160C-exile-to-graveyard', bind: 'exileGyB160C', label: 'a card an opponent owns in exile to put into its owner\u2019s graveyard' }]);
  }
  // ---- Shisato, Whispering Hunter / Brine Elemental / Avizoa: skip the next untap step ----
  if ((m = s.match(/^(that player|each opponent|you|target player) skips? (?:their|your) next untap step\.?$/i))) {
    const who = m[1].toLowerCase();
    if (who === 'target player') return done([{ kind: 'b160C-skip-untap', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }]);
    return done([{ kind: 'b160C-skip-untap', ...(who === 'that player' ? { playerBind: 'eventPlayer' } : who === 'each opponent' ? { each: 'opponents' } : { each: 'you' }) }]);
  }
  return null;
}

const nameOf = c => c?.name || 'a card';
const isSelf = (w, sourceName) => { const x = String(w || '').toLowerCase(), n = String(sourceName || '').toLowerCase(); return !!n && (x === n || x === n.split(',')[0].trim()); };

/** Applies a b160C-* effect. Returns true if handled. */
export function applyB160C(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b160C-')) return false;
  if (k === 'b160C-lose-keyword') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer there.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: effect.keyword, enabled: false, expires: `turn-start:${controllerId}` }];
    notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} loses ${effect.keyword} until your next turn.`);
    return true;
  }
  if (k === 'b160C-token-each-opp') {
    const opps = (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated);
    for (const o of opps) {
      bindings.__b160Cdef = o.playerId;
      run([{ ...effect.token, defenderB160C: '__b160Cdef' }]);
    }
    return true;
  }
  if (k === 'b160C-hand-pick') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const id = bindings[effect.bind], card = id && (me?.deck?.hand || []).find(c => c.instanceId === id);
    if (!card) { bindings.skipEffects = effect.skip || 0; bindings.__notDone = true; notes.push(`${me?.displayName || 'You'} ${effect.mode === 'reveal' ? 'reveal nothing' : 'discard nothing'}.`); return true; }
    bindings.__notDone = false;
    const nm = nameOf(definitionFor(game, card));
    if (effect.mode === 'reveal') notes.push(`${me.displayName} reveals ${nm}.`);
    else run([{ kind: 'discard', scope: 'you', amount: 1, cardIds: [id] }]);
    return true;
  }
  if (k === 'b160C-discard-unless') {
    const q = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    const ids = [].concat(bindings[effect.bind] || []).filter(id => (q?.deck?.hand || []).some(c => c.instanceId === id));
    if (!q || !ids.length) { notes.push('No card is discarded.'); return true; }
    run([{ kind: 'discard', scope: 'you', playerId: q.playerId, amount: ids.length, cardIds: ids }]);
    return true;
  }
  if (k === 'b160C-any-player-takes') {
    const who = bindings[effect.bind];
    if (!who || who === 'none') { notes.push('No player took the damage.'); return true; }
    bindings.__b160Cvictim = who;
    run([{ kind: 'damage', amount: effect.amount, bind: '__b160Cvictim', sourceName: effect.sourceName }]);
    bindings.skipEffects = effect.skip || 0;   // after the damage: the nested run above would use the skip up
    return true;
  }
  if (k === 'b160C-sac-or-discard') {
    const me = (game.players || []).find(p => p.playerId === controllerId), id = bindings[effect.bind];
    const onField = id && (me?.deck?.battlefield || []).find(c => c.instanceId === id), inHand = id && (me?.deck?.hand || []).find(c => c.instanceId === id);
    if (onField) { bindings.__b160Cs = id; run([{ kind: 'sacrifice', bind: '__b160Cs' }]); bindings.__notDone = false; return true; }
    if (inHand) { run([{ kind: 'discard', scope: 'you', amount: 1, cardIds: [id] }]); bindings.__notDone = false; return true; }
    bindings.skipEffects = effect.skip || 0; bindings.__notDone = true; notes.push('Nothing is sacrificed or discarded.');
    return true;
  }
  if (k === 'b160C-exile-to-graveyard') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'exile' || !hit.card.ownerId || hit.card.ownerId === controllerId) { bindings.skipEffects = effect.skip || 0; bindings.__notDone = true; notes.push('No card was put into a graveyard.'); return true; }
    moveCard(game, id, 'graveyard', { onEvent: emitFx });
    if (locateCardInGame(game, id)?.zone !== 'graveyard') { bindings.skipEffects = effect.skip || 0; bindings.__notDone = true; return true; }
    bindings.__notDone = false;
    notes.push(`${definitionFor(game, hit.card)?.name || 'A card'} is put from exile into its owner's graveyard.`);
    return true;
  }
  if (k === 'b160C-skip-untap') {
    const ps = effect.each === 'opponents' ? (game.players || []).filter(p => p.playerId !== controllerId && !p.eliminated)
      : effect.each === 'you' ? (game.players || []).filter(p => p.playerId === controllerId)
      : (game.players || []).filter(p => p.playerId === bindings[effect.playerBind] && !p.eliminated);
    for (const p of ps) {
      p.skipNextUntap = [...(p.skipNextUntap || []), 'permanent'];   // flow.js untapStep: nothing of theirs untaps this once, then the list is cleared
      notes.push(`${p.displayName} skips their next untap step.`);
    }
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB160C(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind === 'b160C-any-player-takes') {
    const me = ctx?.player, order = game.players || [], at = Math.max(0, order.findIndex(p => p.playerId === me?.playerId));
    const ring = order.map((_, i) => order[(at + i) % order.length]).filter(p => p && !p.eliminated);   // turn order, starting with you
    const name = ctx?.sourceName || 'the spell';
    bindings[req.bind] = 'none';
    for (const q of ring) {
      const pick = ask(`${key}:${q.playerId}`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', title: `${name} — ${q.displayName}`, prompt: `Have ${name} deal ${req.amount} damage to you? If any player does, the rest of the spell does not happen.`, options: [{ id: 'do', label: `Take ${req.amount} damage` }, { id: 'no', label: 'No' }] }));
      if (pick === 'do') { bindings[req.bind] = q.playerId; break; }
    }
    return true;
  }
  if (req.kind === 'b160C-sac-or-discard') {
    const me = ctx?.player;
    const typeOk = c => new RegExp(`\\b${req.type}\\b`, 'i').test(String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]);
    const rows = [...(me?.deck?.battlefield || []).filter(typeOk).map(c => ({ ...util.cardOption(game, c, me, `Sacrifice this ${req.type}`) })),
      ...(me?.deck?.hand || []).filter(c => c.instanceId !== bindings.sourceId && (!req.nonland || !/\bLand\b/.test(String(util.defOf(game, c)?.typeLine || '').split('\u2014')[0]))).map(c => util.cardOption(game, c, me, 'Discard this card'))];
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `You may ${req.label}.`, options: rows, allowNone: true, noneLabel: 'Neither' }));
    return true;
  }
  if (req.kind === 'b160C-exile-to-graveyard') {
    const me = ctx?.player;
    const rows = (game.players || []).flatMap(p => (p.deck?.exile || []).filter(c => c.ownerId && c.ownerId !== me?.playerId && (game.players || []).some(o => o.playerId === c.ownerId)).map(c => util.cardOption(game, c, p, 'In exile')));
    if (!rows.length) { bindings[req.bind] = null; return true; }
    bindings[req.bind] = ask(key, () => ({ ...base, cancellable: false, kind: 'choose-one', title, prompt: `You may choose ${req.label}.`, options: rows, allowNone: true, noneLabel: 'None' }));
    return true;
  }
  if (req.kind !== 'b160C-discard-unless-pick') return false;
  const q = util.playerById(game, bindings[req.playerBind]);
  if (!q) { bindings[req.bind] = []; return true; }
  const hand = q.deck.hand || [];
  if (!hand.length) { bindings[req.bind] = []; return true; }
  const fits = c => { const tl = String(util.defOf(game, c)?.typeLine || ''); return new RegExp(`\\b${req.filter}\\b`, 'i').test(tl); };
  const special = hand.filter(fits), opt = c => util.cardOption(game, c, q, 'Your hand');
  if (special.length) {
    const pick = ask(`${key}:unless`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-one', private: true, title, prompt: `${q.displayName}: discard ${req.n === 1 ? 'a card' : `${req.n} cards`}, unless you discard one ${req.filter} card instead.`,
      options: [{ id: '__many', label: `Discard ${Math.min(req.n, hand.length)} card${Math.min(req.n, hand.length) === 1 ? '' : 's'}` }, ...special.map(c => ({ ...opt(c), sub: `Discard only this ${req.filter} card` }))] }));
    if (pick && pick !== '__many') { bindings[req.bind] = [pick]; return true; }
  }
  const need = Math.min(Number(req.n || 1), hand.length);
  bindings[req.bind] = need === hand.length ? hand.map(c => c.instanceId)
    : [].concat(ask(`${key}:many`, () => ({ ...base, playerId: q.playerId, cancellable: false, kind: 'choose-many', private: true, title, prompt: `${q.displayName}: choose ${need} card${need === 1 ? '' : 's'} to discard.`, options: hand.map(opt), min: need, max: need })));
  return true;
}

/** ops.js, Grip of Amnesia: the payer exiles every card in their graveyard. Returns how many were exiled. */
export function exileGraveyardB160C(game, playerId, onEvent) {
  const p = (game.players || []).find(x => x.playerId === playerId);
  let n = 0;
  for (const id of (p?.deck?.graveyard || []).map(c => c.instanceId)) { moveCard(game, id, 'exile', { onEvent }); n++; }
  return n;
}
