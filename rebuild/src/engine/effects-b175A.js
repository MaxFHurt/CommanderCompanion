// Phase 14 batch 65 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Assembled Alphas: "… this creature deals 3 damage to that creature and 3 damage to that creature's controller." (two plain damage sentences)
//  - Belltower Sphinx: "Whenever a source deals damage to this creature, that source's controller mills that many cards." (eventController, eventAmount)
//  - Bronze Cudgels: "Until end of turn, equipped creature gets +X/+0, where X is the number of times this ability has resolved this turn."
//  - Hapatra: "for each opponent, put X -1/-1 counters on up to one target creature that player controls, where X is the greatest mana value among cards in your graveyard."
//  - Winter Soldier: "Return this card from your graveyard to the battlefield with a finality counter on him. Then you may attach an Equipment you control to him."
//  - Flash Foliage: "Create a 1/1 green Saproling creature token that's blocking target creature attacking you." (+ "Draw a card.")
//  - Pako: "exile the top card of each player's library and put a fetch counter on each of them. Put a +1/+1 counter on Pako for each noncreature card exiled this way."
//  - Deadlock Trap: "Tap target creature or planeswalker. Its activated abilities can't be activated this turn." (legal.js 'detained' temporary effect, until end of turn)
//  - Lim-Dûl the Necromancer: "you may pay {1}{B}. If you do, return that card to the battlefield under your control. If it's a creature, it's a Zombie in addition …"
//  - Flame-Wreathed Phoenix: "If tribute wasn't paid, it gains haste and "When this creature dies, return it to its owner's hand.""
//  - Daredevil Dragster: "If this Vehicle attacked or blocked this combat, put a velocity counter on it. Then if it has two or more velocity counters on it, sacrifice it and draw two cards."
//  - Neko-Te: "tap that creature. That creature doesn't untap during its controller's untap step for as long as this Equipment remains on the battlefield."
//  - Nivix, Aerie of the Firemind: "Exile the top card of your library. Until your next turn, you may cast it if it's an instant or sorcery spell." (permission 'b175A-next-turn-start', effects-catalog.js)
//  - Wand of Denial: "Look at the top card of target player's library. If it's a nonland card, you may pay 2 life. If you do, put it into that player's graveyard."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);
const nameOf = (game, c) => definitionFor(game, c)?.name || 'a card';
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent|planeswalker|artifact|equipment|vehicle)|test card)$/i.test(name) || name.toLowerCase() === full.toLowerCase() || (!!short && name.toLowerCase() === short.toLowerCase())); };
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const EQ_REQ = (bind, label) => ({ kind: 'choose-permanent', bind, scope: 'equipment you control', label, optional: true });

/** Whole-text reader: returns a compiled result or null. */
export function wholeB175A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '').replace(/^cast this spell only during combat after blockers are declared\. (?=create )/i, '');   // the restriction is checked by rules.js
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Assembled Alphas ----
  if ((m = s.match(/^(.+?) deals (\d+) damage to that creature and (\d+) damage to that creature's controller$/i)) && isSelf(m[1], sourceName)) {
    const a = c(`This creature deals ${m[2]} damage to that creature.`), b = c(`This creature deals ${m[3]} damage to that creature's controller.`);
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length || b.requirements.length) return null;
    if (a.effects[0].kind !== 'damage' || a.effects[0].bind !== 'thatCard' || b.effects[0].kind !== 'damage' || b.effects[0].bind !== '__thatController') return null;
    return done([a.effects[0], b.effects[0]]);
  }

  // ---- Belltower Sphinx ----
  if (/^that source's controller mills that many cards$/i.test(s))
    return done([{ kind: 'mill', scope: 'you', amount: { kind: 'binding', bind: 'eventAmount' }, forPlayerBind: 'eventController' }]);

  // ---- Bronze Cudgels ----
  if (/^until end of turn, equipped creature gets \+x\/\+0, where x is the number of times this ability has resolved this turn$/i.test(s))
    return done([{ kind: 'b175A-cudgels' }]);

  // ---- Hapatra ----
  if ((m = s.match(/^for each opponent, (put x -1\/-1 counters on up to one target creature that player controls, where x is the greatest mana value among cards in your graveyard)$/i))) {
    const r = c(`${m[1].replace(/^put x/i, 'Put X')}.`);
    const [setX, cnt] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 2 || setX.kind !== 'set-x' || cnt.kind !== 'counter' || cnt.counter !== '-1/-1' || cnt.amount !== 'X' || r.requirements.length !== 1) return null;
    return done([setX, { kind: 'b175A-counters-picked', bind: 'perOpponentB175A', counter: '-1/-1' }],
      [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB175A', filter: 'creature', label: 'Up to one creature for each opponent' }]);
  }

  // ---- Winter Soldier ----
  if (/^return this card from your graveyard to the battlefield with a finality counter on (?:him|her|it)\. then you may attach an equipment you control to (?:him|her|it)$/i.test(s)) {
    const r = c('Return this card from your graveyard to the battlefield with a finality counter on it.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-self-graveyard' || r.effects[0].withCounter !== 'finality' || r.requirements.length) return null;
    return done([r.effects[0], { kind: 'b156B-attach-opt', host: 'bind', hostBind: 'sourceId', eqBind: 'b175Aeq0' }], [EQ_REQ('b175Aeq0', 'an Equipment you control to attach to it (or none)')]);
  }

  // ---- Flash Foliage ----
  if ((m = s.match(/^create (a|an) (.+? token(?: with [a-z ,]+?)?) that's blocking (target creature attacking you)(?:\. (draw a card))?$/i))) {
    const a = c(`Create ${m[1]} ${m[2]}.`), d = m[4] ? c('Draw a card.') : null;
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.effects[0].amount !== 1 || a.effects[0].attacking || a.effects[0].tapped) return null;
    if (d && (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'draw' || d.effects[0].amount !== 1)) return null;
    return done([{ kind: 'b175A-blocking-token', token: a.effects[0], bind: 'target0' }, ...(d ? d.effects : [])],
      [{ kind: 'target', bind: 'target0', scope: m[3].toLowerCase(), label: m[3].toLowerCase() }]);
  }

  // ---- Pako ----
  if ((m = s.match(/^exile the top card of each player's library and put an? ([a-z]+) counter on each of them\. put a \+1\/\+1 counter on (.+?) for each noncreature card exiled this way$/i)) && isSelf(m[2], sourceName))
    return done([{ kind: 'b175A-exile-each-count', counter: m[1].toLowerCase() }]);

  // ---- Deadlock Trap ----
  if (/^tap target creature or planeswalker\. its activated abilities can't be activated this turn$/i.test(s)) {
    const r = c('Tap target creature or planeswalker.');
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return done([r.effects[0], { kind: 'b175A-no-activate', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Lim-Dûl the Necromancer ----
  if ((m = s.match(/^you may pay ((?:\{[^}]+\})+)\. if you do, return that card to the battlefield under your control\. if it's a creature, it's an? ([A-Z][a-z]+) in addition to its other creature types$/i)) && CREATURE_TYPES.includes(m[2])) {
    const r = c(`You may pay ${m[1]}. If you do, return that card to the battlefield under your control.`);
    const [pay, ret] = r?.effects || [];
    if (!ok(r) || r.effects.length !== 2 || pay.kind !== 'may-pay' || pay.skip !== 1 || ret.kind !== 'return-ids' || r.requirements.length) return null;
    return done([{ ...pay, skip: 2 }, ret, { kind: 'b175A-add-subtype-if-creature', bind: '__returned', subtype: m[2] }]);
  }

  // ---- Flame-Wreathed Phoenix ----
  if ((m = s.match(/^if tribute wasn't paid, it gains haste and "(when this creature dies, return it to its owner's hand)\.?"$/i))) {
    const a = c("If tribute wasn't paid, this creature gains haste."), b = c(`This creature gains "${m[1].charAt(0).toUpperCase()}${m[1].slice(1)}."`);
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || a.effects[0].test !== 'b49-tribute-unpaid' || b.effects.length !== 1 || b.effects[0].kind !== 'grant-text' || b.effects[0].until !== 'permanent') return null;
    return done([{ ...a.effects[0], skip: 2 }, a.effects[1], b.effects[0]]);
  }

  // ---- Daredevil Dragster ----
  if ((m = s.match(/^if this (vehicle|creature) attacked or blocked this combat, put an? ([a-z]+) counter on it\. then if it has (two|three|four) or more \2 counters on it, sacrifice it and draw (a|two|three) cards?$/i))) {
    const a = c('If this creature attacked or blocked this combat, draw a card.');
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].test !== 'b113-src-combat') return null;
    return done([{ ...a.effects[0], skip: 5 },
      { kind: 'counter', bind: 'sourceId', counter: m[2].toLowerCase(), amount: 1 },
      { kind: 'condition', test: 'b113-ref-counters', counter: m[2].toLowerCase(), min: NUM[m[3].toLowerCase()], bind: 'sourceId', skip: 2 },
      { kind: 'sacrifice', bind: 'sourceId' }, { kind: 'draw', scope: 'you', amount: NUM[m[4].toLowerCase()] }]);
  }

  // ---- Neko-Te ----
  if ((m = s.match(/^tap that creature\. that creature doesn't untap during its controller's untap step for as long as (this equipment|.+?) remains on the battlefield$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'tap', bind: 'thatCard' }, { kind: 'b110-lock-untap', bind: 'thatCard', mode: 'present' }]);

  // ---- Nivix ----
  if (/^exile the top card of your library\. until your next turn, you may cast it if it's an instant or sorcery spell$/i.test(s)) {
    const r = c("Exile the top card of your library. Until end of turn, you may cast it if it's an instant or sorcery spell.");
    const p = r?.effects?.[2];
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'impulse' || r.effects[1].kind !== 'condition' || p.kind !== 'b114-permit' || p.until !== 'turn' || !p.castOnly || r.requirements.length) return null;
    return done([r.effects[0], r.effects[1], { ...p, until: 'b175A-next-turn-start' }]);
  }

  // ---- Wand of Denial ----
  if ((m = s.match(/^look at the top card of target player's library\. if it's a nonland card, you may pay (\d+) life\. if you do, put it into that player's graveyard$/i)))
    return done([{ kind: 'b175A-wand', playerBind: 'player0', bind: 'wandB175A', life: Number(m[1]) }],
      [{ kind: 'player', bind: 'player0', scope: 'player', label: 'Target player' }, { kind: 'b175A-wand-ask', bind: 'wandB175A', playerBind: 'player0', life: Number(m[1]) }]);

  return null;
}

/** Effect applier: returns true when handled. */
export function applyB175A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b175A-')) return false;
  const me = playerOf(game, controllerId);

  if (k === 'b175A-cudgels') {
    // counted as the ability resolves: the first resolution this turn is +1/+0, the second +2/+0 …
    const turn = Number(game.turnNumber || 0);
    if (!game.b175A || game.b175A.turn !== turn) game.b175A = { turn, n: {} };
    const key = String(bindings.sourceId || '');
    const n = game.b175A.n[key] = Number(game.b175A.n[key] || 0) + 1;
    const host = bindings.__attached;
    if (!host || !locateCardInGame(game, host) || locateCardInGame(game, host).zone !== 'battlefield') { notes.push('The Equipment is not attached to a creature.'); return true; }
    notes.push(`This ability has resolved ${n} time${n === 1 ? '' : 's'} this turn.`);
    bindings.__b175Ah = host;
    run([{ kind: 'pump', bind: '__b175Ah', power: n, toughness: 0, expires: 'cleanup' }]);
    return true;
  }

  if (k === 'b175A-counters-picked') {
    const x = Math.max(0, Math.floor(Number(bindings.X) || 0));
    const picks = bindings[effect.bind] || {};
    let n = 0;
    for (const [pid, id] of Object.entries(picks)) {
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player?.playerId) !== pid || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''))) continue;
      if (x <= 0) continue;
      bindings.__b175Ac = id;
      run([{ kind: 'counter', bind: '__b175Ac', counter: effect.counter, amount: x }]);
      n++;
    }
    if (!n) notes.push(x > 0 ? 'No creature was chosen.' : 'X is 0: no counters are put.');
    return true;
  }

  if (k === 'b175A-blocking-token') {
    const attackerId = bindings[effect.bind], cs = game.combatState;
    const attacking = cs && attackerId && (cs.attackers || []).some(a => a.instanceId === attackerId && a.defenderId === controllerId);
    const hit = attackerId && locateCardInGame(game, attackerId);
    // an illegal target (gone, or not attacking you) means the spell does nothing at all
    if (!attacking || !hit || hit.zone !== 'battlefield') { notes.push('The target is no longer a creature attacking you: nothing happens.'); bindings.skipEffects = 99; return true; }
    if (game.phase !== 'declare-blockers' || game.flow?.blocks?.pending?.includes(controllerId)) { notes.push('Blockers have not been declared yet: nothing happens.'); bindings.skipEffects = 99; return true; }
    const before = (bindings.lastCreated || []).length;
    notes.push(...run([effect.token]));
    const ids = (bindings.lastCreated || []).slice(before);
    cs.blocks = cs.blocks || {}; cs.blocks[controllerId] = cs.blocks[controllerId] || { confirmed: true, assignments: [] };
    for (const id of ids) { cs.blocks[controllerId].assignments.push({ attackerId, blockerId: id }); notes.push('The token is blocking that creature.'); }
    return true;
  }

  if (k === 'b175A-exile-each-count') {
    let n = 0, total = 0;
    for (const p of game.players || []) {
      if (p.eliminated) continue;
      const top = (p.deck?.remainingLibrary || [])[0];
      if (!top) continue;
      const id = top.instanceId, noncreature = !/\bCreature\b/.test(String(definitionFor(game, top)?.typeLine || ''));
      moveCard(game, id, 'exile', { onEvent: emit });
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'exile') continue;
      hit.card.counters = { ...(hit.card.counters || {}), [effect.counter]: Number(hit.card.counters?.[effect.counter] || 0) + 1 };
      total++;
      if (noncreature) n++;
    }
    notes.push(`${total} card${total === 1 ? ' is' : 's are'} exiled with a ${effect.counter} counter; ${n} ${n === 1 ? 'is' : 'are'} not a creature.`);
    if (n > 0) run([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]);
    return true;
  }

  if (k === 'b175A-no-activate') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'detained', expires: 'cleanup' }];   // legal.js activationBlock
    notes.push(`${nameOf(game, hit.card)}'s activated abilities can't be activated this turn.`);
    return true;
  }

  if (k === 'b175A-add-subtype-if-creature') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || ''))) return true;
    run([{ kind: 'animate', bind: effect.bind, power: null, toughness: null, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null, expires: null, typeOnly: true, subtypeOnly: true }]);
    return true;
  }

  if (k === 'b175A-wand') {
    const q = playerOf(game, bindings[effect.playerBind]);
    const pick = bindings[effect.bind];   // { id } chosen as the ability was put on the stack (the card it looked at), or null
    if (!q || !pick?.id) { notes.push('Nothing is put into the graveyard.'); return true; }
    const top = (q.deck?.remainingLibrary || [])[0];
    if (!top || top.instanceId !== pick.id) { notes.push('The top card is not the card that was looked at: nothing is put into the graveyard.'); return true; }
    if (Number(me?.life || 0) < effect.life) { notes.push(`${me?.displayName || 'You'} cannot pay ${effect.life} life.`); return true; }
    run([{ kind: 'life', scope: 'you', amount: effect.life, deltaSign: -1 }]);
    moveCard(game, top.instanceId, 'graveyard', { onEvent: emit });
    notes.push(`${nameOf(game, top)} is put into ${q.displayName}'s graveyard.`);
    return true;
  }
  return false;
}

/** Questions asked before the effect resolves (effects-catalog.js passes unknown requirement kinds here). */
export function gatherB175A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (!/^b175A-/.test(req.kind)) return false;
  if (req.kind === 'b175A-wand-ask') {
    const q = playerOf(game, bindings[req.playerBind]), me = ctx?.player;
    const top = q && (q.deck?.remainingLibrary || [])[0];
    if (!top) { bindings[req.bind] = null; return true; }
    const d = util.defOf(game, top), tl = String(d?.typeLine || '');
    const mine = q.playerId === me?.playerId, whose = mine ? 'your' : `${q.displayName}'s`;
    const nonland = !/\bLand\b/.test(tl);
    if (!nonland || Number(me?.life || 0) < req.life) {
      ask(`${key}:peek`, () => ({ ...base, cancellable: false, kind: 'choose-one', private: true, title: `${ctx.sourceName} — ${whose} library`, prompt: `The top card of ${whose} library: ${d?.name || 'a card'}. ${nonland ? `You can't pay ${req.life} life.` : 'It is a land card.'}`, options: [{ id: 'ok', label: 'OK' }] }));
      bindings[req.bind] = null;
      return true;
    }
    const yes = ask(key, () => ({ ...base, cancellable: false, kind: 'confirm', private: true, title: `${ctx.sourceName} — ${whose} library`, prompt: `The top card of ${whose} library is ${d?.name || 'a card'}. Pay ${req.life} life to put it into ${mine ? 'your' : `${q.displayName}'s`} graveyard?`, yesLabel: `Pay ${req.life} life`, noLabel: 'No' }));
    bindings[req.bind] = yes ? { id: top.instanceId } : null;
    return true;
  }
  return false;
}
