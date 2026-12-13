// Phase 14 batch 9 (list B): new wordings. Everything for this batch lives here; effects.js only holds the hook lines.
// - Adamant: "If at least three black mana was spent to cast this spell, …" reads the per-colour amounts the cast recorded
//   (stackObject.colorCounts, copied onto the card as it resolves; see transactions.js / ops.js).
import { numberFromText, locateCardInGame } from './effects.js';

const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const NUMBER_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|\\d+';

/** Condition text -> condition effect, or null. Hooked from effects.js parseCondition. */
export function parseConditionB119B(t) {
  const s = String(t || '').trim().replace(/\.$/, '');
  let m = s.match(new RegExp(`^at least (${NUMBER_WORDS}) (white|blue|black|red|green) mana was spent to cast (?:it|this spell|this creature|this permanent)$`, 'i'));
  if (m) return { test: 'b119B-adamant', color: COLOR_LETTER[m[2].toLowerCase()], min: numberFromText(m[1]) };
  return null;
}

/** Truth of a b119B condition, or undefined when the test is not ours. */
export function conditionHoldsB119B(game, controllerId, effect, bindings) {
  if (effect.test === 'b119B-adamant') {
    const res = game.__resolvingFull, onStack = res && res.card?.instanceId === bindings.sourceId ? res : (game.stack || []).find(x => x.card?.instanceId === bindings.sourceId || x.id === bindings.sourceId);   // the spell as it resolves
    const counts = onStack?.colorCounts || locateCardInGame(game, bindings.sourceId)?.card?.colorCounts || {};
    return Number(counts[effect.color] || 0) >= Number(effect.min || 0);
  }
  if (effect.test === 'b119B-bound') return (effect.binds || []).every(b => !!bindings[b]);   // every named binding was chosen / exists
  return undefined;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Clause readers. Called from effects.js (hook next to compileMoreB114) with one sentence; returns {effects, requirements} or null.
// `reqCount` is how many requirements the ability already has (bind names continue from it).
const COLOR_WORD = '(white|blue|black|red|green)';
export function compileMoreB119B(c, reqCount = 0, sourceName = 'This card', compileEffectText) {
  const t = String(c || '').trim().replace(/\.$/, '');
  let m;
  // "It deals damage equal to the number of charge counters on it to any target." (Shrine of Burning Rage, Heliophial): "it" is the
  // artifact that was just sacrificed to pay for the ability; read like "This artifact deals …" (it uses the counters it last had).
  if (reqCount === 0 && /^it deals damage equal to the number of charge counters on it to any target$/i.test(t) && sourceName) {
    const r = compileEffectText(`${sourceName} deals damage equal to the number of charge counters on it to any target.`, { sourceName });
    return r.supported && !r.unsupported.length ? { effects: r.effects, requirements: r.requirements } : null;
  }
  // "Until end of turn, target creature becomes a blue Serpent with base power and toughness 5/5." (Serpentine Ambush, Startling Development):
  // the same as "becomes a 5/5 blue Serpent creature" until end of turn (it stops being its old colours and creature types).
  if (reqCount === 0 && (m = t.match(new RegExp(`^(?:until end of turn, )?target creature becomes an? ${COLOR_WORD} ([A-Z][a-z]+) with base power and toughness (\\d+)\\/(\\d+)(?: until end of turn)?$`, 'i')))) {
    const r = compileEffectText(`Until end of turn, target creature becomes a ${m[3]}/${m[4]} ${m[1].toLowerCase()} ${m[2]} creature.`, { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length === 1 && r.effects[0].kind === 'animate' ? { effects: [{ ...r.effects[0], replaceSubtypes: true }], requirements: r.requirements } : null;   // it stops being a Bear: the creature types are replaced
  }
  // "Enchanted creature fights up to one target creature an opponent controls." (Pitiless Fists, Meltstrider's Resolve): no target, no fight.
  if ((m = t.match(/^enchanted creature fights up to one target creature an opponent controls$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'condition', test: 'b119B-bound', binds: ['__attached', bind], skip: 1 }, { kind: 'fight', sourceBind: '__attached', targetBind: bind }],
      requirements: [{ kind: 'target', bind, scope: 'target creature an opponent controls', label: 'target creature an opponent controls', optional: true }] };
  }
  // "You may have target creature block it this turn if able." (Giant Ambush Beetle, Grappling Hook): "it" is the creature the trigger is about
  // (the one that entered / the equipped creature that attacked). Choosing no target is the "may".
  if ((m = t.match(/^(?:you may )?have target creature block it this turn if able$/i))) {
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b119B-force-block', blockerBind: bind }], requirements: [{ kind: 'target', bind, scope: 'target creature', label: 'target creature', optional: true }] };
  }
  // "Put a +1/+1 counter on each creature you control and a loyalty counter on each planeswalker you control." (Brokers Ascendancy): two
  // independent "each" instructions joined by "and"; each half must read on its own, with no target or choice.
  if (reqCount === 0 && (m = t.match(/^(put (?:a|an|one|two|three|\d+) [^ ]+ counters? on each [a-z ,'-]+? you control) and ((?:a|an|one|two|three|\d+) [^ ]+ counters? on each [a-z ,'-]+? you control)$/i))) {
    const a = compileEffectText(`${m[1].replace(/^./, ch => ch.toUpperCase())}.`, { sourceName }), b = compileEffectText(`Put ${m[2]}.`, { sourceName });
    if (a.supported && b.supported && !a.requirements.length && !b.requirements.length && a.effects.length === 1 && b.effects.length === 1 && a.effects[0].kind === 'counter-each' && b.effects[0].kind === 'counter-each') return { effects: [...a.effects, ...b.effects], requirements: [] };
  }
  return null;
}

export const QUICK_B119B = /^(?:put (?:a|an|one|two|three|\d+) [^ ]+ counters? on each [a-z ,'-]+? you control and (?:a|an|one|two|three|\d+) [^ ]+ counters? on each [a-z ,'-]+? you control|it deals damage equal to the number of charge counters on it to any target|(?:until end of turn, )?target creature becomes an? \w+ [A-Z]\w+ with base power and toughness \d+\/\d+(?: until end of turn)?|enchanted creature fights up to one target creature an opponent controls|(?:you may )?have target creature block it this turn if able)\.?$/i;

/** Runs the b119B-* effect kinds. */
export function applyB119B(game, controllerId, effect, bindings, notes) {
  if (effect.kind === 'b119B-force-block') {
    const blockerId = bindings[effect.blockerBind];
    if (!blockerId) { notes.push('No creature was chosen to block.'); return; }
    const attackerId = bindings.eventCard || bindings.sourceId;
    const hit = locateCardInGame(game, blockerId);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The chosen creature is no longer on the battlefield.'); return; }
    hit.card.temporaryEffects = hit.card.temporaryEffects || [];
    hit.card.temporaryEffects.push({ kind: 'forced-block', attackerId, expires: 'cleanup' });
    notes.push('That creature must block it this turn if able.');
  }
}
