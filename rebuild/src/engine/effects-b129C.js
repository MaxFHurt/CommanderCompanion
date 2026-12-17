// Phase 14 batch 19 (agent C): keyword-ish and "NOFIRE" cards from the popularity list. All code here; effects.js has only hook lines.
//  - "you may return up to one target creature card from your graveyard to your hand" (Sword of Light and Shadow): the "up to one" is
//    already the "you may", so it reads as the ordinary "you may return target …".
//  - "Create five tokens that are copies of another target creature you control." (Orthion): the single copy, repeated; the sentences after it
//    ("They gain haste. Sacrifice them at the beginning of the next end step.") already read.
//  - "Roll a d20." then "You create a number of 1/1 … tokens equal to the result." (Ancient Gold Dragon): X is the die result.
//  - "Sacrifice a creature. If you can't, sacrifice this artifact." (Eldrazi Monument): the sacrifice, then the source if nothing could be sacrificed.
//  - "If the amount of mana spent to cast that spell is greater than Liberator's power, …" (Liberator, Urza's Battlethopter): intervening if.
//  - "If you exiled a land card this way, …" / "nonland card" after "Exile the top two cards …" (Bonehoard Dracosaur).
//  - "If <cast condition>, prevent all damage that would be dealt to you this turn." (Ultimate Magic: Holy): the generic "if" reader skips "would".
//  - Thieving Skydiver: "gain control of target artifact … If that artifact is an Equipment, attach it to this creature."
//  - Meren of Clan Nel Toth: "choose target creature card in your graveyard. If its mana value is less than or equal to the number of experience counters
//    you have, return it to the battlefield. Otherwise, put it into your hand."
//  - Delayed Blast Fireball: "deals 2 damage to each opponent and each creature they control. If this spell was cast from exile, it deals 5 … instead."
//  - Swarmyard Massacre: "each creature that isn't an Insect, Rat, Spider, or Squirrel gets -1/-1 until end of turn for each creature you control that's one."
//  - Teferi's Puzzle Box: "that player puts the cards in their hand on the bottom of their library in any order, then draws that many cards." (order not asked, as for Arjun)
//  - Alexios, Deimos of Kosmos: "that player gains control of Alexios, untaps it, and puts a +1/+1 counter on it."
//  - Replicating Ring: "Then if it has eight or more night counters on it, remove all of them and create eight colorless snow artifact tokens named … with \"{T}: Add one mana of any color.\""
//  - Deadbridge Chant: "choose a card at random in your graveyard. If it's a creature card, put it onto the battlefield. Otherwise, put it into your hand."
//  - Lifeblood Hydra: "you gain life and draw cards equal to its power" (the power it had as it died).
//  - Canopy Gargantuan: "put a number of +1/+1 counters on each other creature you control equal to that creature's toughness."
import { locateCardInGame, definitionFor, parseCondition, cardMatchesFilter, numberFromText, moveCard } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { effectivePower, effectiveToughness } from './combat.js';

const reqCount = parts => parts.reduce((n, p) => n + (p.requirements || []).length, 0);
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const NUMW = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const clean = t => String(t || '').trim().replace(/\.$/, '');
const esc = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

export const QUICK_B129C = /^(?:you gain life and draw cards equal to its power\.?$|put a number of \+1\/\+1 counters on each (?:other )?creature you control equal to that creature's (?:toughness|power)\.?$|(?:then )?if it has \w+ or more \w+ counters on it, remove all of them and create |that player gains control of |(?:then )?each creature that isn't an? |you may return up to one target |create (?:two|three|four|five|six|seven|eight|nine|ten) tokens that are copies of |if (?:this spell|it) was cast from [a-z ]+, prevent all damage that would be dealt to you this turn\.?$)/i;

/** One sentence. */
export function compileB129C(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Sword of Light and Shadow: "you may return up to one target creature card from your graveyard to your hand" (the part after "and").
  if (!reqCount0 && compileFn && (m = t.match(/^you may return up to one target ([a-z ]+ card) from your graveyard to your hand$/i))) {
    const r = compileFn(`You may return target ${m[1]} from your graveyard to your hand.`, { sourceName });
    return ok(r) ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Orthion: "Create five tokens that are copies of another target creature you control."
  if (!reqCount0 && compileFn && (m = t.match(/^create (two|three|four|five|six|seven|eight|nine|ten) tokens that are copies of ((?:another )?target creature you control)$/i))) {
    const r = compileFn(`Create a token that's a copy of ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-token' || r.requirements.length !== 1) return null;
    return { effects: Array.from({ length: NUMW[m[1].toLowerCase()] }, () => ({ ...r.effects[0] })), requirements: r.requirements };
  }
  // Ultimate Magic: Holy: "If this spell was cast from exile, prevent all damage that would be dealt to you this turn."
  if (compileFn && (m = t.match(/^if ((?:this spell|it) was cast from (?:exile|your hand|a graveyard|your graveyard)), (prevent all damage that would be dealt to you this turn)$/i))) {
    const cond = parseCondition(normalizeSelfB113(m[1].replace(/^it /i, 'this spell ')));
    const r = compileFn(`${m[2].charAt(0).toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!cond || !/^b(?:113|49)-/.test(cond.test || '') || !ok(r) || r.effects.length !== 1 || r.requirements.length) return null;
    return { effects: [{ kind: 'condition', ...cond, skip: 1 }, ...r.effects], requirements: [] };
  }
  // Alexios: control goes to the player whose upkeep it is; Alexios untaps and gets the counter.
  if ((m = t.match(/^that player gains control of ([A-Za-z' ,-]+?), untaps it, and puts a \+1\/\+1 counter on it$/i)) && sourceName && (m[1] === sourceName || m[1] === String(sourceName).split(',')[0] || /^this creature$/i.test(m[1])))
    return { effects: [{ kind: 'b101-give-control', playerBind: 'eventPlayer' }, { kind: 'untap', bind: 'sourceId' }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }], requirements: [] };
  // Replicating Ring: the counters, then the named snow tokens (the source's own counters only).
  if ((m = t.match(/^(?:then )?if it has (\w+) or more ([a-z]+) counters on it, remove all of them and create (\w+) colorless snow artifact tokens named ([A-Z][A-Za-z' ]+?) with "(\{T\}: Add one mana of any color\.)"$/i))) {
    const need = numberFromText(m[1]), n = numberFromText(m[3]);
    if (!need || !n || n > 20) return null;
    return { effects: [{ kind: 'condition', test: 'source-counter-count', counter: m[2].toLowerCase(), min: need, skip: 2 },
      { kind: 'remove-counter', bind: 'sourceId', counter: m[2].toLowerCase(), amount: { kind: 'b114-counters-on', bind: 'sourceId', counter: m[2].toLowerCase() } },
      { kind: 'create-token', amount: n, name: m[4], typeLine: 'Token Snow Artifact', oracleText: m[5], colors: [], keywords: [] }], requirements: [] };
  }
  // Lifeblood Hydra: the power it had as it died (triggerBindings sets __lastPower when the text says "its power").
  if (/^you gain life and draw cards equal to its power$/i.test(t))
    return { effects: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: '__lastPower' }, deltaSign: 1 }, { kind: 'set-x', amount: { kind: 'binding', bind: '__lastPower' } }, { kind: 'draw', scope: 'you', amount: 'X' }], requirements: [] };
  // Canopy Gargantuan
  if ((m = t.match(/^put a number of \+1\/\+1 counters on each (other )?creature you control equal to that creature's (toughness|power)$/i)))
    return { effects: [{ kind: 'b129C-counters-by-stat', other: !!m[1], stat: m[2].toLowerCase() }], requirements: [] };
  // Swarmyard Massacre
  if ((m = t.match(/^(?:then )?each creature that isn't an? ([A-Z][a-z]+(?:, [A-Z][a-z]+)*,? or [A-Z][a-z]+) gets -1\/-1 until end of turn for each creature you control that's an? ([A-Z][a-z]+(?:, [A-Z][a-z]+)*,? or [A-Z][a-z]+)$/i)) && m[1].toLowerCase() === m[2].toLowerCase()) {
    const types = m[1].split(/,? or |, /).map(x => x.trim()).filter(Boolean);
    const known = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
    if (types.length < 2 || !types.every(x => known.has(x.toLowerCase()))) return null;
    return { effects: [{ kind: 'b129C-shrink-unless-types', types, power: -1, toughness: -1 }], requirements: [] };
  }
  return null;
}

/** Several sentences. Returns { part, consumed } or null. */
export function compileSeqB129C(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1]), c3 = clean(clauses[i + 2]);
  let m, m2;
  // Ancient Gold Dragon: "Roll a d20. You create a number of 1/1 blue Faerie Dragon creature tokens with flying equal to the result."
  if ((m = a.match(/^(?:you )?roll a d(\d+)$/i)) && (m = b.match(/^you create a number of (.+? tokens?(?: with [a-z, ]+)?) equal to the result$/i))) {
    const roll = compileFn(`Roll a d${a.match(/d(\d+)/i)[1]}.`, { sourceName });
    const make = compileFn(`Create X ${m[1].replace(/ token$/i, ' tokens')}.`, { sourceName });
    if (!ok(roll) || roll.effects.length !== 1 || roll.effects[0].kind !== 'roll-die' || !ok(make) || make.effects.length !== 1 || make.effects[0].kind !== 'create-token' || make.effects[0].amount !== 'X'
      || make.requirements.some(q => !(q.kind === 'number' && q.bind === 'X'))) return null;
    return { part: plain([roll.effects[0], { kind: 'set-x', amount: { kind: 'binding', bind: 'dieResult' } }, make.effects[0]]), consumed: 2 };
  }
  // Eldrazi Monument: "Sacrifice a creature. If you can't, sacrifice this artifact."
  if ((m = b.match(/^if you can't, sacrifice (this (?:artifact|enchantment|creature|permanent|land))$/i)) && /^sacrifice (?:a|an) [a-z]+$/i.test(a)) {
    const first = compileFn(`${a}.`, { sourceName });
    if (!ok(first) || first.effects.length !== 1 || first.effects[0].kind !== 'sacrifice-many' || first.effects[0].amount !== 1 || (first.effects[0].scope && first.effects[0].scope !== 'you')) return null;
    const rest = compileFn(`Sacrifice ${m[1]}.`, { sourceName });
    if (!ok(rest) || rest.effects.length !== 1 || rest.effects[0].kind !== 'sacrifice' || rest.requirements.length) return null;
    return { part: plain([{ ...first.effects[0], requireDone: true }, { kind: 'condition', test: 'b120B-notdone', skip: 1 }, rest.effects[0]], first.requirements), consumed: 2 };
  }
  // Teferi's Puzzle Box: the Arjun reading, run by the player whose draw step it is.
  if (compileFn && /^that player puts the cards in their hand on the bottom of their library in any order, then draws that many cards$/i.test(a)) {
    const r = compileFn('Put the cards in your hand on the bottom of your library in any order, then draw that many cards.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b128B-hand-bottom-draw') return null;
    return { part: plain([{ ...r.effects[0], forPlayerBind: 'eventPlayer' }]), consumed: 1 };
  }
  // Delayed Blast Fireball: "… deals 2 damage to each opponent and each creature they control. If this spell was cast from exile, it deals 5 damage to … instead."
  if ((m = a.match(/^(.+?) deals (\d+) damage to (each opponent and each creature they control)$/i)) && (m2 = b.match(/^if this spell was cast from exile, it deals (\d+) damage to each opponent and each creature they control instead$/i)) && /^(?:this spell|SELFNAME|SELF)$/i.test(m[1].trim().replace(new RegExp(`^${esc(sourceName || '\u0000')}$`, 'i'), 'SELF'))) {
    const lo = compileFn(`${m[1]} deals ${m[2]} damage to ${m[3]}.`, { sourceName }), hi = compileFn(`${m[1]} deals ${m2[1]} damage to ${m[3]}.`, { sourceName });
    if (!ok(lo) || !ok(hi) || lo.requirements.length || hi.requirements.length || lo.effects.length !== hi.effects.length || !lo.effects.every(e => e.kind === 'damage-each')) return null;
    const cond = { kind: 'condition', test: 'b113-cast-from', zone: 'exile', iv: false };
    return { part: plain([{ ...cond, negate: true, skip: lo.effects.length }, ...lo.effects, { ...cond, skip: hi.effects.length }, ...hi.effects]), consumed: 2 };
  }
  // Thieving Skydiver: "If that artifact is an Equipment, attach it to this creature." joins the "gain control" part before it (same "if it was kicked").
  if (/^if that (?:artifact|permanent) is an? equipment, attach it to (?:this creature|SELFNAME)$/i.test(a) || (sourceName && new RegExp(`^if that (?:artifact|permanent) is an? equipment, attach it to ${esc(sourceName)}$`, 'i').test(a))) {
    const prev = parts[parts.length - 1], fx = prev?.effects || [];
    const g = fx.findIndex(e => e.kind === 'gain-control' && !e.untilEndOfTurn && typeof e.bind === 'string');
    if (g >= 0 && g === fx.length - 1 && (g === 0 || (g === 1 && fx[0].kind === 'condition' && fx[0].skip === 1))) {
      if (g === 1) fx[0] = { ...fx[0], skip: 2 };
      fx.push({ kind: 'b129C-attach-equipment', bind: fx[g].bind });
      return { part: plain([]), consumed: 1 };
    }
    return null;
  }
  // Deadbridge Chant
  if (/^choose a card at random in your graveyard$/i.test(a) && /^if it'?s a creature card, put it onto the battlefield$/i.test(b) && /^otherwise, put it into your hand$/i.test(c3))
    return { part: plain([{ kind: 'b129C-random-gy-split' }]), consumed: 3 };
  // Meren of Clan Nel Toth
  if ((m = a.match(/^choose target (creature card) in your graveyard$/i)) && /^if that card'?s mana value is less than or equal to the number of experience counters you have, return it to the battlefield$/i.test(b)
    && /^otherwise, put it into your hand$/i.test(c3)) {
    const bind = `grave${reqCount(parts)}`;
    return { part: plain([{ kind: 'b129C-experience-return', bind }], [{ kind: 'graveyard-target', bind, scope: 'target creature card in your graveyard', label: 'target creature card in your graveyard' }]), consumed: 3 };
  }
  return null;
}

/** Conditions: "the amount of mana spent to cast that spell is greater than SELF's power", "you exiled a land / nonland card this way". */
export function parseConditionB129C(t0) {
  const t = clean(normalizeSelfB113(String(t0 || '').trim())).replace(/’/g, "'");
  let m;
  if (/^the amount of mana spent to cast that spell is greater than this (?:creature|permanent|artifact)'s power$/i.test(t)) return { test: 'b129C-mana-gt-power', iv: true };
  if ((m = t.match(/^you exiled an? (land|nonland) card this way$/i))) return { test: 'b129C-exiled-type', type: m[1].toLowerCase() };
  return null;
}
export function conditionHoldsB129C(game, controllerId, effect, bindings) {
  if (effect.test === 'b129C-mana-gt-power') {
    const hit = locateCardInGame(game, bindings.sourceId);
    if (!hit || hit.zone !== 'battlefield' || bindings.eventManaSpent == null) return false;
    return Number(bindings.eventManaSpent) > Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0);
  }
  if (effect.test === 'b129C-exiled-type') {
    const ids = [].concat(bindings.lastMoved || []);
    const types = ids.map(id => locateCardInGame(game, id)).filter(h => h && h.zone === 'exile').map(h => /\bLand\b/.test(String(definitionFor(game, h.card)?.typeLine || '').split('—')[0]));
    return effect.type === 'land' ? types.some(Boolean) : types.some(x => !x);
  }
  return undefined;
}

/** Effects. Returns true when handled. */
export function applyB129C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b129C-attach-equipment') {
    const eid = bindings[effect.bind], eq = eid && locateCardInGame(game, eid), src = locateCardInGame(game, bindings.sourceId);
    if (!eq || eq.zone !== 'battlefield' || (eq.card.controllerId || eq.player?.playerId) !== controllerId) { notes.push('The artifact did not change control, so nothing is attached.'); return true; }
    if (!/\bEquipment\b/.test(String(definitionFor(game, eq.card)?.typeLine || ''))) return true;
    if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield, so the Equipment is not attached.'); return true; }
    applyFx([{ kind: 'attach', equipmentBind: effect.bind, creatureBind: 'sourceId' }]);
    return true;
  }
  if (effect.kind === 'b129C-experience-return') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (!hit || hit.zone !== 'graveyard') { notes.push('The chosen card is no longer in the graveyard.'); return true; }
    const me = (game.players || []).find(p => p.playerId === controllerId), xp = Number(me?.counters?.experience || 0);
    const d = definitionFor(game, hit.card), mv = Number(d?.manaValue ?? d?.cmc ?? 0);
    applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: mv <= xp ? 'battlefield' : 'hand' }]);
    return true;
  }
  if (effect.kind === 'b129C-random-gy-split') {
    const me = (game.players || []).find(p => p.playerId === controllerId), pool = me?.deck?.graveyard || [];
    if (!pool.length) { notes.push('Your graveyard is empty, so no card is chosen.'); return true; }
    const c = pool[Math.floor(Math.random() * pool.length)], d = definitionFor(game, c), isCreature = /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
    notes.push(`${d?.name || 'A card'} is chosen at random.`);
    applyFx([{ kind: 'b129C-move-id', id: c.instanceId, to: isCreature ? 'battlefield' : 'hand' }]);
    return true;
  }
  if (effect.kind === 'b129C-move-id') {
    const hit = locateCardInGame(game, effect.id);
    if (hit && hit.zone === 'graveyard') moveCard(game, effect.id, effect.to, { controllerId, to: effect.to, onEvent: emit });
    return true;
  }
  if (effect.kind === 'b129C-counters-by-stat') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    const rows = (me?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, 'creature') && !(effect.other && c.instanceId === bindings.sourceId))
      .map(c => ({ id: c.instanceId, n: Math.max(0, Number(effect.stat === 'power' ? effectivePower(c, definitionFor(game, c), game) : effectiveToughness(c, definitionFor(game, c), game)) || 0) }));
    for (const r of rows) if (r.n > 0) { bindings.__b129CCt = r.id; applyFx([{ kind: 'counter', bind: '__b129CCt', counter: '+1/+1', amount: r.n }]); }
    return true;
  }
  if (effect.kind === 'b129C-shrink-unless-types') {
    const filter = `creature|anysub:${effect.types.join(',')}`;
    const mine = ((game.players || []).find(p => p.playerId === controllerId)?.deck?.battlefield || []).filter(c => cardMatchesFilter(game, c, filter)).length;
    if (!mine) { notes.push('You control none of those creatures, so nothing shrinks.'); return true; }
    for (const p of game.players || []) for (const c of [...(p.deck?.battlefield || [])]) {
      if (!cardMatchesFilter(game, c, 'creature') || cardMatchesFilter(game, c, filter)) continue;
      bindings.__b129CShrink = c.instanceId;
      applyFx([{ kind: 'pump', bind: '__b129CShrink', power: effect.power * mine, toughness: effect.toughness * mine, expires: 'cleanup' }]);
    }
    return true;
  }
  return false;
}
