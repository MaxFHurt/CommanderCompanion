// Phase 14 batch 25 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "... create an X/X ... token, where X is the greatest mana value among instant and sorcery spells you've cast this turn." (Rootha)
//  - "... deals X plus 2 damage to each creature that didn't enter this turn." (Let the Galaxy Burn)
//  - "If it's an enchanted creature or enchantment creature, it also gains hexproof and indestructible ..." (Karametra's Blessing)
//  - "Return it to the battlefield tapped under its owner's control at the beginning of their next upkeep." (Phytotitan)
//  - "If it had a +1/+1 counter on it, put a +1/+1 counter on each creature you control that has a +1/+1 counter on it." (Slurrk)
//  - "You get {E} for each creature you control." (Aetherwind Basker): the same as "an amount of {E} equal to the number of ... you control".
//  - "This creature deals 1 damage to itself." / "Have SELF deal 1 damage to itself." (Vrondiss)
//  - "Prevent all combat damage that other creatures would deal this turn." (Haze Frog)
//  - "Put a +1/+1 counter on SELF and a +1/+1 counter on each Golem you control." (Ich-Tekik)
//  - "Enchanted creature fights up to one target creature you don't control." (Warbriar Blessing, Cartouche of Strength): the creature this Aura/Equipment is attached to.
//  - "Target creature you control can't be blocked by creatures with power 2 or less this turn." (Ghirapur Guide); "... target creature. That creature can't be blocked by creatures with power 2 or less this turn." (Bright-Palm)
//  - "Gain control of target creature an opponent controls for as long as you control this Vehicle. That creature can't attack or block for as long as you control this Vehicle." (Possession Engine)
//  - "Each other Hero you control gets +X/+X until end of turn, where X is Captain America's toughness." (Captain America, Wings of Freedom)
//  - "Target creature deals 6 damage to itself." (Asmoranomardicadaistinaculdacar); "Target creature deals damage equal to its power to itself. If that creature is attacking, SELF deals 2 damage to that creature's controller." (Wisecrack)
//  - "Have this creature's base power (and toughness) become equal to that creature's power (and toughness) until end of turn." (Belligerent Yearling, Eldrazi Mimic)
//  - "Target creature gets +2/+2 until end of turn. If it's a Human, instead it gets +3/+3 and gains indestructible until end of turn." (Flare of Faith)
//  - "Flip a coin for each opponent you have. For each flip you win, draw a card. For each flip you lose, SELF deals 3 damage to that player." (Mutalith Vortex Beast)
//  - "If SELF has counters on it, put the same number of each kind of counter on that creature." (Denry Klin)
import { locateCardInGame, definitionFor } from './effects.js';
import { effectiveToughness, effectivePower } from './combat.js';
import { withOverlay } from './overlay.js';
import { parseDescB113, fitsTypeLineB113 } from './effects-b113.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
const TYPES135 = new Set([...(CREATURE_TYPES || []).map(x => String(x).toLowerCase()), 'hero']);   // Hero (Marvel) is a real subtype the data file lacks

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const cap = s => s[0].toUpperCase() + s.slice(1);
const KW = new Set(['double strike', 'first strike', 'deathtouch', 'lifelink', 'trample', 'vigilance', 'haste', 'flying', 'menace', 'reach', 'indestructible', 'hexproof']);

export const QUICK_B135A = /, where X is the greatest mana value among [a-z ,]+ spells you've cast this turn$|^(?:(?:this spell|this card|SELFNAME|[A-Z][^.]*?) )?deals X plus (?:\d+|one|two|three) damage to each creature that didn'?t enter this turn$|^return it to the battlefield tapped under its owner's control at the beginning of their next upkeep$|^if it had an? [+\-\d\/]+ counter on it, put an? [+\-\d\/]+ counter on each creature you control that has an? [+\-\d\/]+ counter on it$|^(?:have )?(?:enchanted|equipped) creature fights? (?:up to one )?target creature (?:you don'?t control|an opponent controls)$|^target creature(?: you control)? can'?t be blocked by creatures with power \d+ or less this turn$|^each other [A-Za-z]+ you control gets \+X\/\+X until end of turn, where X is (?:this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*)'s (?:power|toughness)$|^target creature deals \d+ damage to itself$|^(?:have )?this creature'?s base power(?: and toughness)? become(?:s)? equal to that creature'?s power(?: and toughness)? until end of turn$|^you get \{E\} for each [a-z ]+ you control$|^(?:have )?(?:this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) deals? \d+ damage to itself$|^prevent all combat damage that other creatures would deal this turn$|^put an? [+\-\d\/]+ counter on (?:this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) and an? [+\-\d\/]+ counter on each [A-Za-z]+ you control$|^if [A-Z][\w'’,-]*(?: [A-Za-z'’-]+)* has counters on it, put the same number of each kind of counter on that creature$/i;

/** One sentence. */
export function compileB135A(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  // Rootha: the biggest mana value among the matching spells this player cast this turn (a fixed amount, read when the token is made).
  if (compileFn && (m = t.match(/^(.*?)(create an X\/X [^,]*?tokens?[^,]*?), where X is the greatest mana value among ([a-z ,]+?) spells you've cast this turn$/i))) {
    const alts = parseDescB113(m[3].replace(/, and /g, ' or ').replace(/ and /g, ' or ').replace(/, /g, ' or '));
    if (!alts || !alts.length) return null;
    const pre = m[1] ? compileFn(`${cap(m[1].replace(/,\s*$/, ''))}, draw a card.`, { sourceName }) : null;
    const tok = compileFn(`${cap(m[2])}, where X is the number of cards in your hand.`, { sourceName });
    if (!ok(tok) || tok.requirements.length || tok.effects.length !== 2 || tok.effects[0].kind !== 'set-x' || tok.effects[1].kind !== 'b122B-token') return null;
    const amount = { kind: 'b135A-cast-greatest', alts };
    if (!m[1]) return { effects: [{ ...tok.effects[0], amount }, tok.effects[1]], requirements: [] };
    if (!ok(pre) || pre.requirements.length || pre.effects.length !== 2 || pre.effects[0].kind !== 'condition' || pre.effects[0].skip !== 1) return null;
    return { effects: [{ ...pre.effects[0], skip: 2 }, { ...tok.effects[0], amount }, tok.effects[1]], requirements: [] };
  }
  // Let the Galaxy Burn: X (chosen as the spell is cast) plus a fixed number, to every creature that came in before this turn.
  if ((m = t.match(/^(?:this spell|this card|SELFNAME|[A-Z][^.]*?) deals X plus (\d+|one|two|three) damage to each creature that didn'?t enter this turn$/i))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : { one: 1, two: 2, three: 3 }[m[1].toLowerCase()];
    return { effects: [{ kind: 'set-x', amount: { kind: 'b135A-x-plus', n } }, { kind: 'damage-each', amount: 'X', filter: 'creature|notentered', creatures: 'all', players: null, sourceName }], requirements: [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }] };
  }
  // Phytotitan: back from the graveyard, tapped, for its owner at that player's next upkeep (even if someone else controlled it).
  if (/^return it to the battlefield tapped under its owner's control at the beginning of their next upkeep$/i.test(t))
    return { effects: [{ kind: 'b135A-return-upkeep', tapped: true }], requirements: [] };
  // Warbriar Blessing / Cartouche of Strength: the creature this Aura is attached to fights a target (no target chosen: no fight).
  if (compileFn && (m = t.match(/^(?:have )?(enchanted|equipped) creature fights? (up to one )?(target creature (?:you don'?t control|an opponent controls))$/i))) {
    const r = compileFn(`Destroy ${m[2] || ''}${m[3]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !!r.requirements[0].optional !== !!m[2]) return null;
    return { effects: [{ kind: 'b135A-fight-attached', bind: r.requirements[0].bind }], requirements: r.requirements };
  }
  // Ghirapur Guide: the restriction the engine already has for Cavern Stomper (b116A-power-le), on a chosen creature.
  if (compileFn && (m = t.match(/^(target creature(?: you control)?) can'?t be blocked by creatures with power (\d+) or less this turn$/i))) {
    const r = compileFn(`${cap(m[1])} can't be blocked this turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'combat-restriction' || r.effects[0].restriction !== 'cant-be-blocked' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ ...r.effects[0], restriction: `b116A-power-le:${m[2]}` }], requirements: r.requirements };
  }
  // Captain America: the other creatures of one type get as much as this creature's own toughness (read as the pump resolves).
  if (compileFn && (m = t.match(/^each other ([A-Za-z]+) you control gets \+X\/\+X until end of turn, where X is (this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*)'s (power|toughness)$/i)) && TYPES135.has(m[1].toLowerCase())) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[2]) && m[2] !== short && m[2] !== full) return null;
    const r = compileFn(`Each other ${m[1]} you control gets +1/+1 until end of turn.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'pump-each' || !r.effects[0].exceptSource) return null;
    return { effects: [{ kind: 'set-x', amount: { kind: m[3].toLowerCase() === 'power' ? 'source-power' : 'b135A-src-toughness' } }, { ...r.effects[0], power: 'X', toughness: 'X' }], requirements: [] };
  }
  // Asmoranomardicadaistinaculdacar: the chosen creature is the source AND the target (the Justice Strike reading with a fixed amount).
  if (compileFn && (m = t.match(/^target creature deals (\d+) damage to itself$/i))) {
    const r = compileFn('Target creature deals damage to itself equal to its power.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || !r.effects[0].fromTarget || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], amount: Number(m[1]) }], requirements: r.requirements };
  }
  // Belligerent Yearling / Eldrazi Mimic: this creature's base stats copy the creature that entered (as it is now), until end of turn.
  if ((m = t.match(/^(?:have )?this creature'?s base power( and toughness)? become(?:s)? equal to that creature'?s power( and toughness)? until end of turn$/i)) && !!m[1] === !!m[2])
    return { effects: [{ kind: 'b135A-base-equal', both: !!m[1] }], requirements: [] };
  // Aetherwind Basker: "{E} for each X you control" is the older "an amount of {E} equal to the number of Xs you control".
  if (compileFn && (m = t.match(/^you get \{E\} for each ([a-z ]+?) you control$/i))) {
    const words = m[1].toLowerCase().split(' '), last = words.pop();
    if (/s$/.test(last) || !/^[a-z]+$/.test(last)) return null;
    const plural = [...words, last.endsWith('y') ? `${last.slice(0, -1)}ies` : `${last}s`].join(' ');
    const r = compileFn(`You get an amount of {E} equal to the number of ${plural} you control.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'player-counter' || r.effects[0].counter !== 'energy') return null;
    return { effects: r.effects, requirements: [] };
  }
  // Vrondiss: this permanent damages itself (the source), a fixed amount.
  if ((m = t.match(/^(?:have )?(this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) deals? (\d+) damage to itself$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[1]) && m[1] !== short && m[1] !== full) return null;
    return { effects: [{ kind: 'damage', amount: Number(m[2]), bind: 'sourceId', sourceName: short || full }], requirements: [] };
  }
  // Haze Frog: every creature but the source stops dealing combat damage.
  if (/^prevent all combat damage that other creatures would deal this turn$/i.test(t)) return { effects: [{ kind: 'b135A-prevent-others' }], requirements: [] };
  // Ich-Tekik: one counter on this creature, and one on each creature of a type.
  if (compileFn && (m = t.match(/^put (an? [+\-\d\/]+ counter) on (this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) and (an? [+\-\d\/]+ counter) on each ([A-Za-z]+) you control$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[2]) && m[2] !== short && m[2] !== full) return null;
    if (m[1].toLowerCase() !== m[3].toLowerCase() || !TYPES135.has(m[4].toLowerCase())) return null;
    const one = compileFn(`Put ${m[1]} on this creature.`, { sourceName }), all = compileFn(`Put ${m[3]} on each ${m[4]} you control.`, { sourceName });
    if (!ok(one) || !ok(all) || one.requirements.length || all.requirements.length || one.effects.length !== 1 || all.effects.length !== 1 || one.effects[0].kind !== 'counter' || all.effects[0].kind !== 'counter-each') return null;
    return { effects: [one.effects[0], all.effects[0]], requirements: [] };
  }
  // Slurrk: "that has" is the same as "with"; the dead creature's counters are the ones it died with.
  if (compileFn && (m = t.match(/^(if it had an? ([+\-\d\/]+) counter on it), (put an? \2 counter on each creature you control) that has an? \2 counter on it$/i))) {
    const r = compileFn(`${cap(m[1])}, ${m[3]} with a ${m[2]} counter on it.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'counter-each') return null;
    return { effects: [{ ...r.effects[0], bind: 'eventCard', test: 'b135A-event-had', counter: m[2], iv: true }, r.effects[1]], requirements: [] };
  }
  // Denry Klin: every counter on this creature, in the same numbers, goes onto the creature that came in.
  if ((m = t.match(/^if ([A-Z][\w'’,-]*(?: [A-Za-z'’-]+)*) has counters on it, put the same number of each kind of counter on that creature$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (m[1] !== short && m[1] !== full) return null;
    return { effects: [{ kind: 'condition', test: 'b135A-src-counters', iv: true, skip: 1 }, { kind: 'b135A-copy-counters' }], requirements: [] };
  }
  return null;
}

/** Whole text. */
export function wholeB135A(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Karametra's Blessing: the extra only if the creature is enchanted by an Aura or is itself an enchantment.
  if (compileFn && (m = s.match(/^target creature gets ([+\-]\d+\/[+\-]\d+) until end of turn\. if it'?s an enchanted creature or enchantment creature, it also gains? ([a-z ]+?) and ([a-z ]+?) until end of turn\.?$/i)) && KW.has(m[2].toLowerCase()) && KW.has(m[3].toLowerCase())) {
    const r = compileFn(`Target creature gets ${m[1]} until end of turn. It also gains ${m[2]} and ${m[3]} until end of turn.`, {});
    if (!ok(r) || r.effects.length !== 3 || r.effects[0].kind !== 'pump' || r.effects[1].kind !== 'grant-keyword' || r.effects[2].kind !== 'grant-keyword' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [r.effects[0], { kind: 'condition', test: 'b135A-enchanted', bind: r.requirements[0].bind, skip: 2 }, r.effects[1], r.effects[2]], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Bright-Palm: "That creature" is the one target of the sentence before.
  if (compileFn && (m = s.match(/^(.+?\.) that creature can'?t be blocked by creatures with power (\d+) or less this turn\.?$/i))) {
    const r = compileFn(m[1], {});
    const tg = (r.requirements || []).filter(q => q.kind === 'target');
    if (!ok(r) || tg.length !== 1 || r.requirements.length !== 1 || r.effects.length !== 1 || r.effects[0].bind !== tg[0].bind) return null;
    return { effects: [...r.effects, { kind: 'combat-restriction', bind: tg[0].bind, restriction: `b116A-power-le:${m[2]}`, expires: 'cleanup' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Flare of Faith: a Human gets the bigger bonus INSTEAD of the smaller one (never both).
  if (compileFn && (m = s.match(/^target creature gets ([+\-]\d+\/[+\-]\d+) until end of turn\. if it'?s an? ([A-Za-z]+), instead it gets ([+\-]\d+\/[+\-]\d+) and gains ([a-z ]+) until end of turn\.?$/i)) && TYPES135.has(m[2].toLowerCase()) && KW.has(m[4].toLowerCase())) {
    const base = compileFn(`Target creature gets ${m[1]} until end of turn.`, {}), big = compileFn(`Target creature gets ${m[3]} and gains ${m[4]} until end of turn.`, {});
    const no = compileFn(`If it's not a ${cap(m[2])}, draw a card.`, {});
    if (!ok(base) || base.effects.length !== 1 || base.effects[0].kind !== 'pump' || base.requirements.length !== 1 || base.requirements[0].kind !== 'target') return null;
    if (!ok(big) || big.effects.length !== 2 || big.effects[0].kind !== 'pump' || big.effects[1].kind !== 'grant-keyword' || big.requirements.length !== 1) return null;
    if (!ok(no) || no.effects[0].kind !== 'condition' || no.effects[0].test !== 'b113-ref-is' || !no.effects[0].not) return null;
    const bind = base.requirements[0].bind;
    return { effects: [{ ...no.effects[0], bind, skip: 1 }, base.effects[0], { ...no.effects[0], bind, not: false, skip: 2 }, { ...big.effects[0], bind }, { ...big.effects[1], bind }], requirements: base.requirements, unsupported: [], supported: true };
  }
  // Extraction Specialist: the creature brought back can't attack or block while this creature is controlled.
  if (compileFn && (m = s.match(/^(return target creature card with mana value \d+ or less from your graveyard to the battlefield)\. that creature can'?t attack or block for as long as you control (this creature|[A-Z][^.]*?)\.?$/i))) {
    const r = compileFn(`${cap(m[1])}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.effects[0].tapped || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b135A-restrict-while', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Possession Engine: the creature taken can't attack or block while the control lasts (the same condition as the control).
  if (compileFn && (m = s.match(/^(gain control of target creature an opponent controls for as long as you control (this (?:Vehicle|artifact|creature|permanent)|[A-Z][^.]*?))\. that creature can'?t attack or block for as long as you control \2\.?$/i))) {
    const r = compileFn(`${m[1]}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b110-gain-control-while' || r.effects[0].mode !== 'control' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'b135A-restrict-while', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Wisecrack: itself for its power; if it was attacking (as it stood before the damage), 2 to its controller.
  if (compileFn && (m = s.match(/^target creature deals damage equal to its power to itself\. if that creature is attacking, (?:this spell|[A-Z][^.]*?) deals (\d+) damage to that creature'?s controller\.?$/i))) {
    const r = compileFn('Target creature deals damage to itself equal to its power.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || !r.effects[0].fromTarget || r.requirements.length !== 1) return null;
    const bind = r.requirements[0].bind;
    return { effects: [{ kind: 'b135A-note-attacker', bind }, r.effects[0], { kind: 'b135A-controller-damage', amount: Number(m[1]) }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Mutalith Vortex Beast: one flip for each opponent; a won flip draws a card, a lost flip is 3 damage to THAT opponent.
  if (/^flip a coin for each opponent you have\. for each flip you win, draw a card\. for each flip you lose, (?:this creature|[A-Z][^.]*?) deals 3 damage to that player\.?$/i.test(s))
    return { effects: [{ kind: 'b135A-flip-opponents', win: 1, damage: 3 }], requirements: [], unsupported: [], supported: true };
  return null;
}

/** Apply. Returns true when it handled the effect. */
export function applyB135A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b135A-return-upkeep': {
      const id = bindings.eventCard || [].concat(bindings.lastMoved || [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || !['graveyard', 'exile'].includes(hit.zone)) { notes.push('The card is no longer there, so it does not come back.'); return true; }
      const owner = hit.card.ownerId || controllerId;
      game.delayedTriggers = [...(game.delayedTriggers || []), {
        id: `delayed:${Date.now()}:${Math.random()}`, controllerId: owner, ownerId: owner,
        when: { event: 'upkeep', whose: 'owner', afterTurn: Number(game.turnNumber || 0) },
        effects: [{ kind: 'return-ids', ids: [id], yours: false, tapped: !!effect.tapped }],
        requirements: [], sourceId: bindings.sourceId || null, sourceDefinitionId: hit.card.definitionId || null,
        sourceName: definitionFor(game, hit.card)?.name || 'Delayed effect',
      }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} will return tapped at the beginning of its owner's next upkeep.`);
      return true;
    }
    case 'b135A-copy-counters': {
      const target = bindings.eventCard || bindings.thatCard, hit = target ? locateCardInGame(game, target) : null;
      const src = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield' || !src || src.zone !== 'battlefield') { notes.push('There is nothing to copy the counters to.'); return true; }
      const have = Object.entries(src.card.counters || {}).filter(([, n]) => Number(n) > 0);
      bindings.__b135At = target;
      for (const [k, n] of have) notes.push(...applyFx([{ kind: 'counter', bind: '__b135At', counter: k, amount: Number(n) }]));
      return true;
    }
    case 'b135A-fight-attached': {
      const a = locateCardInGame(game, bindings.sourceId)?.card?.attachedTo || bindings.__attached, b = bindings[effect.bind];
      const ha = a ? locateCardInGame(game, a) : null, hb = b ? locateCardInGame(game, b) : null;
      if (!ha || ha.zone !== 'battlefield') { notes.push('Nothing is attached to a creature, so nothing fights.'); return true; }
      if (!hb || hb.zone !== 'battlefield') { notes.push('There is no creature to fight.'); return true; }
      notes.push(...applyFx([{ kind: 'fight', sourceId: a, targetId: b }]));
      return true;
    }
    case 'b135A-restrict-while': {
      const tgt = locateCardInGame(game, bindings[effect.bind]), src = locateCardInGame(game, bindings.sourceId);
      if (!tgt || tgt.zone !== 'battlefield' || !src || src.zone !== 'battlefield') { notes.push('The creature is not restricted.'); return true; }
      tgt.card.temporaryEffects = [...(tgt.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires: 'while-source', whileSource: src.card.instanceId, whileController: controllerId }];
      notes.push(`${definitionFor(game, tgt.card)?.name || 'The creature'} can't attack or block for as long as you control ${definitionFor(game, src.card)?.name || 'the source'}.`);
      return true;
    }
    case 'b135A-base-equal': {
      const me = locateCardInGame(game, bindings.sourceId), it = locateCardInGame(game, bindings.eventCard);
      if (!me || me.zone !== 'battlefield' || !it || it.zone !== 'battlefield') { notes.push('One of the creatures is gone, so nothing changes.'); return true; }
      const d = withOverlay(it.card, definitionFor(game, it.card)), p = effectivePower(it.card, d, game), tt = effectiveToughness(it.card, d, game);
      notes.push(...applyFx([{ kind: 'animate', bind: 'sourceId', power: String(p), toughness: effect.both ? String(tt) : null, addTypes: [], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]));
      return true;
    }
    case 'b135A-note-attacker': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      bindings.__b135ctl = hit && hit.zone === 'battlefield' && (hit.card.attacking || (game.combatState?.attackers || []).some(x => x.instanceId === hit.card.instanceId)) ? (hit.card.controllerId || hit.player?.playerId || null) : null;
      return true;
    }
    case 'b135A-controller-damage': {
      if (!bindings.__b135ctl) { notes.push('That creature was not attacking, so no damage is dealt to its controller.'); return true; }
      notes.push(...applyFx([{ kind: 'damage', amount: effect.amount, bind: '__b135ctl', sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name || 'This spell' }]));
      return true;
    }
    case 'b135A-prevent-others': {
      game.combatPrevention = (game.combatPrevention || []).filter(x => x.turn === game.turnNumber);
      game.combatPrevention.push({ turn: game.turnNumber, scope: 'not-card', cardId: bindings.sourceId || null });
      notes.push('Combat damage that other creatures would deal is prevented this turn.');
      return true;
    }
    case 'b135A-flip-opponents': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      for (const p of (game.players || []).filter(q => q.playerId !== controllerId && !q.eliminated)) {
        const won = Math.random() < 0.5;
        notes.push(`${me?.displayName || 'You'} flip a coin for ${p.displayName} and ${won ? 'win' : 'lose'} the flip.`);
        emit({ type: 'coin-flipped', playerId: controllerId, controllerId, won });
        if (won) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: effect.win }]));
        else { bindings.__b135Ap = p.playerId; notes.push(...applyFx([{ kind: 'damage', amount: effect.damage, bind: '__b135Ap', sourceName: definitionFor(game, locateCardInGame(game, bindings.sourceId)?.card)?.name }])); }
      }
      return true;
    }
    default: return false;
  }
}

/** Amounts. */
export function amountB135A(game, controllerId, amount, bindings) {
  if (amount.kind === 'b135A-x-plus') return Math.max(0, Number(bindings.X ?? bindings.x ?? 0)) + Number(amount.n || 0);
  if (amount.kind === 'b135A-src-toughness') {
    const hit = locateCardInGame(game, bindings.sourceId);
    return hit && hit.zone === 'battlefield' ? Math.max(0, effectiveToughness(hit.card, withOverlay(hit.card, definitionFor(game, hit.card)), game)) : 0;
  }
  if (amount.kind === 'b135A-cast-greatest') {
    const me = (game.players || []).find(p => p.playerId === controllerId);
    return (me?.counters?.castThisTurn || []).filter(s => fitsTypeLineB113(s.typeLine, false, amount.alts, s.colors || [])).reduce((a, s) => Math.max(a, Number(s.manaValue || 0)), 0);
  }
  return 0;
}

const hasAura = (game, card) => (game.players || []).some(q => (q.deck?.battlefield || []).some(e => e.attachedTo === card.instanceId && /\bAura\b/.test(String(definitionFor(game, e)?.typeLine || ''))));

/** Truth of a b135A condition, or undefined when the test is not ours. */
export function conditionHoldsB135A(game, controllerId, effect, bindings) {
  if (effect.test === 'b135A-enchanted') {
    const hit = locateCardInGame(game, [].concat(bindings[effect.bind] || [])[0]);
    if (!hit || hit.zone !== 'battlefield') return false;
    return /\bEnchantment\b/.test(String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0]) || hasAura(game, hit.card);
  }
  if (effect.test === 'b135A-event-had') return Number((bindings.eventCounters || locateCardInGame(game, bindings.eventCard)?.card?.counters || {})[effect.counter] || 0) > 0;
  if (effect.test === 'b135A-src-counters') { const c = locateCardInGame(game, bindings.sourceId); return !!c && c.zone === 'battlefield' && Object.values(c.card.counters || {}).some(n => Number(n) > 0); }
  return undefined;
}
