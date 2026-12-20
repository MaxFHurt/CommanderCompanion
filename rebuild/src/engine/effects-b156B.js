// Phase 15 batch 46 (agent B): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Nahiri (both): "Create a 1/1 … token. You may attach an Equipment you control to it." (the Equipment is chosen, or none)
//  - Vow to Erebor / Resolute Strike: "…target creature…. If it's a Dwarf/Warrior, you may attach an Equipment you control to it."
//  - Goldwardens' Gambit: "Create five … tokens. They gain haste …. For each of those tokens, you may attach an Equipment you control to it." (one choice per token)
//  - Dimir Machinations: "Look at the top three cards of target player's library. Exile any number of those cards, then put the rest back in any order."
//  - Tilonalli's Summoner: "you may pay {X}{R}. If you do, create X … tokens that are tapped and attacking. At the beginning of the next end step, exile those tokens unless you have the city's blessing."
//  - Kurbis: "Prevent all damage that would be dealt this turn to another target creature with a +1/+1 counter on it."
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
