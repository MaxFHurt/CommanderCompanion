// Phase 14 batch 21 (agent B): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - Szarel: "Put a number of +1/+1 counters equal to Szarel's power on up to one other target creature." (rewritten to the X reading)
//  - Akroan Horse: "An opponent gains control of it." (the controller picks the opponent; not a target)
//  - Jolene: "That attacking player creates a Treasure token." (the attacker is the trigger's player)
//  - Wand of Orcus: "It and Zombies you control gain deathtouch until end of turn."
//  - Finneas: "Put a +1/+1 counter on each other creature you control that's a token or a Rabbit."
//  - Soul of Windgrace: "Put a land card from a graveyard onto the battlefield tapped under your control."
//  - Cavalier of Thorns: "Put another target card from your graveyard on top of your library."
//  - Mana Echoes: "Add an amount of {C} equal to the number of creatures you control that share a creature type with it."
//  - Tymna the Weaver / Necrodominance: "(You may) pay X life, where X is the number of opponents that were dealt combat damage this
//    turn. If you do, draw X cards." / "(You may) pay any amount of life. If you do, draw that many cards."
import { locateCardInGame, definitionFor } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const KW = '(?:flying|first strike|double strike|deathtouch|haste|lifelink|menace|reach|trample|vigilance|indestructible|hexproof)';

export const QUICK_B131B = /^(?:if a counter was put on |destroy up to one target artifact that player controls and put a \+1\/\+1 counter on |put a number of \+1\/\+1 counters equal to |an opponent gains control of |that attacking player |it and \w+ you control gain |put a \+1\/\+1 counter on each other creature you control that'?s a token or an? |put a land card from a graveyard onto the battlefield tapped under your control\.?$|put another target card from your graveyard on top of your library\.?$|add an amount of \{C\} equal to the number of creatures you control that share a creature type with it\.?$)/i;

/** One sentence. compileFn(text, opts) is compileEffectText. */
export function compileB131B(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  const short = String(sourceName).split(',')[0].trim();
  let m;
  // Szarel: counters equal to its own power on "up to one other target creature".
  if (compileFn && (m = t.match(/^put a number of \+1\/\+1 counters equal to (.+?)'s power on (up to one other target creature|up to one target creature)$/i)) && (m[1] === sourceName || m[1] === short)) {
    const r = compileFn(`Put X +1/+1 counters on ${m[2]}, where X is this creature's power.`, { sourceName });
    return ok(r) && r.effects[0]?.kind === 'set-x' && r.effects[0].amount?.kind === 'source-power' && r.effects[1]?.kind === 'counter' ? plain(r.effects, r.requirements) : null;
  }
  // Wakka: "if a counter was put on Wakka this turn, …" (any counter on it this turn: the tally the "you put a counter on this creature" reading uses)
  if (compileFn && (m = t.match(/^if a counter was put on (.+?) this turn, (.+)$/i)) && (m[1] === sourceName || m[1] === short || /^this creature$/i.test(m[1]))) {
    const r = compileFn(`If you put a counter on this creature this turn, ${m[2]}.`, { sourceName });
    return ok(r) && r.effects[0]?.test === 'b114-counter-on-self' ? plain(r.effects, r.requirements) : null;
  }
  // Wakka: the destroy and the counter on itself are two instructions
  if (compileFn && (m = t.match(/^destroy up to one target artifact that player controls and put a \+1\/\+1 counter on (.+)$/i)) && (m[1] === sourceName || m[1] === short || /^this creature$/i.test(m[1]))) {
    const r = compileFn('Destroy up to one target artifact that player controls. Put a +1/+1 counter on this creature.', { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'destroy' && r.effects[1].kind === 'counter' && r.effects[1].bind === 'sourceId' ? plain(r.effects, r.requirements) : null;
  }
  // Akroan Horse: the controller of the trigger picks an opponent (not a target: hexproof does not stop it).
  if ((m = t.match(new RegExp(`^an opponent gains control of (?:it|this creature|${esc(sourceName)}|${esc(short)})$`, 'i')))) {
    const bind = `player${reqCount}`;
    return plain([{ kind: 'b101-give-control', playerBind: bind }], [{ kind: 'player', bind, scope: 'opponent', label: 'an opponent', notTargeted: true }]);
  }
  // Jolene: "that attacking player" is the player who attacked (the trigger's player).
  if (compileFn && (m = t.match(/^that attacking player (creates? .+)$/i))) {
    const r = compileFn(`That player ${m[1]}.`, { sourceName });
    return ok(r) && !r.requirements.length && r.effects.length === 1 && r.effects[0].forPlayerBind === 'eventPlayer' ? plain(r.effects) : null;
  }
  // Wand of Orcus: it (the creature that attacked) and the creatures of one type you control.
  if (compileFn && (m = t.match(new RegExp(`^it and ([A-Za-z]+)s you control gain (${KW}) until end of turn$`, 'i'))) && KNOWN.has(m[1].toLowerCase()) && !/ves$/i.test(m[1] + 's')) {
    const r = compileFn(`It gains ${m[2]} until end of turn. Each ${m[1]} you control gains ${m[2]} until end of turn.`, { sourceName });
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'grant-keyword' && r.effects[0].bind === 'eventCard' && r.effects[1].kind === 'grant-keyword-each' ? plain(r.effects) : null;
  }
  // Finneas
  if ((m = t.match(/^put a \+1\/\+1 counter on each other creature you control that'?s a token or an? ([A-Za-z]+)$/i)) && KNOWN.has(m[1].toLowerCase())) {
    return plain([{ kind: 'b131B-counter-each-or', counter: '+1/+1', amount: 1, type: m[1].toLowerCase() }]);
  }
  // Soul of Windgrace ("you may" is the trigger's own choice; none chosen is allowed)
  if (compileFn && /^put a land card from a graveyard onto the battlefield tapped under your control$/i.test(t)) {
    const r = compileFn('Put up to one target land card from a graveyard onto the battlefield tapped under your control.', { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'return-from-graveyard' && r.effects[0].to === 'battlefield' && r.effects[0].tapped ? plain([{ kind: 'b131B-optional', inner: r.effects[0] }], r.requirements.map(q => ({ ...q, optional: true }))) : null;
  }
  // Cavalier of Thorns: "another" = not the card that triggered this
  if (compileFn && /^put another target card from your graveyard on top of your library$/i.test(t)) {
    const r = compileFn('Put target card from your graveyard on top of your library.', { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'move-zone' && r.requirements.length === 1 && r.requirements[0].kind === 'graveyard-target'
      ? plain(r.effects, [{ ...r.requirements[0], scope: 'another target card in your graveyard', label: 'another target card in your graveyard' }]) : null;
  }
  // Mana Echoes
  if (/^add an amount of \{C\} equal to the number of creatures you control that share a creature type with it$/i.test(t)) {
    return plain([{ kind: 'add-mana', amount: { kind: 'b131B-share-type' }, color: 'C', colorBind: null }]);
  }
  return null;
}

/** Two sentences. Returns { part, consumed } or null. */
export function compileSeqB131B(clauses, i, parts = []) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1]);
  let m;
  const nReq = parts.reduce((n, p) => n + (p.requirements || []).length, 0);
  // Tymna the Weaver
  if ((m = a.match(/^(you may )?pay X life, where X is the number of opponents that were dealt combat damage this turn$/i)) && /^if you do, draw X cards$/i.test(b)) {
    const bind = `mayDo${nReq}`;
    const core = [{ kind: 'b131B-pay-life', amount: { kind: 'b131B-opps-hit' } }, { kind: 'condition', test: 'done', skip: 1 }, { kind: 'draw', scope: 'you', amount: { kind: 'b131B-paid' } }];
    return m[1] ? { part: plain([{ kind: 'condition', test: 'chosen', bind, skip: 3 }, ...core], [{ kind: 'yes-no', bind, label: 'Pay life for each opponent dealt combat damage this turn?' }]), consumed: 2 } : { part: plain(core), consumed: 2 };
  }
  // Highway Robbery: one of two things (asked in turn: discard? else sacrifice?), then "If you do"
  if ((m = a.match(/^you may discard a card or sacrifice a land$/i)) && (m = b.match(/^if you do, draw (a|one|two|three|\d+) cards?$/i))) {
    const nn = /^\d+$/.test(m[1]) ? Number(m[1]) : ({ a: 1, one: 1, two: 2, three: 3 })[m[1].toLowerCase()];
    const d = `hrDisc${nReq}`, dc = `hrDiscCards${nReq}`, sy = `hrSac${nReq}`, sc = `hrSacCards${nReq}`;
    return { part: plain([{ kind: 'b131B-discard-or-sac', d, dc, sy, sc }, { kind: 'condition', test: 'done', skip: 1 }, { kind: 'draw', scope: 'you', amount: nn }], [
      { kind: 'yes-no', bind: d, label: 'discard a card?' },
      { kind: 'discard-cards', bind: dc, scope: 'you', amount: 1, onlyIf: { test: 'chosen', bind: d } },
      { kind: 'yes-no', bind: sy, label: 'sacrifice a land?', onlyIf: { test: 'chosen', bind: d, negate: true } },
      { kind: 'card-selection', bind: sc, scope: 'you', filter: 'land', amount: 1, playerBind: null, label: 'Choose land to sacrifice', onlyIf: { test: 'chosen', bind: sy } },
    ]), consumed: 2 };
  }
  // Necrodominance (the number chosen may be 0: nothing is paid)
  if ((m = a.match(/^(?:you may )?pay any amount of life$/i)) && /^if you do, draw that many cards$/i.test(b)) {
    const bind = `payLife${nReq}`;
    return { part: plain([{ kind: 'b131B-pay-life', bind }, { kind: 'condition', test: 'done', skip: 1 }, { kind: 'draw', scope: 'you', amount: { kind: 'b131B-paid' } }], [{ kind: 'number', bind, label: 'How much life to pay (draw that many cards)?', min: 0, max: 99 }]), consumed: 2 };
  }
  return null;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id) || null;

/** Number of opponents of `controllerId` dealt combat damage this turn. */
function oppsHit(game, controllerId) {
  const t = game.turnTally;
  if (!t || t.turn !== Number(game.turnNumber || 0)) return 0;
  const ids = new Set((t.combatHits || []).map(h => h.playerId).filter(id => id && id !== controllerId));
  return [...ids].filter(id => { const p = playerOf(game, id); return p && !p.eliminated; }).length;
}

/** Creatures `controllerId` controls that share a creature type with the event creature (it counts itself if it has a type). */
function shareType(game, controllerId, bindings) {
  const hit = locateCardInGame(game, bindings.eventCard);
  if (!hit) return 0;
  const typeSet = c => { const d = definitionFor(game, c); const tl = String(d?.typeLine || ''); if (!/\bCreature\b/.test(tl)) return null; const after = tl.split(/—|-/).slice(1).join(' ').trim(); return { change: /\bchangeling\b/i.test(`${(d?.keywords || []).join(' ')} ${d?.oracleText || ''}`), types: after ? after.split(/\s+/).map(s => s.toLowerCase()) : [] }; };
  const mine = typeSet(hit.card);
  if (!mine) return 0;
  const me = playerOf(game, controllerId);
  let n = 0;
  for (const c of me?.deck?.battlefield || []) {
    const o = typeSet(c);
    if (!o) continue;
    if (c.instanceId === hit.card.instanceId ? (mine.types.length > 0 || mine.change) : (mine.change || o.change ? (mine.types.length > 0 || mine.change) && (o.types.length > 0 || o.change) : o.types.some(x => mine.types.includes(x)))) n++;
  }
  return n;
}

export function amountB131B(game, controllerId, amount, bindings) {
  if (amount.kind === 'b131B-opps-hit') return oppsHit(game, controllerId);
  if (amount.kind === 'b131B-paid') return Number(bindings.__paidB131B || 0);
  if (amount.kind === 'b131B-share-type') return shareType(game, controllerId, bindings);
  return 0;
}

/** Returns true when it handled the effect. */
export function applyB131B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = playerOf(game, controllerId);
  if (effect.kind === 'b131B-pay-life') {
    const n = effect.amount ? Math.max(0, Math.floor(Number(oppsHit(game, controllerId)))) : Math.max(0, Math.floor(Number(bindings[effect.bind] || 0)));
    bindings.__paidB131B = n;
    if (!me || n <= 0 || Number(me.life) < n) { bindings.__notDone = true; notes.push(n > 0 ? 'Not enough life to pay.' : 'No life paid.'); return true; }
    notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1 }]));
    bindings.__notDone = false;
    return true;
  }
  if (effect.kind === 'b131B-discard-or-sac') {   // Highway Robbery
    bindings.__notDone = false;   // requireDone turns it back on when nothing could be discarded or sacrificed
    if (bindings[effect.d] === true) { applyFx([{ kind: 'discard', scope: 'you', amount: 1, cardsBind: effect.dc, requireDone: true }]); }
    else if (bindings[effect.sy] === true) { applyFx([{ kind: 'sacrifice-many', scope: 'you', amount: 1, filter: 'land', bind: effect.sc, requireDone: true }]); }
    else { bindings.__notDone = true; notes.push('Nothing was discarded or sacrificed.'); }
    return true;
  }
  if (effect.kind === 'b131B-optional') {   // "you may put a land card …": nothing chosen (or nothing there to choose) is allowed
    const id = bindings[effect.inner.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'graveyard') { bindings.__notDone = true; notes.push('No card was chosen.'); return true; }
    notes.push(...applyFx([effect.inner]));
    bindings.__notDone = false;
    return true;
  }
  if (effect.kind === 'b131B-counter-each-or') {
    const rows = (me?.deck?.battlefield || []).filter(c => c.instanceId !== bindings.sourceId && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') &&
      (c.token || new RegExp(`\\b${esc(effect.type)}\\b`, 'i').test(String(definitionFor(game, c)?.typeLine || '').split(/—|-/).slice(1).join(' '))));
    for (const c of rows) notes.push(...applyFx([{ kind: 'counter', bind: '__b131B', counter: effect.counter, amount: effect.amount }], { __b131B: c.instanceId }));
    return true;
  }
  return false;
}
