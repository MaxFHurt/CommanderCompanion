// Phase 14 batch 11 (agent B): new card wordings. Effect kinds are named 'b121B-...'.
import { numberFromText, locateCardInGame, definitionFor, moveCard, compileEffectText } from './effects.js';
import { effectiveToughness } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

// "When you cycle this card, …" is a triggered ability that works from the graveyard (triggers.js reads it from the card's own text,
// compiled on its own). Inside a spell's resolving text the line is not part of what the spell does when cast, so it is left out
// there; its own compile still decides whether the card is automatic.
export function stripCycleTriggersB121B(text) {
  const s = String(text);
  if (!/(?:^|\n)\s*When you cycle this card, /i.test(s)) return s;
  // Not read here: a payment ("unless its controller pays", "you may pay {X}") whose payer the cycle event would bind wrongly.
  return s.split('\n').filter(l => !/^\s*When you cycle this card, /i.test(l) || /\bunless\b|\bpay\b/i.test(l)).join('\n');
}

import { parseSetB120B } from './effects-b120B.js';

const cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
// Single-clause readers of batch 11 (agent B). Returns { effects, requirements } or null.
export function compileMoreB121B(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "Return all Zombie creature cards from your graveyard to the battlefield tapped." (Zombie Apocalypse), "Return all Knight creature cards from your
  // graveyard to the battlefield." (Knights' Charge), "Return all nonland permanent cards from your graveyard to the battlefield." (Return to the Light Realms),
  // "Return all legendary creature cards from your graveyard to your hand." (Lychguard): the cards are the ones in YOUR graveyard now, no choice.
  if ((m = t.match(/^return all (.+?) cards from your graveyard to (the battlefield|your hand)( tapped)?$/i))) {
    const desc = m[1].trim(), toBf = /battlefield/i.test(m[2]);
    if (m[3] && !toBf) return null;
    if (/^(?:land|creature|artifact|enchantment|permanent)$/i.test(desc)) return null;   // the older reader has these
    if (/\b(?:with|that|chosen|of the|among|from|put there|this turn|X|mana value|of that)\b/i.test(desc)) return null;
    const set = parseSetB120B(desc);
    if (!set || set.scope !== 'all' || set.other || /~/.test(set.filter)) return null;
    return { effects: [{ kind: 'graveyard-zone-each', scope: 'you', filter: set.filter, to: toBf ? 'battlefield' : 'hand', ...(toBf ? { tapped: !!m[3] } : {}) }], requirements: [] };
  }
  // "Return to their owners' hands all creatures with toughness less than or equal to the number of Islands you control." (Engulf the Shore)
  // "return each creature your opponents control with toughness X or less to its owner's hand, where X is the number of Islands you control" (Scourge of Fleets)
  if ((m = t.match(/^return to their owners' hands all creatures with toughness less than or equal to the number of (Plains|Island|Swamp|Mountain|Forest)s? you control$/i)))
    return { effects: [{ kind: 'b121B-bounce-tough', scope: 'all', land: cap(m[1]) }], requirements: [] };
  if ((m = t.match(/^return each creature your opponents control with toughness X or less to its owner's hand, where X is the number of (Plains|Island|Swamp|Mountain|Forest)s? you control$/i)))
    return { effects: [{ kind: 'b121B-bounce-tough', scope: 'opponents', land: cap(m[1]) }], requirements: [] };
  // "Attach up to one target Equipment you control to that creature." (Kemba, Sokka and Suki), "… to it" (Cloud, Ex-SOLDIER), "… to target attacking
  // creature" (Raubahn), "… to target Rebel you control" (Barret). "it" / "that creature" is the creature the trigger is about (its event card).
  if ((m = t.match(/^attach up to one target equipment( you control)? to (it|that creature|target attacking creature|target ([A-Z][a-z]+) you control)$/i))) {
    const eq = `target${reqCount}`, to = m[2].toLowerCase();
    const reqs = [{ kind: 'target', bind: eq, scope: m[1] ? 'target equipment you control' : 'target equipment', label: m[1] ? 'Equipment you control' : 'Equipment', optional: true }];
    let creatureBind = 'eventCard';
    if (to.startsWith('target')) {
      if (m[3] && !CREATURE_TYPES.includes(cap(m[3]))) return null;
      creatureBind = `target${reqCount + 1}`;
      reqs.push({ kind: 'target', bind: creatureBind, scope: to, label: to.replace(/^target /, ''), optional: true });
    }
    return { effects: [{ kind: 'b121B-attach-up-to', equipmentBind: eq, creatureBind }], requirements: reqs };
  }
  // "Attach this Equipment to target creature an opponent controls." (Bloodthirsty Blade)
  if (/^attach this equipment to target creature an opponent controls$/i.test(t))
    return { effects: [{ kind: 'attach', equipmentBind: 'sourceId', creatureBind: `target${reqCount}` }], requirements: [{ kind: 'target', bind: `target${reqCount}`, scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }] };
  // "Shuffle your graveyard and hand into your library" (Trenzalore Clocktower): the same as "hand and graveyard".
  if (/^shuffle your graveyard and hand into your library$/i.test(t)) { const r = compileEffectText('Shuffle your hand and graveyard into your library.', { sourceName }); return r.supported ? { effects: r.effects, requirements: r.requirements } : null; }
  return null;
}
/** Bounce every creature (of everyone, or only the opponents') whose toughness is at most the number of <Subtype> permanents you control, counted once, now. */
export function applyBounceToughB121B(game, controllerId, effect, notes, emit) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  const limit = (me?.deck?.battlefield || []).filter(c => new RegExp(`\\b${effect.land}\\b`).test(definitionFor(game, c)?.typeLine || '')).length;
  const ids = [];
  for (const p of game.players || []) {
    if (p.eliminated || (effect.scope === 'opponents' && p.playerId === controllerId)) continue;
    for (const c of p.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (/\bCreature\b/.test(d?.typeLine || '') && Number(effectiveToughness(c, d, game)) <= limit) ids.push(c.instanceId);
    }
  }
  for (const id of ids) moveCard(game, id, 'hand', { onEvent: emit });
  notes.push(`${ids.length} creature${ids.length === 1 ? '' : 's'} with toughness ${limit} or less return to their owners' hands.`);
}

/** "Attach up to one target Equipment …": nothing chosen (or a creature that is gone) means nothing happens. */
export function applyAttachUpToB121B(game, controllerId, effect, bindings, notes, applyEffects) {
  const eid = bindings[effect.equipmentBind], cid = bindings[effect.creatureBind];
  const eq = eid ? locateCardInGame(game, eid) : null, cr = cid ? locateCardInGame(game, cid) : null;
  if (!eq || eq.zone !== 'battlefield') { notes.push('No Equipment is attached.'); return; }
  if (!cr || cr.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, cr.card)?.typeLine || '')) { notes.push('There is no creature to attach it to.'); return; }
  notes.push(...applyEffects(game, controllerId, [{ kind: 'attach', equipmentId: eid, creatureId: cid }], bindings));
}
