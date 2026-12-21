// Phase 15 batch 52 (agent A): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Sigardian Savior: "[If you cast it,] return up to two target creature cards with mana value 2 or less from your graveyard to the battlefield / your hand."
//  - Pulse of the Forge: "<Name> deals 4 damage to target player or planeswalker. Then if that player or that planeswalker's controller has more life than you, return <Name> to its owner's hand."
//  - Bortuk Bonerattle: "If you cast it, choose target creature card in your graveyard. Return that card to the battlefield if its mana value is ≤ the number of basic land types among lands you control. Otherwise, put it into your hand."
//  - Urza's Guilt: "Each player draws two cards, then discards three cards, then loses 4 life."
//  - Hunted Nightmare: "Target opponent puts a deathtouch counter on a creature they control." (that opponent chooses)
//  - Spikeshell Harrier: "Return target creature or Vehicle an opponent controls to its owner's hand. If that opponent's speed is greater than each other player's speed, reduce that opponent's speed by 1. This effect can't reduce their speed below 1."
//  - Celestial Regulator: "Choose target creature you don't control and tap it. If you control a creature with a counter on it, the chosen creature doesn't untap during its controller's next untap step."
//  - Mordenkainen's Polymorph: "Until end of turn, target creature becomes a Dragon with base power and toughness 4/4 and gains flying."
//  - Elvish Branchbender: "Until end of turn, target Forest becomes an X/X Treefolk creature in addition to its other types, where X is the number of Elves you control."
//  - Nissa's Judgment: "Support 2. Choose up to one target creature an opponent controls. Each creature you control with a +1/+1 counter on it deals damage equal to its power to that creature."
//  - Maelstrom Muse: "The next instant or sorcery spell you cast this turn costs {X} less to cast, where X is this creature's power as this ability resolves."
//  - Worf, Intelligence Contractor: "for each opponent, gain control of up to one target creature that player controls with mana value 3 or less until end of turn. Untap those creatures. Until end of turn, they become Warriors in addition to their other types and gain haste."
//  - Laccolith Rig: "you may have it deal damage equal to its power to target creature. If you do, the first creature assigns no combat damage this turn." ("it" / "the first creature" = the enchanted creature)
//  - Sundering Stroke: "deals 7 damage divided as you choose among one, two, or three targets. If at least seven red mana was spent to cast this spell, instead it deals 7 damage to each of those permanents and/or players."
//  - (ops.js castText) Sheoldred's Restoration: "If this spell was kicked, you gain life equal to that card's mana value. Otherwise, you lose that much life."
import { locateCardInGame, definitionFor, resolveAmount } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { conditionHoldsB119B } from './effects-b119B.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
const LAND_WORDS = ['plains', 'island', 'swamp', 'mountain', 'forest'];
const KEYWORDS = new Set(['flying', 'first strike', 'double strike', 'deathtouch', 'lifelink', 'vigilance', 'trample', 'haste', 'reach', 'menace', 'indestructible', 'hexproof', 'shroud']);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB162A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  const self = `(?:this spell|${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())})`;
  let m;
  if (!compileFn || !s) return null;

  // --- Sigardian Savior: a mana-value limit on "up to N target <type> cards from your graveyard"
  if ((m = s.match(/^(if you cast it, )?return (up to )?(one|two|three|four|\d+) target (creature|artifact|enchantment|land|permanent|planeswalker) cards? with mana value (\d+) or (less|greater) from your graveyard to (your hand|the battlefield)\.?$/i))) {
    const n = NUM[m[3].toLowerCase()] ?? Number(m[3]);
    if (!(n >= 1)) return null;
    const bind = 'graveMulti0', type = m[4].toLowerCase();
    const req = { kind: 'graveyard-multi', bind, filter: `${type} with mana value ${m[5]} or ${m[6].toLowerCase()}`, max: n, min: m[2] ? 0 : n, label: `${m[2] ? 'up to ' : ''}${m[3].toLowerCase()} ${type} card${n === 1 ? '' : 's'} with mana value ${m[5]} or ${m[6].toLowerCase()} in your graveyard` };
    const mv = /battlefield/i.test(m[7]) ? { kind: 'graveyard-to-battlefield-many', bind, tapped: false } : { kind: 'graveyard-to-hand-many', bind };
    return done([...(m[1] ? [{ kind: 'condition', test: 'source-cast', skip: 1 }] : []), mv], [req]);
  }

  // --- Pulse of the Forge: damage to a player or planeswalker, then the spell returns to hand if that player (or the planeswalker's controller) has more life
  if ((m = s.match(new RegExp(`^(.+? deals? \\d+ damage to target player or planeswalker)\\. then if that player or that planeswalker's controller has more life than you, return ${self} to its owner's hand\\.?$`, 'i')))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'damage' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || a.requirements[0].scope !== 'target player or planeswalker') return null;
    return done([{ kind: 'b162A-remember-owner', bind: d.bind }, d, { kind: 'b162A-pulse-return', bind: d.bind }], a.requirements);
  }

  // --- Bortuk Bonerattle: reanimate if its mana value fits the number of basic land types, otherwise to hand
  if ((m = s.match(/^(if you cast it, )?choose target creature card in your graveyard\. return that card to the battlefield if its mana value is less than or equal to the number of basic land types among lands you control\. otherwise, put it into your hand\.?$/i))) {
    const a = compileFn('Return target creature card from your graveyard to the battlefield.', { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'return-from-graveyard' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([...(m[1] ? [{ kind: 'condition', test: 'source-cast', skip: 1 }] : []), { kind: 'b162A-domain-return', bind: e.bind }], a.requirements);
  }

  // --- Urza's Guilt: "Each player draws N cards, then discards M cards, then loses K life."
  if ((m = s.match(/^each player draws (\w+) cards?, then discards (\w+) cards?, then loses (\d+) life\.?$/i)) && NUM[m[1].toLowerCase()] && NUM[m[2].toLowerCase()]) {
    const a = compileFn(`Each player draws ${m[1]} cards, then discards ${m[2]} cards.`, { sourceName });
    const b = compileFn(`Each player loses ${m[3]} life.`, { sourceName });
    if (!ok(a) || a.effects.length !== 2 || a.effects[0].kind !== 'draw' || a.effects[0].scope !== 'each-player' || a.effects[1].kind !== 'discard' || a.effects[1].scope !== 'each-player'
      || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'life' || b.effects[0].scope !== 'each-player' || b.requirements.length) return null;
    return done([...a.effects, ...b.effects], a.requirements);
  }

  // --- Hunted Nightmare: "Target opponent puts a <kind> counter on a creature they control." (that opponent chooses which)
  if ((m = s.match(/^target opponent puts (a|an|one) ([a-z+\-\/0-9 ]+?) counter on (?:a|an|one) (creature|artifact|land|enchantment|permanent) they control\.?$/i))) {
    const probe = compileFn('Target opponent sacrifices a creature.', { sourceName });
    const rq = probe?.requirements || [];
    if (!ok(probe) || rq.length !== 2 || rq[0].kind !== 'player' || rq[1].kind !== 'card-selection') return null;
    const counter = m[2].toLowerCase();
    if (/\b(?:that|each|another|other|any|more|all)\b/.test(counter)) return null;
    return done([{ kind: 'counter-many', bind: rq[1].bind, counter, amount: 1 }], [rq[0], { ...rq[1], filter: m[3].toLowerCase(), label: `Choose ${m[3].toLowerCase()} for the ${counter} counter` }]);
  }

  // --- Spikeshell Harrier: bounce, then the opponent's speed drops by 1 if it is greater than every other player's
  if ((m = s.match(/^(return target (?:creature|creature or vehicle|creature or artifact|permanent|nonland permanent) an opponent controls to its owner's hand)\. if that opponent's speed is greater than each other player's speed, reduce that opponent's speed by 1\. this effect can't reduce their speed below 1\.?$/i))) {
    const a = compileFn(`${cap(m[1])}.`, { sourceName });
    const b = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || b.kind !== 'bounce' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target' || !/opponent controls/.test(a.requirements[0].scope || '')) return null;
    return done([{ kind: 'b162A-remember-owner', bind: b.bind }, b, { kind: 'b162A-speed-down', bind: b.bind }], a.requirements);
  }

  // --- Celestial Regulator: "Choose target creature you don't control and tap it. If you control a creature with a counter on it, the chosen creature doesn't untap …"
  if ((m = s.match(/^choose target creature you don't control and tap it\. if you control a creature with a counter on it, the chosen creature doesn't untap during its controller's next untap step\.?$/i))) {
    const a = compileFn("Tap target creature you don't control. If you control a creature with a counter on it, that creature doesn't untap during its controller's next untap step.", { sourceName });
    const fx = a?.effects || [];
    if (!ok(a) || fx.length !== 3 || fx[0].kind !== 'tap' || fx[1].kind !== 'condition' || fx[1].skip !== 1 || fx[2].kind !== 'skip-untap' || fx[2].bind !== fx[0].bind || a.requirements.length !== 1) return null;
    return done(fx, a.requirements);
  }

  // --- Mordenkainen's Polymorph: becomes a <Type> with base power and toughness N/N (replacing its creature types) and gains a keyword until end of turn
  if ((m = s.match(/^until end of turn, target creature becomes an? ([a-z]+) with base power and toughness (\d+)\/(\d+) and gains ([a-z ]+)\.?$/i)) && CREATURE_TYPES.includes(cap(m[1].toLowerCase()))) {
    const t = cap(m[1].toLowerCase());
    const r = compileFn('Destroy target creature.', { sourceName });
    const g = compileFn(`Target creature gains ${m[4]} until end of turn.`, { sourceName });
    const ge = g?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !ok(g) || g.effects.length !== 1 || ge.kind !== 'grant-keyword' || g.requirements.length !== 1 || !KEYWORDS.has(String(ge.keyword).toLowerCase())) return null;
    const bind = r.requirements[0].bind;
    return done([{ kind: 'b101-temp', bind, fx: { kind: 'animate', addTypes: [], subtypes: [t], replaceSubtypes: true, keywords: [], colors: null, power: m[2], toughness: m[3], expires: 'cleanup' }, note: `becomes a ${t} with base power and toughness ${m[2]}/${m[3]} until end of turn` }, { ...ge, bind }], r.requirements);
  }

  // --- Elvish Branchbender: a basic land becomes an X/X creature (in addition to its types), X = number of <Type>s you control
  if ((m = s.match(/^until end of turn, target (plains|island|swamp|mountain|forest) becomes an? x\/x ([a-z]+) creature in addition to its other types, where x is the number of ([a-z]+) you control\.?$/i)) && CREATURE_TYPES.includes(cap(m[2].toLowerCase())) && LAND_WORDS.includes(m[1].toLowerCase())) {
    const c = compileFn(`You gain life equal to the number of ${m[3]} you control.`, { sourceName });
    const l = c?.effects?.[0];
    if (!ok(c) || c.effects.length !== 1 || l.kind !== 'life' || !l.amount || typeof l.amount !== 'object' || c.requirements.length) return null;
    const land = cap(m[1].toLowerCase());
    return done([{ kind: 'set-x', amount: l.amount }, { kind: 'animate', bind: 'target0', power: 'X', toughness: 'X', addTypes: ['Creature'], subtypes: [cap(m[2].toLowerCase())], keywords: [], colors: null, expires: 'cleanup' }],
      [{ kind: 'target', bind: 'target0', scope: `target ${m[1].toLowerCase()}`, label: `target ${land}` }]);
  }

  // --- Nissa's Judgment: Support N, then every creature you control with a +1/+1 counter hits the chosen creature
  if ((m = s.match(/^support (\d+)\. choose up to one target creature an opponent controls\. each creature you control with a \+1\/\+1 counter on it deals damage equal to its power to that creature\.?$/i))) {
    const a = compileFn(`Support ${m[1]}.`, { sourceName });
    const t = compileFn('Destroy up to one target creature an opponent controls.', { sourceName });
    const sup = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || sup.kind !== 'counter-many' || a.requirements.length !== 1 || a.requirements[0].kind !== 'multi-target'
      || !ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'target' || !t.requirements[0].optional) return null;
    const bind = t.requirements[0].bind;
    if (bind === a.requirements[0].bind) return null;
    return done([...a.effects, { kind: 'b162A-each-deals-power', targetBind: bind, withCounter: '+1/+1' }], [...a.requirements, t.requirements[0]]);
  }

  // --- Worf, Intelligence Contractor: a Threaten for each opponent's best small creature (each opponent's own pick)
  if ((m = s.match(/^for each opponent, gain control of up to one target creature that player controls with mana value (\d+) or less until end of turn\. untap those creatures\. until end of turn, they become ([a-z]+)s in addition to their other types and gain haste\.?$/i)) && CREATURE_TYPES.includes(cap(m[2].toLowerCase()))) {
    const one = compileFn('Gain control of target creature until end of turn. Untap it. Until end of turn, it becomes a Warrior in addition to its other types and gains haste.', { sourceName });
    const fx = one?.effects || [];
    if (!ok(one) || fx.length !== 4 || fx[0].kind !== 'gain-control' || !fx[0].untilEndOfTurn || fx[1].kind !== 'untap' || fx[2].kind !== 'animate' || fx[3].kind !== 'grant-keyword' || fx[3].keyword !== 'haste') return null;
    const sub = cap(m[2].toLowerCase());
    return done([{ kind: 'b162A-worf', bind: 'perOpponentB162A', subtype: sub }],
      [{ kind: 'per-opponent-up-to-one', bind: 'perOpponentB162A', filter: `creature|mv<=${m[1]}`, label: `Up to one creature with mana value ${m[1]} or less for each opponent` }]);
  }

  // --- Laccolith Rig (an Aura): the enchanted creature deals damage equal to its power, and then deals no combat damage this turn
  if (/^laccolith rig$/i.test(String(sourceName)) && /^you may have it deal damage equal to its power to target creature\. if you do, the first creature assigns no combat damage this turn\.?$/i.test(s)) {
    const a = compileFn('You may have it deal damage equal to its power to target creature.', { sourceName });
    const fx = a?.effects || [], rq = a?.requirements || [];
    if (!ok(a) || fx.length !== 2 || fx[0].kind !== 'condition' || fx[0].test !== 'chosen' || fx[0].skip !== 1 || fx[1].kind !== 'damage-from-selected-creature' || rq.length !== 2 || rq[0].kind !== 'yes-no' || rq[1].kind !== 'target') return null;
    return done([fx[0], { kind: 'b162A-rig', targetBind: fx[1].targetBind || rq[1].bind }], rq);
  }

  // --- Sundering Stroke: divided damage, or the full amount to each target if enough of one colour was spent
  if ((m = s.match(new RegExp(`^(.+? deals (\\d+) damage divided as you choose among one, two, or three targets)\\. if at least (\\w+) (white|blue|black|red|green) mana was spent to cast this spell, instead (?:this spell|${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())}) deals \\2 damage to each of those permanents and/or players\\.?$`, 'i')))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    const d = a?.effects?.[0], rq = a?.requirements || [];
    const min = NUM[m[3].toLowerCase()] ?? Number(m[3]);
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'distribute' || d.what !== 'damage' || rq.length !== 2 || rq[0].kind !== 'multi-target' || rq[1].kind !== 'distribute' || rq[1].targetsBind !== rq[0].bind || !(min >= 1)) return null;
    return done([{ kind: 'b162A-stroke', distribute: d, targetsBind: rq[0].bind, amount: Number(m[2]), color: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' }[m[4].toLowerCase()], min, sourceName }], rq);
  }

  // --- Maelstrom Muse: "The next instant or sorcery spell you cast this turn costs {X} less to cast, where X is this creature's power as this ability resolves."
  if ((m = s.match(new RegExp(`^the next (instant or sorcery) spell you cast this turn costs \\{x\\} less to cast, where x is (?:this creature|${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())})'s power as this ability resolves\\.?$`, 'i')))) {
    const a = compileFn(`The next ${m[1]} spell you cast this turn costs {2} less to cast.`, { sourceName });
    const e = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || e.kind !== 'b135C-next-less' || a.requirements.length) return null;
    return done([{ kind: 'b162A-next-less-power', tpl: e }]);
  }
  return null;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

export function applyB162A(game, controllerId, effect, bindings, notes, applyFx) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b162A-')) return false;
  if (bindings.skipEffects > 0) { bindings.skipEffects--; return true; }   // a failed "If …" before it skips it

  // The controller of the targeted permanent (or the targeted player), remembered before the target leaves or is hit.
  if (k === 'b162A-remember-owner') {
    const id = bindings[effect.bind], hit = typeof id === 'string' ? locateCardInGame(game, id) : null;
    bindings.__ownerB162A = playerOf(game, id) ? id : hit ? (hit.card.controllerId || hit.player?.playerId || hit.card.ownerId) : null;
    return true;
  }
  if (k === 'b162A-pulse-return') {
    const who = playerOf(game, bindings.__ownerB162A), me = playerOf(game, controllerId);
    if (!who || !me || Number(who.life || 0) <= Number(me.life || 0)) return true;
    if (game.resolvingSpellId && game.resolvingSpellId === bindings.sourceId) { game.spellToHand = bindings.sourceId; notes.push(`${who.displayName} has more life: it returns to its owner's hand as it finishes resolving.`); }
    return true;
  }
  if (k === 'b162A-domain-return') {
    const id = bindings[effect.bind], hit = typeof id === 'string' ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in the graveyard.'); return true; }
    const d = definitionFor(game, hit.card), mv = Math.max(0, Number(d?.manaValue ?? d?.cmc ?? 0));
    const types = Number(resolveAmount(game, controllerId, { kind: 'b101-domain' }, bindings) || 0);
    notes.push(`${d?.name || 'The card'} has mana value ${mv}; ${types} basic land type${types === 1 ? '' : 's'} among lands you control.`);
    notes.push(...applyFx([{ kind: 'return-from-graveyard', bind: effect.bind, to: mv <= types ? 'battlefield' : 'hand', tapped: false }]));
    return true;
  }
  if (k === 'b162A-speed-down') {
    const opp = playerOf(game, bindings.__ownerB162A);
    if (!opp) return true;
    const sp = p => Math.max(0, Number(p.speed || 0)), others = (game.players || []).filter(p => p.playerId !== opp.playerId && !p.eliminated);
    if (sp(opp) > Math.max(0, ...others.map(sp))) { opp.speed = Math.max(1, sp(opp) - 1); notes.push(`${opp.displayName}'s speed is reduced to ${opp.speed}.`); }
    return true;
  }
  if (k === 'b162A-each-deals-power') {
    const tid = bindings[effect.targetBind];
    if (!tid) { notes.push('No creature was chosen.'); return true; }
    const me = playerOf(game, controllerId);
    const dealers = (me?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId && c.instanceId !== tid && /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '') && Number(c.counters?.[effect.withCounter] || 0) > 0).map(c => c.instanceId);
    for (const id of dealers) {
      const src = locateCardInGame(game, id), tgt = locateCardInGame(game, tid);
      if (!src || src.zone !== 'battlefield') continue;
      if (!tgt || tgt.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); break; }
      notes.push(...applyFx([{ kind: 'damage-from-selected-creature', sourceId: id, targetId: tid }]));
    }
    if (!dealers.length) notes.push('You control no creature with a +1/+1 counter on it.');
    return true;
  }
  if (k === 'b162A-worf') {
    const raw = bindings[effect.bind], ids = (raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.values(raw) : [].concat(raw || [])).filter(x => x && x !== 'none');
    for (const cid of ids) {
      const h = locateCardInGame(game, cid);
      if (!h || h.zone !== 'battlefield' || (h.card.controllerId || h.player?.playerId) === controllerId) continue;
      const d = definitionFor(game, h.card);
      if (cardHasKeyword(h.card, d, 'hexproof', game) || cardHasKeyword(h.card, d, 'shroud', game)) { notes.push(`${d?.name || 'That creature'} can't be targeted.`); continue; }
      bindings.__b162Apick = cid;
      notes.push(...applyFx([{ kind: 'gain-control', bind: '__b162Apick', untilEndOfTurn: true }, { kind: 'untap', bind: '__b162Apick' },
        { kind: 'animate', bind: '__b162Apick', power: null, toughness: null, addTypes: [], subtypes: [effect.subtype], keywords: [], colors: null, expires: 'cleanup', typeOnly: true, subtypeOnly: true },
        { kind: 'grant-keyword', bind: '__b162Apick', keyword: 'haste', enabled: true, expires: 'cleanup' }]));
    }
    if (!ids.length) notes.push('No creature was chosen.');
    return true;
  }
  if (k === 'b162A-rig') {
    const aura = locateCardInGame(game, bindings.sourceId), cid = aura?.card?.attachedTo, mine = cid ? locateCardInGame(game, cid) : null;
    const tid = bindings[effect.targetBind], tgt = tid ? locateCardInGame(game, tid) : null;
    if (!mine || mine.zone !== 'battlefield') { notes.push('The enchanted creature is gone.'); return true; }
    if (!tgt || tgt.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
    notes.push(...applyFx([{ kind: 'damage-from-selected-creature', sourceId: cid, targetId: tid }]));
    const now = locateCardInGame(game, cid);
    if (now?.zone === 'battlefield') { now.card.temporaryEffects = [...(now.card.temporaryEffects || []), { kind: 'no-combat-damage', expires: 'cleanup' }]; notes.push(`${definitionFor(game, now.card)?.name || 'The creature'} assigns no combat damage this turn.`); }
    return true;
  }
  if (k === 'b162A-stroke') {
    const full = conditionHoldsB119B(game, controllerId, { test: 'b119B-adamant', color: effect.color, min: effect.min }, bindings);
    if (!full) { notes.push(...applyFx([effect.distribute])); return true; }
    for (const id of [].concat(bindings[effect.targetsBind] || [])) {
      const isPlayer = !!playerOf(game, id), hit = isPlayer ? null : locateCardInGame(game, id);
      if (!isPlayer && (!hit || hit.zone !== 'battlefield')) continue;
      bindings.__b162Atgt = id;
      notes.push(...applyFx([{ kind: 'damage', amount: effect.amount, bind: '__b162Atgt', sourceName: effect.sourceName }]));
    }
    return true;
  }
  if (k === 'b162A-next-less-power') {
    const hit = locateCardInGame(game, bindings.sourceId);
    const n = hit ? Math.max(0, effectivePower(hit.card, definitionFor(game, hit.card), game)) : 0;
    if (n > 0) notes.push(...applyFx([{ ...effect.tpl, amount: n }]));
    else notes.push('Its power is 0: the next spell costs nothing less.');
    return true;
  }
  return false;
}
