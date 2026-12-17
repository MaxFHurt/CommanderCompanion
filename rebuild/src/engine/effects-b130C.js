// Phase 14 batch 20 (agent C): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - "Put a number of +1/+1 counters equal to Maester Seymour's power on another target creature you control." (Maester Seymour)
//  - "Create X tokens that are copies of another target creature you control, where X is one plus the number of instant and sorcery
//    spells you've cast this turn." (Rionya, Fire Dancer): the copy, repeated X times (the sentences after it already read).
//  - "Put target creature card from a graveyard onto the battlefield under its owner's control." (Kenrith, the Returned King)
//  - "Wraiths you control have base power and toughness 9/9 until end of turn." (Lord of the Nazgul): a real creature type, base P/T.
//  - "Create half X Food tokens, rounded up." (The Goose Mother): X is the X the permanent was cast with (card.castX, set in ops.js).
//  - "You may put an Angel, Demon, or Dragon creature card from your hand onto the battlefield tapped and attacking that opponent." (Kaalia)
//  - "Create N <tokens>. If <condition>, create M of those tokens instead." (Increasing Devotion): the instead reader with the token written out.
//  - "You may reveal the top card of your library. If you do, counter that spell if it has the same mana value as the revealed card." (Counterbalance)
//  - amounts: "the amount of life you gained this turn", "the mana value of that spell" (amounts-b101.js, small comment lines).
import { locateCardInGame, definitionFor, moveCard, enterAttackingB130C } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { parseAmountB101 } from './amounts-b101.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const plain = (effects, requirements = []) => ({ effects, requirements, unsupported: [] });
const KNOWN = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const mvOf = (game, card) => { const d = definitionFor(game, card); return Number(d?.manaValue ?? d?.cmc ?? 0); };

export const QUICK_B130C = /^(?:put a number of \+1\/\+1 counters equal to |create X tokens that are copies of |put target creature card from a graveyard onto the battlefield under its owner'?s control\.?$|[A-Z][a-z]+s you control have base power and toughness \d+\/\d+ until end of turn\.?$|put an? \+1\/\+1 counter on .+? for each (?:of that spell's colors|color of that spell)\.?$|(?:until end of turn, )?target creature(?: you control)? becomes an? [A-Z][a-z]+ in addition to its other types and gains |create half X [A-Za-z]+ tokens, rounded up\.?$|(?:you may )?put an? .+? card from your hand onto the battlefield tapped and attacking that opponent\.?$)/i;

/** One sentence. */
export function compileB130C(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Maester Seymour: counters equal to this creature's power, on another creature.
  if (!reqCount0 && compileFn && (m = normalizeSelfB113(t).match(/^put a number of \+1\/\+1 counters equal to (?:this creature|this permanent)'?s? power on ((?:another )?target creature you control)$/i) || t.match(/^put a number of \+1\/\+1 counters equal to (.+?)'s power on ((?:another )?target creature you control)$/i))) {
    const target = m[m.length - 1], who = m.length === 3 ? m[1] : null;
    if (who && who !== sourceName && who !== String(sourceName).split(',')[0]) return null;
    const r = compileFn(`Put X +1/+1 counters on ${target}, where X is this creature's power.`, { sourceName });
    return ok(r) && r.effects[0]?.kind === 'set-x' && r.effects[0].amount?.kind === 'source-power' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Ramos: "put a +1/+1 counter on Ramos for each of that spell's colors" (a card's own short name; the generic "for each" rewrite loses it)
  if (!reqCount0 && compileFn && (m = t.match(/^put a \+1\/\+1 counter on (.+?) for each (?:of that spell's colors|color of that spell)$/i)) && (m[1] === sourceName || m[1] === String(sourceName).split(',')[0] ) && !/^this /i.test(m[1])) {
    const r = compileFn("Put a +1/+1 counter on this creature for each color of that spell.", { sourceName });
    return ok(r) && r.effects[0]?.kind === 'set-x' && r.effects[0].amount?.kind === 'b101-event-spell-colors' ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // Enter the Avatar State: "Until end of turn, target creature you control becomes an Avatar in addition to its other types and gains flying, first strike, lifelink, and hexproof."
  if (!reqCount0 && compileFn && (m = t.match(/^(?:until end of turn, )?(target creature(?: you control)?) becomes an? ([A-Z][a-z]+) in addition to its other types and gains ([a-z ,]+?)(?: until end of turn)?$/i)) && KNOWN.has(m[2].toLowerCase())) {
    const a = compileFn(`Until end of turn, ${m[1]} becomes ${/^[AEIOU]/.test(m[2]) ? 'an' : 'a'} ${m[2]} in addition to its other types.`, { sourceName });
    const b = compileFn(`Until end of turn, ${m[1]} gains ${m[3]}.`, { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || a.effects[0].kind !== 'animate' || a.requirements.length !== 1 || b.requirements.length !== 1 || a.requirements[0].bind !== b.requirements[0].bind || a.requirements[0].scope !== b.requirements[0].scope
      || !b.effects.every(e => e.kind === 'grant-keyword' && e.bind === a.requirements[0].bind && e.expires === 'cleanup')) return null;
    return { effects: [...a.effects, ...b.effects], requirements: a.requirements };
  }
  // Rionya: X copies, counted as the ability resolves.
  if (!reqCount0 && compileFn && (m = t.match(/^create X tokens that are copies of ((?:another )?target creature you control), where X is (.+)$/i))) {
    const expr = parseAmountB101(m[2]), r = expr == null ? null : compileFn(`Create a token that's a copy of ${m[1]}.`, { sourceName });
    if (!r || !ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'copy-token' || r.requirements.length !== 1) return null;
    return plain([{ kind: 'set-x', amount: expr }, { kind: 'b130C-copy-x', bind: r.effects[0].bind }], r.requirements);
  }
  // Kenrith: from any graveyard, to the battlefield under its owner's control.
  if (!reqCount0 && /^put target creature card from a graveyard onto the battlefield under its owner'?s control$/i.test(t))
    return plain([{ kind: 'b130C-return-owner', bind: 'grave0' }], [{ kind: 'graveyard-target', bind: 'grave0', scope: 'target creature card', label: 'target creature card in a graveyard' }]);
  // Lord of the Nazgul: "Wraiths you control have base power and toughness 9/9 until end of turn."
  if ((m = t.match(/^([A-Z][a-z]+)s you control have base power and toughness (\d+)\/(\d+) until end of turn$/)) && KNOWN.has(m[1].toLowerCase()))
    return plain([{ kind: 'b130C-base-pt-type', subtype: m[1], power: Number(m[2]), toughness: Number(m[3]) }]);
  // The Goose Mother: half of the X it was cast with.
  if ((m = t.match(/^create half X (Food|Clue|Treasure) tokens, rounded up$/i)) && compileFn) {
    const r = compileFn(`Create a ${m[1]} token.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return plain([{ kind: 'set-x', amount: { kind: 'b130C-cast-x', half: 'up' } }, { ...r.effects[0], amount: 'X' }]);
  }
  // Kaalia of the Vast: a creature card of the listed types, from hand, tapped and attacking.
  if ((m = t.match(/^(?:you may )?put an? ((?:[A-Z][a-z]+(?:, [A-Z][a-z]+)*,? or [A-Z][a-z]+|[A-Z][a-z]+) creature) card from your hand onto the battlefield tapped and attacking that opponent$/))) {
    const types = m[1].replace(/ creature$/, '').split(/,? or |, /).map(x => x.trim()).filter(Boolean);
    if (!types.length || !types.every(x => KNOWN.has(x.toLowerCase()))) return null;
    return plain([{ kind: 'b130C-hand-attack', bind: 'handCard0' }], [{ kind: 'hand-card', bind: 'handCard0', filter: '', fitsWords: `${m[1]}`, label: `${types.join(', ')} creature card to put onto the battlefield tapped and attacking` }]);
  }
  return null;
}

/** Several sentences. */
export function compileSeqB130C(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1]);
  let m, m2;
  // Entrapment Maneuver: "Target player sacrifices an attacking creature of their choice. You create X … tokens, where X is that creature's toughness."
  if (compileFn && !parts.some(p => (p.requirements || []).length) && /^target player sacrifices an? (?:attacking )?creature of their choice$/i.test(a) && (m = b.match(/^(.+?), where X is that creature's (power|toughness|mana value)$/i))) {
    const r = compileFn(`${a}. ${m[1]}, where X is the sacrificed creature's ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects[0]?.kind !== 'b115B-chosen-move' || !r.effects[0].sacrifice || r.effects[1]?.kind !== 'set-x') return null;
    return { part: plain(r.effects, r.requirements), consumed: 2 };
  }
  // Counterbalance
  if (/^you may reveal the top card of your library$/i.test(a) && /^if you do, counter that spell if it has the same mana value as the revealed card$/i.test(b)) {
    const bind = `cbMay${parts.reduce((n, p) => n + (p.requirements || []).length, 0)}`;
    return { part: plain([{ kind: 'b130C-counterbalance', mayBind: bind }], [{ kind: 'yes-no', bind, label: 'Reveal the top card of your library?' }]), consumed: 2 };
  }
  // "Create five 1/1 … tokens. If <cond>, create ten of those tokens instead."
  if (compileFn && (m = a.match(/^create (a|an|one|two|three|four|five|six|seven|eight|nine|ten|\d+) (.+? tokens?)$/i)) && b &&
    ((m2 = b.match(/^if (.+?), create (one|two|three|four|five|six|seven|eight|nine|ten|\d+) of those tokens instead$/i)) || (m2 = b.match(/^create (one|two|three|four|five|six|seven|eight|nine|ten|\d+) of those tokens instead if (.+)$/i)))) {
    const cond = b.match(/^if /i) ? m2[1] : m2[2], n = b.match(/^if /i) ? m2[2] : m2[1];
    if (/\b(?:X|that|its|their|it)\b/.test(cond) && !/\bthis spell\b/i.test(cond)) return null;   // conditions about an event card or a count are not checked here
    const desc = m[2].replace(/ token$/i, ' tokens');
    const r = compileFn(`Create ${m[1]} ${m[2]}. If ${cond}, create ${n} ${desc} instead.`, { sourceName });
    const tokens = (r?.effects || []).filter(e => e.kind === 'create-token');
    if (!ok(r) || tokens.length !== 2 || r.requirements.length || !r.effects.some(e => e.kind === 'condition') || tokens[0].name !== tokens[1].name) return null;
    return { part: plain(r.effects), consumed: 2 };
  }
  return null;
}

/** "N plus the number of …" etc. are read by amounts-b101; the amount kinds of this batch. */
export function amountB130C(game, controllerId, amount, bindings) {
  if (amount.kind === 'b130C-cast-x') {
    const card = locateCardInGame(game, bindings.sourceId)?.card;
    const x = Math.max(0, Number(card?.castX || 0));
    return amount.half === 'up' ? Math.ceil(x / 2) : Math.floor(x / 2);
  }
  return 0;
}

/** Effects. Returns true when handled. */
export function applyB130C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b130C-copy-x': {
      const n = Math.max(0, Number(bindings.X || 0));
      const fx = Array.from({ length: n }, () => ({ kind: 'copy-token', bind: effect.bind }));
      if (fx.length) notes.push(...applyFx(fx));
      return true;
    }
    case 'b130C-return-owner': {
      const id = bindings[effect.bind];
      const hit = id && locateCardInGame(game, id);
      if (!hit || hit.zone !== 'graveyard') throw new Error('The selected graveyard card is no longer legal.');
      const owner = hit.player?.playerId || controllerId;
      const name = definitionFor(game, hit.card)?.name || 'Card';
      moveCard(game, id, 'battlefield', { controllerId: owner, onEvent: emit });
      bindings.lastMoved = [id];
      notes.push(`${name} returns from the graveyard to the battlefield under its owner's control.`);
      return true;
    }
    case 'b130C-base-pt-type': {
      let n = 0;
      const re = new RegExp(`\\b${effect.subtype}\\b`);
      for (const p of game.players || []) {
        if (p.eliminated || p.playerId !== controllerId) continue;
        for (const card of p.deck?.battlefield || []) {
          const d = definitionFor(game, card);
          if (!/\bCreature\b/.test(String(d?.typeLine || '')) || !re.test(String(d?.typeLine || ''))) continue;
          card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'animate', addTypes: [], subtypes: [], keywords: [], colors: null, power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; n++;
        }
      }
      notes.push(`${n} ${effect.subtype}${n === 1 ? '' : 's'} have base power and toughness ${effect.power}/${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b130C-hand-attack': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const id = [].concat(bindings[effect.bind] || [])[0];
      if (!id || !me?.deck?.hand?.some(c => c.instanceId === id)) { notes.push('Nothing was put onto the battlefield.'); bindings.__notDone = true; return true; }
      moveCard(game, id, 'battlefield', { controllerId, tapped: true, onEvent: emit });
      const now = locateCardInGame(game, id);
      if (now?.zone === 'battlefield') enterAttackingB130C(game, controllerId, now.card, bindings);
      bindings.lastMoved = [id]; bindings.__notDone = false;
      notes.push(`${definitionFor(game, now?.card)?.name || 'A creature'} enters the battlefield tapped and attacking.`);
      return true;
    }
    case 'b130C-counterbalance': {
      if (effect.mayBind && !bindings[effect.mayBind]) return true;
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const top = me?.deck?.remainingLibrary?.[0];
      if (!top) { notes.push('The library is empty: nothing to reveal.'); return true; }
      bindings.revealedTop = top.instanceId;
      const mv = mvOf(game, top), spellMv = Number(bindings.eventManaValue || 0);
      notes.push(`${me.displayName} reveals ${definitionFor(game, top)?.name || 'a card'} (mana value ${mv}).`);
      if (mv === spellMv) notes.push(...applyFx([{ kind: 'counter-event-spell' }]));
      return true;
    }
    default: return false;
  }
}

/** "When this enters, … X …" / "When this becomes monstrous, … X …": the X the permanent was cast with (0 if it did not come from a cast) / the monstrosity number.
 *  Sets bindings.X and returns true when the trigger's own text reads X. */
export function entryXB130C(game, trigger, bindings) {
  const ev = trigger.event || {}, text = String(trigger.effectText || trigger.abilityText || '');
  if (!/\bX\b/.test(text) || /\bwhere X is\b|\{X\}|\bX can't\b/i.test(text) || ev.sourceId !== trigger.sourceId) return false;
  if (ev.type === 'enters-battlefield') { bindings.X = Math.max(0, Number(locateCardInGame(game, trigger.sourceId)?.card?.castX || 0)); return true; }
  if (ev.type === 'becomes-monstrous') { bindings.X = Math.max(0, Number(ev.amount || 0)); return true; }
  return false;
}
