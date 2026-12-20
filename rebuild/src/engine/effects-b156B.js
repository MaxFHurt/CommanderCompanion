// Phase 15 batch 46 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Nahiri (both): "Create a 1/1 … token. You may attach an Equipment you control to it." (the Equipment is chosen, or none)
//  - Vow to Erebor / Resolute Strike: "…target creature…. If it's a Dwarf/Warrior, you may attach an Equipment you control to it."
//  - Goldwardens' Gambit: "Create five … tokens. They gain haste …. For each of those tokens, you may attach an Equipment you control to it." (one choice per token)
//  - Dimir Machinations: "Look at the top three cards of target player's library. Exile any number of those cards, then put the rest back in any order."
//  - Tilonalli's Summoner: "you may pay {X}{R}. If you do, create X … tokens that are tapped and attacking. At the beginning of the next end step, exile those tokens unless you have the city's blessing."
//  - Kurbis: "Prevent all damage that would be dealt this turn to another target creature with a +1/+1 counter on it."
//  - Bioshift: "Move any number of +1/+1 counters from target creature onto another target creature with the same controller."
//  - Niv-Mizzet, Guildpact: X damage / X cards / X life, X = the number of different colour pairs among your exactly-two-colour permanents
//  - Petty Larceny: "Look at the top two cards of target opponent's library and exile those cards face down. You may play those cards …"
//  - River Song: "Put a +1/+1 counter on River Song. Then River Song deals damage to that player equal to its power." (the full name, not "this creature")
//  - Shiko, Paragon of the Way: "Exile target nonland card … from your graveyard. Copy it, then you may cast the copy without paying its mana cost." (the Mizzix's Mastery reading; the older "Copy it" reading copied a stack object)
//  - Sinister Concierge: dies -> may exile it with three time counters; if you do, exile up to one target creature the same way; each gains suspend
//  - Jhoira, Weatherlight Corsair: the opponent reveals until a historic permanent; I get it and lose life equal to its mana value; the rest go to the bottom at random
//  - Retraced Image: "Reveal a card in your hand, then put that card onto the battlefield if it has the same name as a permanent."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const EQ_REQ = (bind, label) => ({ kind: 'choose-permanent', bind, scope: 'equipment you control', label, optional: true });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB156B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Nahiri: a token is created, then the player may attach one of their Equipment to it
  if ((m = s.match(/^(Create (?:a|an|one) [^.]*?\btoken\b[^.]*?)\. You may attach an Equipment you control to (?:it|that token)\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length || Number(r.effects[0].amount) !== 1) return null;
    return done([r.effects[0], { kind: 'b156B-attach-opt', host: 'created', eqBind: 'b156Beq0' }], [EQ_REQ('b156Beq0', 'an Equipment you control to attach to the new creature (or none)')]);
  }

  // --- Vow to Erebor / Resolute Strike: the one target creature, if it has the type, may be equipped
  if ((m = s.match(/^(.+?\.) If it'?s an? ([A-Z][a-z]+), you may attach an Equipment you control to it\.?$/))) {
    if (!CREATURE_TYPES.includes(m[2])) return null;
    const r = compileFn(m[1], { sourceName });
    if (!ok(r)) return null;
    const tg = r.requirements.filter(q => q.kind === 'target');
    if (r.requirements.length !== 1 || tg.length !== 1 || !/^target creature\b/i.test(tg[0].scope || '') || tg[0].optional) return null;
    return done([...r.effects, { kind: 'b156B-attach-opt', host: 'bind', hostBind: tg[0].bind, ifType: m[2], eqBind: 'b156Beq0' }], [...r.requirements, EQ_REQ('b156Beq0', `an Equipment you control to attach if the creature is a ${m[2]} (or none)`)]);
  }

  // --- Goldwardens' Gambit: five tokens, one optional Equipment choice for each
  if ((m = s.match(/^(Create (\w+) [^.]*?\btokens\b[^.]*?\.(?: They gain [a-z ]+ until end of turn\.)?) For each of those tokens, you may attach an Equipment you control to it\.?$/i))) {
    const n = NUM[m[2].toLowerCase()];
    const r = n ? compileFn(m[1], { sourceName }) : null;
    if (!n || n > 6 || !ok(r) || r.requirements.length || !r.effects.length || r.effects[0].kind !== 'create-token' || Number(r.effects[0].amount) !== n || r.effects.slice(1).some(e => e.kind === 'create-token')) return null;
    const binds = Array.from({ length: n }, (_, i) => `b156Beq${i}`);
    return done([...r.effects, { kind: 'b156B-attach-each', eqBinds: binds }], binds.map((b, i) => EQ_REQ(b, `an Equipment you control to attach to token ${i + 1} of ${n} (or none)`)));
  }

  // --- Dimir Machinations: look at the top N, exile any number, put the rest back in the order the player likes
  if ((m = s.match(/^Look at the top (\w+) cards of (target player's|your) library\. Exile any number of those cards, then put the rest back in any order\.?$/i))) {
    const n = NUM[m[1].toLowerCase()];
    const r = n ? compileFn(`Look at the top ${m[1].toLowerCase()} cards of ${m[2].toLowerCase()} library.`, { sourceName }) : null;
    const d = r?.effects?.[0], q = (r?.requirements || []).find(x => x.kind === 'dig');
    if (!n || !r || !(r.effects || []).length || r.effects.length !== 1 || d?.kind !== 'dig' || !q || Number(d.amount) !== n) return null;
    const picks = [{ min: 0, max: n, filter: '', all: false, to: 'exile' }], rest = { to: 'top', order: 'any' };
    const peekless = { ...q, picks, rest, peek: false };
    return done([{ ...d, picks, rest }], (r.requirements || []).map(x => (x === q ? peekless : x)));
  }

  // --- Tilonalli's Summoner: the tokens made by the payment are exiled at the next end step unless you have the city's blessing
  if ((m = s.match(/^(.+?\.) At the beginning of the next end step, exile those tokens unless you have the city'?s blessing\.?$/i))) {
    const r = compileFn(m[1], { sourceName });
    if (!ok(r) || r.effects.filter(e => e.kind === 'create-token').length !== 1 || r.effects[r.effects.length - 1].kind !== 'create-token') return null;
    const fx = r.effects.map(e => (e.kind === 'may-pay' ? { ...e, skip: Number(e.skip || 0) + 1 } : e));
    return done([...fx, { kind: 'b156B-exile-tokens-unless-blessing' }], r.requirements);
  }

  // --- Kurbis: prevent all damage to another target creature that has a +1/+1 counter (this turn)
  if ((m = s.match(/^Prevent all damage that would be dealt this turn to (another )?target creature with a \+1\/\+1 counter on it\.?$/i))) {
    const r = compileFn(`Prevent all damage that would be dealt to ${m[1] ? 'another ' : ''}target creature this turn.`, { sourceName });
    const e = r?.effects?.[0], q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || e.kind !== 'prevent-damage' || r.requirements.length !== 1 || q.kind !== 'target' || q.scope !== 'target creature') return null;
    return done([e], [{ ...q, scope: 'target creature with a +1/+1 counter on it', label: 'target creature with a +1/+1 counter on it' }]);
  }

  // --- Bioshift: any number of +1/+1 counters from one creature to ANOTHER (different) creature with the same controller
  if (/^Move any number of \+1\/\+1 counters from target creature onto another target creature with the same controller\.?$/i.test(s))
    return done([{ kind: 'b156B-move-counters', fromBind: 'target0', toBind: 'target1', numBind: 'b156Bn' }], [
      { kind: 'number', bind: 'b156Bn', label: 'How many +1/+1 counters do you move? (0 = none)', min: 0, max: 99 },
      { kind: 'target', bind: 'target0', scope: 'target creature', label: 'creature to take the counters from' },
      { kind: 'target', bind: 'target1', scope: 'target creature', label: 'another creature with the same controller', excludeBind: 'target0' }]);

  // --- Niv-Mizzet, Guildpact: one X for the damage, the cards and the life
  if (/^(?:It|This creature) deals X damage to any target, target player draws X cards, and you gain X life, where X is the number of different color pairs among permanents you control that are exactly two colors\.?$/i.test(s)) {
    const d = compileFn('It deals 2 damage to any target.', { sourceName }), w = compileFn('Target player draws two cards.', { sourceName }), g = compileFn('You gain 2 life.', { sourceName });
    if (!ok(d) || !ok(w) || !ok(g) || d.effects.length !== 1 || w.effects.length !== 1 || g.effects.length !== 1 || d.effects[0].kind !== 'damage' || w.effects[0].kind !== 'draw' || g.effects[0].kind !== 'life') return null;
    if (d.requirements.length !== 1 || w.requirements.length !== 1 || d.requirements[0].scope !== 'any target' || w.requirements[0].kind !== 'player') return null;
    const X = { kind: 'b156B-color-pairs' };
    return done([{ ...d.effects[0], amount: X }, { ...w.effects[0], amount: X }, { ...g.effects[0], amount: X }], [...d.requirements, ...w.requirements]);
  }

  // --- Petty Larceny: the top cards of an opponent's library are exiled face down and may be played with any mana
  if ((m = s.match(/^Look at the top (\w+) cards of target opponent's library and exile those cards face down\. (You may play those cards for as long as they remain exiled, and mana of any type can be spent to cast them\.(?: Create a Treasure token\.)?)$/i)) && NUM[m[1].toLowerCase()]) {
    const r = compileFn(`Exile the top ${m[1].toLowerCase()} cards of target opponent's library face down. ${m[2]}`, { sourceName });
    if (!ok(r) || r.effects[0].kind !== 'impulse' || Number(r.effects[0].amount) !== NUM[m[1].toLowerCase()] || r.effects[1]?.kind !== 'b114-permit' || r.effects[1].one || !r.effects[1].anyMana) return null;
    return done(r.effects, r.requirements);
  }

  // --- River Song (effects-b115C.js knows the trigger): the counter first, then damage equal to its (new) power to the player who scried / surveilled / searched
  {
    const SELF = String(sourceName || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (SELF && new RegExp(`^Put a \\+1/\\+1 counter on ${SELF}\\. Then ${SELF} deals damage to that player equal to its power\\.?$`).test(s)) {
      const r = compileFn('Put a +1/+1 counter on this creature. Then this creature deals damage to that player equal to its power.', { sourceName });
      if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== 'sourceId' || r.effects[1].kind !== 'set-x' || r.effects[2].kind !== 'damage' || r.effects[2].bind !== 'eventPlayer' || r.requirements.length) return null;
      return done(r.effects);
    }
  }

  // --- Shiko: exile a card from my graveyard, then copy THAT CARD and maybe cast the copy free (cast-copy, effects-b49.js)
  if ((m = s.match(/^(Exile target [^.]*? from your graveyard)\. Copy it, then you may cast the copy without paying its mana cost\.?$/i)) && !/\b(?:up to|X|any number)\b/i.test(m[1])) {
    const r = compileFn(`${m[1]}. For each card exiled this way, copy it, and you may cast the copy without paying its mana cost.`, { sourceName });
    const [mv, cond, cc] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 3 || mv.kind !== 'move-zone' || mv.to !== 'exile' || cond.kind !== 'condition' || cc.kind !== 'cast-copy' || cc.bind !== mv.bind) return null;
    return done(r.effects, r.requirements.map(q => (q.kind === 'yes-no' ? { ...q, label: 'Cast the copy without paying its mana cost?' } : q)));
  }

  // --- Sinister Concierge: both cards leave with three time counters and are suspended (their owners count them down: keyword-triggers.js)
  if (/^You may exile it and put three time counters on it\. If you do, exile up to one target creature and put three time counters on it\. Each card exiled this way that doesn'?t have suspend gains suspend\.?$/i.test(s))
    return done([{ kind: 'b156B-concierge', mayBind: 'b156Bmay', bind: 'target0' }], [
      { kind: 'yes-no', bind: 'b156Bmay', label: 'Exile it with three time counters on it?' },
      { kind: 'target', bind: 'target0', scope: 'target creature', label: 'up to one target creature to exile with three time counters', optional: true }]);

  // --- Jhoira, Weatherlight Corsair: historic = artifact, legendary or Saga
  if (/^Target opponent reveals cards from the top of their library until they reveal a historic permanent card\. You put that card onto the battlefield under your control and lose life equal to that permanent'?s mana value\. That player puts the rest of the revealed cards on the bottom of their library in a random order\.?$/i.test(s))
    return done([{ kind: 'b156B-jhoira', playerBind: 'player0' }], [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'Target opponent' }]);

  // --- Retraced Image: reveal a card in your hand; it enters if a permanent has its name
  if (/^Reveal a card in your hand, then put that card onto the battlefield if it has the same name as a permanent\.?$/i.test(s))
    return done([{ kind: 'b156B-retrace', bind: 'b156Bcard' }], [{ kind: 'hand-card', bind: 'b156Bcard', filter: '', label: 'a card in your hand to reveal' }]);

  return null;
}

const onField = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };
const typeLineOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');

export function applyB156B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b156B-')) return false;
  const me = playerOf(game, controllerId);
  const ctl = id => (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === id))?.playerId || null;

  // One Equipment (chosen as the ability was put on the stack) onto one creature; nothing chosen, or either one gone, does nothing.
  const attachTo = (eid, hostId, ifType) => {
    const eq = onField(game, eid), host = onField(game, hostId);
    if (!eid) { notes.push('No Equipment was chosen.'); return; }
    if (!host || !/\bCreature\b/.test(typeLineOf(game, host.card))) { notes.push('The creature is no longer there: nothing is attached.'); return; }
    if (ifType) {
      const tl = typeLineOf(game, host.card), d = definitionFor(game, host.card);
      const has = new RegExp(`\\b${ifType}\\b`).test(tl.split('—')[1] || '') || /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`);
      if (!has) { notes.push(`It is not ${/^[AEIOU]/i.test(ifType) ? 'an' : 'a'} ${ifType}: nothing is attached.`); return; }
    }
    if (!eq || !/\bEquipment\b/.test(typeLineOf(game, eq.card)) || !(me?.deck?.battlefield || []).some(c => c.instanceId === eid)) { notes.push('That Equipment is no longer there.'); return; }
    bindings.__b156Beq = eid; bindings.__b156Bhost = hostId;
    applyFx([{ kind: 'attach', equipmentBind: '__b156Beq', creatureBind: '__b156Bhost' }]);
  };

  if (k === 'b156B-attach-opt') {
    const hostId = effect.host === 'created' ? [].concat(bindings.lastCreated || []).pop() : bindings[effect.hostBind];
    attachTo(bindings[effect.eqBind], hostId, effect.ifType);
    return true;
  }

  if (k === 'b156B-attach-each') {
    const made = [].concat(bindings.lastCreated || []);
    effect.eqBinds.forEach((b, i) => { if (made[i]) attachTo(bindings[b], made[i]); });
    return true;
  }

  if (k === 'b156B-exile-tokens-unless-blessing') {
    // Only the tokens this very resolution made (paying X = 0 makes none, so nothing is ever scheduled for another creature).
    const ids = [].concat(bindings.lastCreated || []);
    if (!ids.length) { notes.push('No tokens were created: nothing to exile later.'); return true; }
    applyFx([{ kind: 'delay', when: { event: 'end-step', whose: 'any', sameTurn: true }, effects: [{ kind: 'condition', test: 'b49-blessing', negate: true, skip: 1 }, { kind: 'exile-ids', ids }], requirements: [] }]);
    return true;
  }

  if (k === 'b156B-move-counters') {
    bindings.b154CN = Math.max(0, Math.floor(Number(bindings[effect.numBind]) || 0));
    const a = locateCardInGame(game, bindings[effect.fromBind]), b = locateCardInGame(game, bindings[effect.toBind]);
    if (!a || !b || a.zone !== 'battlefield' || b.zone !== 'battlefield') { notes.push('A creature is no longer on the battlefield: nothing moves.'); return true; }
    if (!ctl(a.card.instanceId) || ctl(a.card.instanceId) !== ctl(b.card.instanceId)) { notes.push('The creatures have different controllers: nothing moves.'); return true; }
    applyFx([{ kind: 'b154C-move-counters', counter: '+1/+1', fromBind: effect.fromBind, toBind: effect.toBind, numBind: 'b154CN', all: false }]);
    return true;
  }

  if (k === 'b156B-concierge') {
    // "it" is the card that died (the trigger's source, now in the graveyard); declining exiles nothing, and the target is only exiled "if you do".
    const suspend = id => { const h = locateCardInGame(game, id); if (h && h.zone === 'exile') { h.card.counters = { ...(h.card.counters || {}), time: Number(h.card.counters?.time || 0) + 3 }; h.card.suspended = true; notes.push(`${definitionFor(game, h.card)?.name || 'A card'} is exiled with three time counters and has suspend.`); } };
    if (!bindings[effect.mayBind]) { notes.push('It is not exiled.'); return true; }
    const self = locateCardInGame(game, bindings.sourceId);
    if (!self || self.zone !== 'graveyard') { notes.push('It is no longer in the graveyard: nothing happens.'); return true; }
    moveCard(game, bindings.sourceId, 'exile', { onEvent: emit });
    suspend(bindings.sourceId);
    const tid = bindings[effect.bind], tgt = tid && locateCardInGame(game, tid);
    if (tgt && tgt.zone === 'battlefield' && /\bCreature\b/.test(typeLineOf(game, tgt.card))) { moveCard(game, tid, 'exile', { onEvent: emit }); suspend(tid); }
    else if (tid) notes.push('The target creature is no longer there.');
    return true;
  }

  if (k === 'b156B-jhoira') {
    const p = playerOf(game, bindings[effect.playerBind]);
    if (!p || p.eliminated) { notes.push('There is no such player.'); return true; }
    const historic = c => { const tl = typeLineOf(game, c); return /\b(?:Artifact|Creature|Enchantment|Land|Planeswalker|Battle)\b/.test(tl) && (/\bArtifact\b/.test(tl) || /\bLegendary\b/.test(tl) || /\bSaga\b/.test(tl)); };
    const rest = []; let found = null;
    for (const c of [...(p.deck?.remainingLibrary || [])]) { if (historic(c)) { found = c; break; } rest.push(c); }
    const name = found ? definitionFor(game, found)?.name : null;
    const mv = found ? Math.max(0, Number(definitionFor(game, found)?.manaValue ?? definitionFor(game, found)?.cmc ?? 0)) : 0;
    if (found) moveCard(game, found.instanceId, 'battlefield', { controllerId, onEvent: emit });
    const order = rest.map(c => c.instanceId);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const id of order) moveCard(game, id, 'library', { position: 'bottom', onEvent: emit });
    notes.push(`${p.displayName} reveals ${rest.length + (found ? 1 : 0)} card${rest.length + (found ? 1 : 0) === 1 ? '' : 's'}${found ? `; ${name} enters under your control` : ' and has no historic permanent'}; the rest go to the bottom of their library at random.`);
    bindings.lastMoved = found ? [found.instanceId] : [];
    if (found && mv > 0) applyFx([{ kind: 'life', scope: 'you', amount: mv, deltaSign: -1 }]);
    return true;
  }

  if (k === 'b156B-retrace') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'hand' || !me?.deck?.hand?.some(c => c.instanceId === id)) { notes.push('No card was revealed.'); return true; }
    const d = definitionFor(game, hit.card);
    notes.push(`${me.displayName} reveals ${d?.name || 'a card'}.`);
    const same = (game.players || []).some(p => (p.deck?.battlefield || []).some(c => definitionFor(game, c)?.name === d?.name));
    if (!same) { notes.push('No permanent has the same name: it stays in hand.'); return true; }
    if (/\bAura\b/.test(d?.typeLine || '')) { notes.push('An Aura would need something to enchant: it stays in hand.'); return true; }
    moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
    bindings.lastMoved = [id];
    notes.push(`${me.displayName} puts ${d?.name || 'it'} onto the battlefield.`);
    return true;
  }
  return false;
}

/** Amounts: the number of different pairs of colours among the permanents `controllerId` controls that are exactly two colours (Niv-Mizzet, Guildpact). */
export function amountB156B(game, controllerId, amount) {
  if (amount.kind !== 'b156B-color-pairs') return 0;
  const me = playerOf(game, controllerId), pairs = new Set();
  for (const c of me?.deck?.battlefield || []) {
    const cols = [...new Set(definitionFor(game, c)?.colors || [])].sort();
    if (cols.length === 2) pairs.add(cols.join(''));
  }
  return pairs.size;
}
