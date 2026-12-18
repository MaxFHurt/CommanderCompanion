// Phase 14 batch 26 (agent B): popular by-hand cards in EDHREC order. All code here; other files have only hook lines.
//  - "you and target opponent each create a tapped Powerstone token" (Thran Spider): a token for you, then one for the chosen opponent.
//  - "Put a +1/+1 counter on that Hero and a +1/+1 counter on SELF" (Captain America): "that <creature type>" is the event's creature.
//  - "Put a +1/+1 counter on that Hero for each creature blocking it" (She-Hulk): with "Whenever a Hero you control becomes blocked" (triggers.js, ops.js).
//  - "put an artifact card with mana value less than or equal to that damage from your hand onto the battlefield" (Covert Technician).
//  - "Put up to two land cards from your hand onto the battlefield tapped" (Patron of the Moon): two optional picks.
//  - "Put a number of +1/+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater" (Willowdusk).
//  - "this Aura deals damage to that player equal to the number of Curses attached to them" (Curse of Thirst).
//  - "Put five counters on target creature. If this spell was cast from a graveyard, put ten counters on that creature instead." (Increasing Savagery)
//  - "Put a +1/+1 counter on each creature you control with modular" (Arcbound Overseer), "… on each creature that entered the battlefield under your control this turn" (Shaile).
//  - "Put a +1/+1 counter on SELF and a +1/+1 counter on each Golem you control" (Ich-Tekik).
//  - "Exile target player's graveyard. Put a +1/+1 counter on this creature for each creature card exiled this way" (Malanthrope, Grey Host Reinforcements).
//  - "you draw a card and you lose 1 life. If seven or more creatures died this turn, instead you draw seven cards and you lose 7 life" (Tallyman of Nurgle).
//  - "Target creature you control fights target creature you don't control. Ferocious — The creature you control gets +2/+2 until end of turn before it fights if …" (Savage Punch).
//  - "Create two … tokens. Fateful hour — If you have 5 or less life, create five of those tokens instead" (Gather the Townsfolk).
import { definitionFor, conditionHolds, locateCardInGame, resolveAmount } from './effects.js';
import { lifeGainedB116A } from './effects-b116A.js';
import { parseDescB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES136 = new Set([...(CREATURE_TYPES || []).map(x => String(x).toLowerCase()), 'hero']);   // Hero (Marvel) is not in the data file yet

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const HAND_TYPES = 'land|artifact|creature|enchantment|instant|sorcery|planeswalker';
const isThat = w => /^creature$/i.test(w) || TYPES136.has(String(w).toLowerCase());

export const QUICK_B136B = /^(?:that source'?s controller gets .+ poison counters?$|put (?:an?|one) \+1\/\+1 counter on .+ and (?:an?|one) \+1\/\+1 counter on each [a-z ]+ you control$|put (?:an?|one|two) \+1\/\+1 counters? on each creature (?:you control with modular|that entered the battlefield under your control this turn)$|you and target opponent each create |put .+ counters? on that \w+ (?:and|for each creature blocking it)|(?:you may )?put (?:an? |up to (?:one|two) )[a-z]+ cards? (?:with mana value less than or equal to that damage )?from your hand onto the battlefield|put a number of \+1\/\+1 counters on it equal to the amount of life you gained this turn or|.+ deals damage to that player equal to the number of curses attached to them$)/i;

/** Walker tokens (The Walking Dead): "create three Walker tokens" is three 2/2 black Zombie creature tokens named Walker. */
export function rewriteB136B(text) {
  return String(text || '').replace(/\b(creates?) (an?|one|two|three|four|five|six|\d+) Walker tokens?\b/gi, (_, v, n) => `${v} ${n} 2/2 black Zombie creature token${/^(?:an?|one|1)$/i.test(n) ? '' : 's'} named Walker`);
}

/** One sentence. `reqLen` is the number of requirements the ability already has (binds stay unique). */
export function compileB136B(c, compileFn, sourceName = 'This card', reqLen = 0) {
  const t = clean(c);
  let m;
  // Thran Spider
  if (compileFn && (m = t.match(/^you and target opponent each create (an? tapped [A-Za-z]+ token)$/i))) {
    const a = compileFn(`Create ${m[1]}.`, { sourceName }), b = compileFn(`Target opponent creates ${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'create-token' || a.requirements.length) return null;
    if (!ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'create-token' || b.effects[0].forPlayerBind !== 'player0' || b.requirements.length !== 1 || b.requirements[0].kind !== 'player' || b.requirements[0].scope !== 'opponent') return null;
    const bind = `player${reqLen}`;
    return { effects: [a.effects[0], { ...b.effects[0], forPlayerBind: bind }], requirements: [{ ...b.requirements[0], bind }] };
  }
  // Captain America: two counters, one on the event's creature, one on this permanent.
  if ((m = t.match(/^put (an?|one|two|three) (\+1\/\+1) counters? on that (\w+) and (an?|one|two|three) (\+1\/\+1) counters? on (.+)$/i)) && isThat(m[3])) {
    const self = m[6];
    if (!(self === sourceName || self === String(sourceName).split(',')[0] || /^(?:this (?:creature|permanent)|SELFNAME)$/i.test(self))) return null;
    return { effects: [{ kind: 'counter', bind: 'thatCard', counter: m[2], amount: NUM[m[1].toLowerCase()] }, { kind: 'counter', bind: 'sourceId', counter: m[5], amount: NUM[m[4].toLowerCase()] }], requirements: [] };
  }
  // She-Hulk: one counter per creature blocking that attacker.
  if ((m = t.match(/^put (an?|one|two) (\+1\/\+1) counters? on that (\w+) for each creature blocking it$/i)) && isThat(m[3])) {
    const n = NUM[m[1].toLowerCase()];
    return { effects: [{ kind: 'counter', bind: 'thatCard', counter: m[2], amount: n === 1 ? { kind: 'b101-blockers' } : { kind: 'b101-math', op: 'times', a: { kind: 'b101-blockers' }, b: n } }], requirements: [] };
  }
  // Covert Technician / Patron of the Moon: cards from hand onto the battlefield (each pick optional).
  if ((m = t.match(new RegExp(`^(?:you may )?put (an? |up to (one|two) )(${HAND_TYPES}) cards? (with mana value less than or equal to that damage )?from your hand onto the battlefield( tapped)?$`, 'i')))) {
    const n = m[2] ? NUM[m[2].toLowerCase()] : 1, type = m[3].toLowerCase(), mv = !!m[4];
    const effects = [], requirements = [];
    for (let i = 0; i < n; i++) {
      const bind = `handCard${reqLen + i}`;
      requirements.push({ kind: 'hand-card', bind, filter: mv ? '' : type, ...(mv ? { fitsWords: `${type} with mana value EVENTAMOUNT or less` } : {}), label: `${n > 1 ? 'a' : 'a'} ${type} card${mv ? ' with mana value up to the damage' : ''} to put onto the battlefield` });
      effects.push({ kind: 'hand-to-battlefield-any', bind, tapped: !!m[5], optionalTarget: true });
    }
    return { effects, requirements };
  }
  // Arcbound Overseer / Shaile
  if ((m = t.match(/^put (an?|one|two) (\+1\/\+1) counters? on each creature (you control with modular|that entered the battlefield under your control this turn)$/i)))
    return { effects: [{ kind: 'b136B-counter-set', mode: /modular/.test(m[3]) ? 'modular' : 'entered', counter: m[2], amount: NUM[m[1].toLowerCase()] }], requirements: [] };
  // Ich-Tekik: a counter on this permanent, and one on each creature of a type you control
  if (compileFn && (m = t.match(/^put (an?|one) (\+1\/\+1) counter on (.+?) and (an?|one) \+1\/\+1 counter on (each [a-z ]+ you control)$/i)) && (m[3] === sourceName || m[3] === String(sourceName).split(',')[0] || /^(?:this (?:creature|permanent)|SELFNAME)$/i.test(m[3]))) {
    const r = compileFn(`Put a +1/+1 counter on ${m[5]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-each' || r.requirements.length || r.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'counter', bind: 'sourceId', counter: m[2], amount: 1 }, r.effects[0]], requirements: [] };
  }
  // Reaper of Sheoldred: whoever controls the damage source (the damage event's controller, bound as eventController)
  if ((m = t.match(/^that source'?s controller gets (an?|one|two|three) poison counters?$/i)))
    return { effects: [{ kind: 'player-counter', counter: 'poison', amount: NUM[m[1].toLowerCase()], scope: 'you', playerBind: 'eventController' }], requirements: [] };
  // Willowdusk, Essence Seer ("Choose another target creature." is read on its own; "it" is that creature)
  if (/^put a number of \+1\/\+1 counters on it equal to the amount of life you gained this turn or the amount of life you lost this turn, whichever is greater$/i.test(t))
    return { effects: [{ kind: 'counter', bind: 'eventCard', counter: '+1/+1', amount: { kind: 'b136B-life-max' } }], requirements: [] };
  // Curse of Thirst
  if ((m = t.match(/^(.+?) deals damage to that player equal to the number of curses attached to them$/i)) && (m[1] === sourceName || /^(?:this aura|SELFNAME)$/i.test(m[1])))
    return { effects: [{ kind: 'damage', amount: { kind: 'b136B-curses' }, bind: 'eventPlayer', sourceName }], requirements: [] };
  return null;
}

/** Whole ability text (more than one sentence). */
export function wholeB136B(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').split('\n').map(x => x.trim()).filter(x => x && !/^Flashback\b/i.test(x)).join(' ');
  let m;
  // Increasing Savagery
  if (compileFn && (m = s.match(/^put (\w+) \+1\/\+1 counters on target creature\.\s*if this spell was cast from a graveyard, put (\w+) \+1\/\+1 counters on that creature instead\.?$/i)) && NUM[m[1].toLowerCase()] > 0 && NUM[m[2].toLowerCase()] > 0) {
    const r = compileFn(`Put ${m[1]} +1/+1 counters on target creature.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b136B-cast-gy', a: NUM[m[1].toLowerCase()], b: NUM[m[2].toLowerCase()] } }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Malanthrope / Grey Host Reinforcements: the chosen player's whole graveyard is exiled, then one counter per creature card exiled
  if ((m = s.replace(/^[A-Z][\w' ]+ — /, '').match(/^exile target player'?s graveyard\.\s*put (?:a|an|one|a number of) \+1\/\+1 counters? on (?:this creature|SELFNAME|.+?) (?:for each|equal to the number of) creature cards? exiled this way\.?$/i)) && /\bon (?:this creature|SELFNAME|[^ ]+(?: [^ ]+)?)\b/i.test(s) && (!/\bon (?!this creature|SELFNAME)/i.test(s) || (opts.sourceName && s.includes(`on ${opts.sourceName}`))))
    return { effects: [{ kind: 'b101-exile-graveyard', bind: 'player0', whole: true }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: { kind: 'b114-log', verb: 'exiled', alts: parseDescB113('creature'), card: true } }], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }], unsupported: [], supported: true };
  // The Final Days: X tokens (X = creature cards in your graveyard) instead when cast from a graveyard
  if (compileFn && (m = s.match(/^(create (\w+) .+? tokens?)\.\s*if this spell was cast from a graveyard, instead create x of those tokens, where x is the number of (creature cards in your graveyard)\.?$/i)) && NUM[m[2].toLowerCase()] > 0) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, opts), n = compileFn(`Draw a card for each ${m[3]}.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || typeof r.effects[0].amount !== 'number' || r.requirements.length) return null;
    if (!ok(n) || n.effects.length !== 1 || n.effects[0].kind !== 'draw' || !n.effects[0].amount || typeof n.effects[0].amount !== 'object') return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b136B-cast-gy', a: r.effects[0].amount, b: n.effects[0].amount } }], requirements: [], unsupported: [], supported: true };
  }
  // Tallyman of Nurgle: the same draw and life loss, with seven where seven or more creatures died
  if (compileFn && (m = s.replace(/^[A-Z][\w' -]+ — /, '').match(/^(if a creature died this turn, )?you draw a card and you lose 1 life\.\s*if seven or more creatures died this turn, instead you draw seven cards and you lose 7 life\.?$/i))) {
    const r = compileFn(`${m[1] || ''}You draw a card and you lose 1 life.`.replace(/^i/, 'I'), opts), fx = r.effects || [], pre = m[1] ? fx.slice(0, 1) : [], body = fx.slice(pre.length);
    if (!ok(r) || (m[1] && !(pre[0]?.kind === 'condition' && pre[0].test === 'creature-died')) || body.length !== 2 || body[0].kind !== 'draw' || body[1].kind !== 'life' || body[0].amount !== 1 || body[1].amount !== 1 || r.requirements.length) return null;
    const sw = { kind: 'b136B-test', cond: { kind: 'condition', test: 'creatures-died', min: 7 }, a: 1, b: 7 };
    return { effects: [...pre, { ...body[0], amount: sw }, { ...body[1], amount: sw }], requirements: [], unsupported: [], supported: true };
  }
  // Wisecrack: the creature's own damage first, then 2 damage to its controller if it is still an attacking creature
  if (compileFn && (m = s.match(/^target creature deals damage equal to its power to itself\.\s*if that creature is attacking, (.+?) deals 2 damage to that creature'?s controller\.?$/i)) && (m[1] === opts.sourceName || /^(?:this spell|SELFNAME)$/i.test(m[1]))) {
    const r = compileFn('Target creature deals damage to itself equal to its power.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b136B-attacker-controller-damage', bind: r.effects[0].bind, amount: 2, sourceName: opts.sourceName || m[1] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Savage Punch
  if (compileFn && (m = s.match(/^(target creature you control fights target creature you don't control)\.\s*ferocious — the creature you control gets \+2\/\+2 until end of turn before it fights if you control a creature with power 4 or greater\.?$/i))) {
    const f = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, opts), p = compileFn('If you control a creature with power 4 or greater, target creature you control gets +2/+2 until end of turn.', opts);
    if (!ok(f) || f.effects.length !== 1 || f.effects[0].kind !== 'fight' || f.requirements.length !== 2) return null;
    if (!ok(p) || p.effects.length !== 2 || p.effects[0].kind !== 'condition' || p.effects[1].kind !== 'pump' || p.effects[0].skip !== 1) return null;
    return { effects: [p.effects[0], { ...p.effects[1], bind: f.effects[0].sourceBind }, f.effects[0]], requirements: f.requirements, unsupported: [], supported: true };
  }
  // Brood Birthing: three tokens if you control one, otherwise one of those tokens
  if (compileFn && (m = s.match(/^if you control (an? [A-Za-z ]+?), create (\w+) (.+? tokens?)\.\s*(?:they have ("[^"]+")\.?\s*)?otherwise, create one of those tokens\.?$/i)) && NUM[m[2].toLowerCase()] > 1) {
    const tok = m[3].replace(/tokens$/i, 'token'), r = compileFn(`Create one ${tok}.${m[4] ? ` It has ${m[4]}.` : ''}`, opts), c = compileFn(`If you control ${m[1]}, draw a card.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.effects[0].amount !== 1 || r.requirements.length) return null;
    if (!ok(c) || c.effects[0]?.kind !== 'condition' || c.effects[0].test !== 'control') return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b136B-test', cond: { ...c.effects[0], skip: 0 }, a: 1, b: NUM[m[2].toLowerCase()] } }], requirements: [], unsupported: [], supported: true };
  }
  // Deliver from Chaos: exile it, then X tokens where X is that permanent's mana value
  if (compileFn && (m = s.match(/^(exile target (?:artifact or creature|creature|artifact|enchantment|nonland permanent|permanent))\.\s*create x (\d+\/\d+ .+? tokens?), where x is that permanent'?s mana value\.?$/i))) {
    const e = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, opts), c = compileFn(`Create three ${m[2]}.`, opts);
    if (!ok(e) || e.effects.length !== 1 || e.effects[0].kind !== 'exile' || e.requirements.length !== 1 || e.requirements[0].kind !== 'target') return null;
    if (!ok(c) || c.effects.length !== 1 || c.effects[0].kind !== 'create-token' || c.effects[0].amount !== 3 || c.requirements.length) return null;
    return { effects: [e.effects[0], { ...c.effects[0], amount: { kind: 'b117A-mv', bind: e.effects[0].bind } }], requirements: e.requirements, unsupported: [], supported: true };
  }
  // Dispersal Shield
  if (compileFn && /^counter target spell if its mana value is less than or equal to the greatest mana value among permanents you control\.?$/i.test(s)) {
    const r = compileFn('Counter target spell.', opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter-spell' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b136B-counter-if-mv', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Gather the Townsfolk
  if (compileFn && (m = s.match(/^(create (\w+) .+? tokens?)\.\s*fateful hour — if you have 5 or less life, create (\w+) of those tokens instead\.?$/i)) && NUM[m[2].toLowerCase()] > 0 && NUM[m[3].toLowerCase()] > 0) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || typeof r.effects[0].amount !== 'number' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b136B-life-le', n: 5, a: r.effects[0].amount, b: NUM[m[3].toLowerCase()] } }], requirements: [], unsupported: [], supported: true };
  }
  return null;
}

/** Applies the effects above (effects.js hands every "b136B-" kind here; returns true when it handled it). */
export function applyB136B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b136B-attacker-controller-damage') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    const attacking = !!hit && hit.zone === 'battlefield' && (hit.card.attacking || (game.combatState?.attackers || []).some(a => a.instanceId === hit.card.instanceId));
    if (!attacking) { notes.push('That creature is not an attacking creature, so its controller takes no damage.'); return true; }
    const who = hit.card.controllerId || hit.player?.playerId;
    bindings.b136BWho = who;
    notes.push(...(applyFx([{ kind: 'damage', amount: effect.amount, bind: 'b136BWho', sourceName: effect.sourceName }]) || []));
    return true;
  }
  if (effect.kind === 'b136B-counter-if-mv') {
    const spell = resolveAmount(game, controllerId, { kind: 'stack-mana-value', stackBind: effect.bind }, bindings);
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const best = Math.max(0, ...(me?.deck?.battlefield || []).map(c => { const d = definitionFor(game, c); return Number(d?.manaValue ?? d?.cmc ?? 0) || 0; }));
    if (spell > best) { notes.push(`The spell's mana value (${spell}) is greater than ${best}, so it is not countered.`); return true; }
    notes.push(...(applyFx([{ kind: 'counter-spell', bind: effect.bind }]) || []));
    return true;
  }
  if (effect.kind !== 'b136B-counter-set') return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const entered = game.turnTally?.turn === Number(game.turnNumber || 0) ? (game.turnTally.entered || []) : [];
  const ids = (me?.deck?.battlefield || []).filter(c => {
    const d = definitionFor(game, c);
    if (!/\bCreature\b/.test(String(d?.typeLine || '').split('—')[0])) return false;
    if (effect.mode === 'modular') return /\bmodular\b/i.test([...(d?.keywords || []), d?.oracleText || ''].join(' '));
    return entered.some(e => e.id === c.instanceId && e.controllerId === controllerId);
  }).map(c => c.instanceId);
  for (const id of ids) { bindings.b136BSet = id; notes.push(...(applyFx([{ kind: 'counter', bind: 'b136BSet', counter: effect.counter, amount: effect.amount }]) || [])); }
  if (!ids.length) notes.push('No creature got a counter.');
  return true;
}

/** Amounts (resolveAmount in effects.js hands every "b136B-" kind here). */
export function amountB136B(game, controllerId, amount, bindings = {}) {
  switch (amount.kind) {
    case 'b136B-life-max': {
      const lost = game.lostLifeAmount?.[controllerId];
      return Math.max(Number(lifeGainedB116A(game, controllerId) || 0), lost && lost.turn === game.turnNumber ? Number(lost.n || 0) : 0);
    }
    case 'b136B-life-le': { const me = (game.players || []).find(p => p.playerId === controllerId); return Number(me?.life ?? 99) <= amount.n ? amount.b : amount.a; }
    case 'b136B-test': return conditionHolds(game, controllerId, amount.cond, bindings) ? amount.b : amount.a;
    case 'b136B-cast-gy':
      return conditionHolds(game, controllerId, { kind: 'condition', test: 'b113-cast-from', zone: 'graveyard' }, bindings) ? (typeof amount.b === 'object' ? resolveAmount(game, controllerId, amount.b, bindings) : amount.b) : amount.a;
    case 'b136B-curses': {
      const who = bindings.eventPlayer;
      if (!who) return 0;
      return (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => c.attachedTo === who && /\bCurse\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[1] || '')).length;
    }
  }
  return 0;
}
