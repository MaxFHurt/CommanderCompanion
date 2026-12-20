// Phase 15 batch 150 (agent C): whole-text readers. All code here; effects.js has only hook lines.
//  - Mask of Griselbrand / Tivash: "(You may) pay X life, where X is <an amount the engine counts>. If you do, <rest using X>."
//    (the Tymna reading of b131B, for any countable X): yes-no first when "you may", then the life is paid, then the rest only if it was.
//  - Command Bridge / Public Thoroughfare / Koskun Falls: "Sacrifice it / this X unless you tap an untapped <type> you control."
//    (may-pay with an action cost, like Echo: tap one chosen untapped permanent, else sacrifice).
//  - Hashaton, Scarab's Fist: "(You may) pay {2}{U}. If you do, create a tapped token that's a copy of that card, except it's a 4/4 black Zombie."
//  - Vincent Valentine: "Put a number of +1/+1 counters on <this card's name> equal to that creature's power."
//  - Doubling Cube: "Double the amount of each type of unspent mana you have."
//  - Hazel of the Rootbloom: "Create a token that's a copy of target token you control. If that token is a Squirrel, instead create two tokens that are copies of it."
//  - Devastating Onslaught / Rionya: "Create X tokens that are copies of target … you control (, where X is …). <haste / sacrifice or exile rider>"
//  - Brimaz, King of Oreskos: "Create a 1/1 white Cat Soldier creature token with vigilance that's blocking that creature." (the blocked attacker is bindings.thatCard)
//  - Ajani, Strength of the Pride: "You gain life equal to the number of creatures you control plus the number of planeswalkers you control."; "If you have at least 15 life more than your starting life total, exile Ajani and each artifact and creature your opponents control."
//  - Jace, the Mind Sculptor -12: "Exile all cards from target player's library, then that player shuffles their hand into their library."
//  - Yuna, Grand Summoner: "If it had one or more counters on it, you may put that number of +1/+1 counters on target creature."
import { locateCardInGame, definitionFor, makeTokenB116B, resolveAmount, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
const esc = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Every way the card's text can name itself (full name, either face, the short name before a comma). */
function selfNames(sourceName) {
  const out = new Set();
  for (const n of String(sourceName || '').split(' // ')) { const f = n.trim(); if (f) { out.add(f); out.add(f.split(',')[0].trim()); } }
  return [...out].filter(Boolean).map(esc);
}

export function wholeB150C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Brimaz: a token that enters blocking the creature Brimaz blocked.
  if ((m = s.match(/^create (?:a|an) (.+? token(?: with [a-z ,]+?)?) that'?s blocking that creature\.?$/i))) {
    const a = compileFn(`Create a ${m[1]}.`, { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.effects[0].amount !== 1 || a.effects[0].attacking || a.effects[0].tapped) return null;
    return done([{ kind: 'b150C-blocking-token', token: a.effects[0] }]);
  }

  // --- Ajani, Strength of the Pride
  if ((m = s.match(/^you gain life equal to the number of (.+?) you control plus the number of (.+?) you control\.?$/i))) {
    const parts = [m[1], m[2]].map(x => compileFn(`You gain life equal to the number of ${x} you control.`, { sourceName }));
    if (parts.some(r => !ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'life' || r.effects[0].amount?.kind !== 'count' || r.effects[0].deltaSign !== 1)) return null;
    return done([{ ...parts[0].effects[0], amount: { kind: 'sum', parts: parts.map(r => r.effects[0].amount) } }]);
  }
  if ((m = s.match(new RegExp(`^if you have at least (\\d+) life more than your starting life total, exile (?:${selfNames(sourceName).join('|') || 'SELFNAME'}) and (each .+? your opponents control)\\.?$`, 'i')))) {
    const a = compileFn(`Exile ${m[2]}.`, { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'zone-each' || a.effects[0].scope !== 'opponents' || a.effects[0].to !== 'exile') return null;
    return done([{ kind: 'condition', test: 'b150C-life-over-start', min: Number(m[1]), skip: 2 }, { kind: 'exile-self' }, a.effects[0]]);
  }

  // --- Jace, the Mind Sculptor (-12)
  if (/^exile all cards from target player'?s library, then that player shuffles their hand into their library\.?$/i.test(s)) {
    const a = compileFn('Target player shuffles their library.', { sourceName });
    if (!ok(a) || a.requirements.length !== 1 || a.requirements[0].kind !== 'player') return null;
    return done([{ kind: 'b150C-jace-ultimate', bind: a.requirements[0].bind }], a.requirements);
  }

  // --- Doubling Cube
  if (/^double the amount of each type of unspent mana you have\.?$/i.test(s)) return done([{ kind: 'b150C-double-mana' }]);

  // --- Hazel of the Rootbloom: the same copy twice when the target token is of the named creature type.
  if ((m = s.match(/^create a token that'?s a copy of (target token you control)\. If that token is an? ([A-Z][a-z]+), instead create two tokens that are copies of it\.?$/i)) && CREATURE_TYPES.includes(m[2])) {
    const a = compileFn(`Create a token that's a copy of ${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'copy-token' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    return done([a.effects[0], { kind: 'condition', test: 'b150C-bound-is-type', bind: a.effects[0].bind, type: m[2], skip: 1 }, a.effects[0]], a.requirements);
  }

  // --- Devastating Onslaught / Rionya: X copies (X from the cost, or counted), then the rider sentences as they read.
  if ((m = s.match(/^create X tokens that are copies of ((?:another )?target [^.,]+?)(?:, where X is ([^.]+?))?\.(?: (.+))?$/i))) {
    const one = compileFn(`Create a token that's a copy of ${m[1]}.`, { sourceName });
    if (!ok(one) || one.effects.length !== 1 || one.effects[0].kind !== 'copy-token' || one.requirements.length !== 1 || one.requirements[0].kind !== 'target') return null;
    let xs, xReqs = [];
    if (m[2]) {
      const w = compileFn(`Draw X cards, where X is ${m[2]}.`, { sourceName });
      if (!ok(w) || w.effects[0].kind !== 'set-x' || w.requirements.length || w.effects.length !== 2) return null;
      if (/target|bound|sacrificed|chosen/i.test(JSON.stringify(w.effects[0].amount))) return null;
      xs = [w.effects[0]];
    } else {
      const w = compileFn('Draw X cards.', { sourceName });
      if (!ok(w) || w.requirements.length !== 1 || w.requirements[0].kind !== 'number') return null;
      xs = []; xReqs = w.requirements;
    }
    let rider = [], riderReqs = [];
    if (m[3]) {
      const r = compileFn(m[3], { sourceName });
      // only riders that act on the new tokens (haste, then sacrificed or exiled at the end step)
      if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'grant-keyword-recent' || r.effects[1].kind !== 'delay' || !/^(?:sacrifice-ids|exile-ids)$/.test(r.effects[1].effects?.[0]?.kind) || r.effects[1].effects[0].fromBind !== '__recent') return null;
      rider = r.effects;
    }
    return done([...xs, { kind: 'b150C-times', amount: 'X', fx: [one.effects[0]] }, ...rider], [...one.requirements, ...xReqs]);
  }

  // --- Mask of Griselbrand / Tivash: pay X life (X counted by the engine), then do the rest with that X.
  if ((m = s.match(/^(you may )?pay X life, where X is (.+?)\. If you do, (.+?)\.?$/i)) && !/\bX\b.*\bX\b.*\bwhere\b/i.test(m[3])) {
    const rest = m[3].replace(/\.$/, '');
    if (/[.]/.test(rest) || /\bwhere\b/i.test(rest)) return null;
    const a = compileFn(`${rest.charAt(0).toUpperCase()}${rest.slice(1)}, where X is ${m[2]}.`, { sourceName });
    if (!ok(a) || a.effects[0].kind !== 'set-x' || a.requirements.length) return null;
    const amount = a.effects[0].amount, tail = a.effects.slice(1);
    // the amount must be one that does not depend on a target or a choice
    if (!amount || /target|bound|sacrificed|chosen/i.test(JSON.stringify(amount))) return null;
    // the rest must read X (it is the paid amount) and be a plain, single result
    if (!tail.length || !/"X"|"size":"X"/.test(JSON.stringify(tail))) return null;
    if (tail.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b150C-)/.test(e.kind))) return null;
    const bind = 'b150CpayX';
    const core = [{ kind: 'b150C-pay-life', amount }, { kind: 'condition', test: 'done', skip: tail.length }, ...tail];
    if (m[1]) return done([{ kind: 'condition', test: 'chosen', bind, skip: core.length }, ...core], [{ kind: 'yes-no', bind, label: 'Pay life for X?' }]);
    return done(core);
  }

  // --- Command Bridge / Public Thoroughfare / Koskun Falls
  if ((m = s.match(new RegExp(`^sacrifice (?:it|this [a-z]+|${selfNames(sourceName).join('|') || 'SELFNAME'}|SELFNAME) unless you tap an untapped (permanent|creature|artifact or land) you control\\.?$`, 'i')))) {
    const noun = m[1].toLowerCase();
    const bind = 'b150CtapPick';
    const req = { kind: 'card-selection', bind, scope: 'you', filter: `${noun}|untapped`, amount: 1, playerBind: null, label: `Choose an untapped ${noun} you control to tap` };
    return done([
      { kind: 'may-pay', cost: '', lifeCost: 0, skip: 1, invert: true, doText: `tap an untapped ${noun} you control`, doLabel: `Tap an untapped ${noun} you control`, doEffects: [{ kind: 'b150C-tap-chosen', bind }], doReqs: [req] },
      { kind: 'sacrifice', bind: 'sourceId' },
    ]);
  }

  // --- Hashaton, Scarab's Fist
  if ((m = s.match(/^(?:you may )?pay ((?:\{[^}]+\})+)\. If you do, create a tapped token that'?s a copy of that card, except it'?s a 4\/4 black Zombie\.?$/i)))
    return done([{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 1 }, { kind: 'b150C-event-zombie-copy', tapped: true }]);

  // --- Vincent Valentine: the dead creature's power (last known), as counters on this creature.
  if ((m = s.match(new RegExp(`^put a number of \\+1\\/\\+1 counters on (?:${selfNames(sourceName).join('|')}) equal to that creature'?s power\\.?$`, 'i')))) {
    const a = compileFn("Put a number of +1/+1 counters on this creature equal to that creature's power.", { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 2 || a.effects[1].kind !== 'counter' || a.effects[1].bind !== 'sourceId') return null;
    return done(a.effects);
  }

  // --- Yuna, Grand Summoner: that many +1/+1 counters, as many as the permanent had counters of any kind when it left.
  if ((m = s.match(/^if it had one or more counters on it, (you may )?put that number of \+1\/\+1 counters on target creature\.?$/i))) {
    const a = compileFn(`If it had one or more counters on it, ${m[1] ? 'you may ' : ''}put a +1/+1 counter on target creature.`, { sourceName });
    const i = a && a.effects ? a.effects.findIndex(e => e.kind === 'counter') : -1;
    if (!ok(a) || i < 0 || a.effects.length > 3 || a.effects[0].kind !== 'condition' || a.effects[0].test !== 'b114-ref-counters' || a.effects[i].counter !== '+1/+1' || a.effects[i].amount !== 1) return null;
    // the condition is about the permanent that left (its last known counters), not the chosen target (the b114 test looks at a target first)
    return done(a.effects.map((e, k) => (k === i ? { ...e, amount: { kind: 'b150C-event-counters' } } : k === 0 ? { ...e, test: 'b132B-had-counters' } : e)), a.requirements.map(r => (r.kind === 'yes-no' ? { ...r, label: 'Put that many +1/+1 counters on target creature?' } : r)));
  }
  return null;
}

/** An amount: all counters (any kind) the event's card had; counted from last known information once it has left the battlefield. */
export function amountB150C(game, controllerId, amount, bindings) {
  if (amount.kind === 'b150C-event-counters') {
    const hit = locateCardInGame(game, bindings.eventCard);
    const own = (hit && hit.zone === 'battlefield' ? hit.card.counters : bindings.eventCounters) || bindings.eventCounters || {};
    return Object.values(own).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
  }
  return 0;
}

/** Returns true when it handled the effect. */
export function applyB150C(game, controllerId, effect, bindings, notes, emit, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b150C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b150C-pay-life') {
    const n = Math.max(0, Math.floor(Number(resolveAmount(game, controllerId, effect.amount, bindings)) || 0));
    bindings.X = n;
    if (!me || n <= 0 || Number(me.life) < n) { bindings.__notDone = true; notes.push(n > 0 ? 'Not enough life to pay.' : 'No life paid.'); return true; }
    notes.push(...run([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }]));
    bindings.__notDone = false;
    return true;
  }

  if (k === 'b150C-blocking-token') {
    const before = (bindings.lastCreated || []).length;
    notes.push(...run([effect.token]));
    const ids = (bindings.lastCreated || []).slice(before);
    const cs = game.combatState, attackerId = bindings.thatCard;
    const attacking = cs && attackerId && (cs.attackers || []).some(a => a.instanceId === attackerId && a.defenderId === controllerId);
    if (!attacking) { notes.push('The attacker is no longer attacking you, so the token is not blocking.'); return true; }
    cs.blocks = cs.blocks || {}; cs.blocks[controllerId] = cs.blocks[controllerId] || { confirmed: true, assignments: [] };
    for (const id of ids) { cs.blocks[controllerId].assignments.push({ attackerId, blockerId: id }); notes.push('The token is blocking that creature.'); }
    return true;
  }

  if (k === 'b150C-jace-ultimate') {
    const who = (game.players || []).find(p => p.playerId === bindings[effect.bind]);
    if (!who) { notes.push('No player was chosen.'); return true; }
    for (const c of [...(who.deck.remainingLibrary || [])]) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
    for (const c of [...(who.deck.hand || [])]) moveCard(game, c.instanceId, 'library', { position: 'bottom', onEvent: emit });
    notes.push(...run([{ kind: 'shuffle', forPlayerBind: effect.bind }]));
    notes.push(`${who.displayName}'s library was exiled and their hand was shuffled into their library.`);
    return true;
  }

  if (k === 'b150C-double-mana') {
    if (!me) return true;
    const pool = me.mana = me.mana || {}; pool.floating = pool.floating || { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }; pool.available = pool.available || { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
    const was = Object.values(pool.floating).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
    for (const c of ['W', 'U', 'B', 'R', 'G', 'C']) { const n = Math.max(0, Number(pool.floating[c] || 0)); pool.floating[c] = n * 2; pool.available[c] = Math.max(0, Number(pool.available[c] || 0)) + n; }
    if (Array.isArray(pool.tags) && pool.tags.length) pool.tags = [...pool.tags, ...pool.tags.map(t => ({ ...t }))];
    notes.push(was ? `${me.displayName} doubles their unspent mana (${was} -> ${was * 2}).` : `${me.displayName} has no unspent mana to double.`);
    return true;
  }

  if (k === 'b150C-times') {
    const n = Math.max(0, Math.floor(Number(effect.amount === 'X' ? bindings.X : effect.amount) || 0));
    if (!n) { notes.push('X is 0: nothing is created.'); return true; }
    for (let i = 0; i < n; i++) notes.push(...run(effect.fx));
    return true;
  }

  if (k === 'b150C-tap-chosen') {
    const raw = bindings[effect.bind];
    const ids = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(id => { const h = locateCardInGame(game, id); return h && h.zone === 'battlefield' && !h.card.tapped; });
    if (!ids.length) { bindings.mayPaid = false; notes.push('Nothing was tapped.'); return true; }   // nothing to tap: the cost is not paid
    for (const id of ids.slice(0, 1)) { bindings.__b150Ct = id; notes.push(...run([{ kind: 'tap', bind: '__b150Ct' }])); }
    return true;
  }

  if (k === 'b150C-event-zombie-copy') {
    const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
    const d = hit ? definitionFor(game, hit.card) : null;
    if (!d || !me) { notes.push('The card could not be copied.'); return true; }
    const [front] = String(d.typeLine || 'Creature').split('—');
    const types = front.trim().replace(/^Token\s+/i, '');
    const token = makeTokenB116B(game, me, { name: d.name, typeLine: `Token ${types} — Zombie`, oracleText: d.oracleText || '', power: '4', toughness: '4', keywords: [...(d.keywords || [])], colors: ['B'] }, 0);
    if (effect.tapped) token.tapped = true;
    me.deck.battlefield.push(token);
    bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
    emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
    emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a tapped 4/4 black Zombie token that's a copy of ${d.name}.`);
    return true;
  }
  return false;
}

/** Conditions: undefined when it is not ours. */
export function conditionHoldsB150C(game, controllerId, effect, bindings) {
  if (effect.test === 'b150C-bound-is-type') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit) return false;
    const d = definitionFor(game, hit.card), tl = String(d?.typeLine || '');
    if (!/\bCreature\b/.test(tl)) return false;
    return new RegExp(`\\b${effect.type}\\b`).test(tl.split('—').slice(1).join(' ')) || /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`);
  }
  if (effect.test === 'b150C-life-over-start') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    return !!me && Number(me.life) >= Number(game.rules?.startingLife || me.startingLife || 40) + Number(effect.min || 0);
  }
  return undefined;
}
