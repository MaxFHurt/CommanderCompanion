// Phase 14 batch 21 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Each opponent with no cards in hand loses 10 life." (Tinybones, Trinket Thief) and its "if an opponent discarded a card this turn" condition.
//  - "Target opponent loses life equal to the difference between that creature's power and its toughness." (Jaws of Defeat): the creature of the event.
//  - "Destroy all creatures, then create an X/X … token, where X is the number of creatures destroyed this way." (Phyrexian Rebirth): the
//    comma form is read as the two sentences that already compile.
//  - "For each artifact or land card exiled this way, create a 1/1 … token." (Canoptek Scarab Swarm): turned round into "Create … for each … exiled this way".
//  - "Put four +1/+1 counters, a flying counter, … on that creature." (Scavenged Brawler): one counter instruction per kind.
//  - "Roll X six-sided dice. For each odd result, … For each even result, …" (Clown Car): X is the cast X, each die is rolled and counted.
//  - "Until end of turn, SELF becomes a Dragon with base power and toughness 5/5 and gains flying." (Nogi, Draco-Zealot): its creature types are replaced.
//  - "if you control four or more Demons with different names" (Liliana's Contract).
//  - "Metalcraft — If you control three or more artifacts, SELF deals damage to each opponent equal to the number of cards that player has drawn this turn." (Molten Psyche)
import { locateCardInGame, definitionFor } from './effects.js';
import { effectivePower, effectiveToughness } from './combat.js';
import { numberFromText } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';
import { normalizeSelfB113 } from './effects-b113.js';
const TYPES131 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = '(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|\\d+)';
const n1 = w => /^an?$/i.test(w) ? 1 : numberFromText(String(w).toLowerCase());

export const QUICK_B131C = /^(?:each opponent with no cards in hand loses \d+ life|target opponent loses life equal to the difference between that creature'?s power and its toughness|put (?:\w+|\d+) [+\-\d\/a-z]+ counters?, |until end of turn, .+? becomes an? [A-Z][a-z]+ with base power and toughness \d+\/\d+ and gains [a-z ]+\.?$|roll X (?:six|\d+)-sided dice|for each (?:odd|even) result, |metalcraft — if you control three or more artifacts, .+ deals damage to each opponent equal to the number of cards that player has drawn this turn)/i;

/** One sentence. */
export function compileB131C(c, reqCount0 = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  if ((m = t.match(/^each opponent with no cards in hand loses (\d+) life$/i)))
    return { effects: [{ kind: 'b131C-nohand-lose', amount: Number(m[1]) }], requirements: [] };
  if (/^target opponent loses life equal to the difference between that creature'?s power and its toughness$/i.test(t))
    return { effects: [{ kind: 'b131C-power-diff-life', bind: `player${reqCount0}` }], requirements: [{ kind: 'player', bind: `player${reqCount0}`, scope: 'opponent', label: 'Target opponent' }] };
  // Scavenged Brawler: a list of counter kinds on "that creature" (the one chosen in the sentence before).
  if ((m = t.match(new RegExp(`^put (${NUM} [+\\-\\d/a-z]+ counters?(?:, ${NUM} [+\\-\\d/a-z]+ counters?)*,? and ${NUM} [+\\-\\d/a-z]+ counters?) on that creature$`, 'i')))) {
    const items = m[1].split(/,? and |, /i).map(x => x.trim()).filter(Boolean), effects = [];
    for (const it of items) {
      const k = it.match(new RegExp(`^(${NUM}) ([+\\-\\d/a-z]+) counters?$`, 'i'));
      if (!k || n1(k[1]) == null) return null;
      effects.push({ kind: 'counter', bind: 'thatCard', counter: k[2].toLowerCase(), amount: n1(k[1]) });
    }
    return effects.length >= 2 ? { effects, requirements: [] } : null;
  }
  // Nogi: "Until end of turn, SELF becomes a Dragon with base power and toughness 5/5 and gains flying."
  if ((m = normalizeSelfB113(t).match(/^until end of turn, (?:this (?:creature|permanent)) becomes an? ([A-Z][a-z]+) with base power and toughness (\d+)\/(\d+) and gains (flying|first strike|double strike|haste|trample|vigilance|lifelink|deathtouch|menace|reach|indestructible)$/i)) && TYPES131.has(m[1].toLowerCase()))
    return { effects: [{ kind: 'animate', bind: 'sourceId', power: m[2], toughness: m[3], addTypes: [], subtypes: [m[1]], replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }, { kind: 'grant-keyword', bind: 'sourceId', keyword: m[4].toLowerCase(), enabled: true, expires: 'cleanup' }], requirements: [] };
  // Clown Car: roll X dice, then one instruction per odd / even result.
  if ((m = t.match(/^roll X (six|\d+)-sided dice$/i))) {
    const sides = /^six$/i.test(m[1]) ? 6 : Number(m[1]);
    return { effects: [{ kind: 'b131C-roll-x', sides }], requirements: [{ kind: 'number', bind: 'X', label: 'Choose X', min: 0, max: 99 }] };
  }
  if (compileFn && (m = t.match(/^for each (odd|even) result, (.+)$/i))) {
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || !/^(?:create-token|counter)$/.test(r.effects[0].kind) || (r.effects[0].kind === 'create-token' && r.effects[0].amount !== 1)) return null;
    if (r.effects[0].kind === 'counter' && !['sourceId'].includes(r.effects[0].bind)) return null;
    return { effects: [{ kind: 'b131C-per-die', parity: m[1].toLowerCase(), fx: r.effects }], requirements: [] };
  }
  // Molten Psyche: the metalcraft check is read by the existing condition reader; the damage is each opponent's own draw count.
  if (compileFn && (m = t.match(/^(metalcraft — if you control three or more artifacts), (.+) deals damage to each opponent equal to the number of cards that player has drawn this turn$/i)) && (m[2] === 'SELF' || m[2].toLowerCase() === String(sourceName).toLowerCase() || /^this /i.test(m[2]))) {
    const r = compileFn(`${m[1].replace(/^metalcraft — /i, '')}, draw a card.`, { sourceName });
    if (ok(r) && r.effects.length === 2 && r.effects[0].kind === 'condition' && r.effects[1].kind === 'draw') return { effects: [r.effects[0], { kind: 'b131C-damage-drawn', sourceName }], requirements: [] };
    return null;
  }
  return null;
}

/** Conditions. */
export function parseConditionB131C(t) {
  const s = clean(t);
  if (/^an opponent discarded a card this turn$/i.test(s)) return { test: 'b114-tally', key: 'discards', who: 'opp', n: 1, iv: true };
  // Liliana's Contract: "you control four or more Demons with different names"
  { const m = s.match(/^you control (\w+) or more ([A-Z][a-z]+?)s? with different names$/); const n = m && numberFromText(m[1].toLowerCase()); if (m && n && TYPES131.has(m[2].toLowerCase())) return { test: 'b131C-diff-names', n, subtype: m[2], iv: true }; }
  return undefined;
}

/** Condition check for the tests above. */
export function conditionHoldsB131C(game, controllerId, effect) {
  if (effect.test !== 'b131C-diff-names') return undefined;
  const p = (game.players || []).find(x => x.playerId === controllerId), re = new RegExp(`\\b${effect.subtype}\\b`);
  const names = new Set((p?.deck?.battlefield || []).filter(c => (c.controllerId || controllerId) === controllerId).map(c => definitionFor(game, c)).filter(d => d && /\bCreature\b/.test(d.typeLine || '') && re.test(String(d.typeLine).split('—')[1] || '')).map(d => String(d.name)));
  return names.size >= effect.n;
}

const alive = game => (game.players || []).filter(p => !p.eliminated);

/** Apply. Returns true when it handled the effect. applyFx(effects) runs ordinary effects with the same bindings. */
export function applyB131C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b131C-nohand-lose': {
      const who = alive(game).filter(p => p.playerId !== controllerId && !(p.deck?.hand || []).length);
      for (const p of who) { bindings.__b131Cp = p.playerId; notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: effect.amount, deltaSign: -1, bind: '__b131Cp' }])); }
      if (!who.length) notes.push('No opponent has an empty hand.');
      return true;
    }
    case 'b131C-power-diff-life': {
      const hit = locateCardInGame(game, bindings.thatCard || bindings.eventCard);
      let diff = 0;
      if (hit && hit.zone === 'battlefield') { const d = definitionFor(game, hit.card); diff = Math.abs(Number(effectivePower(hit.card, d, game) || 0) - Number(effectiveToughness(hit.card, d, game) || 0)); }
      if (diff > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: diff, deltaSign: -1, bind: effect.bind }]));
      else notes.push('The difference is 0: no life is lost.');
      return true;
    }
    case 'b131C-roll-x': {
      const x = Math.max(0, Number(bindings.X || 0)), dice = [];
      for (let i = 0; i < x; i++) {
        const r = 1 + Math.floor(Math.random() * effect.sides); dice.push(r);
        emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: effect.sides });
      }
      bindings.__dice = dice;
      notes.push(`Rolled ${dice.length} dice: ${dice.join(', ') || 'none'}.`);
      return true;
    }
    case 'b131C-per-die': {
      const n = (bindings.__dice || []).filter(r => (r % 2 === 1) === (effect.parity === 'odd')).length;
      for (let i = 0; i < n; i++) notes.push(...applyFx(effect.fx));
      return true;
    }
    case 'b131C-damage-drawn': {
      for (const p of alive(game).filter(q => q.playerId !== controllerId)) {
        const n = Math.max(0, Number(p.counters?.cardsDrawnThisTurn || 0));
        if (n > 0) { bindings.__b131Cp = p.playerId; notes.push(...applyFx([{ kind: 'damage', amount: n, bind: '__b131Cp', sourceName: effect.sourceName }])); }
      }
      return true;
    }
    default: return false;
  }
}

/** Text-level rewrites (effects.js compileEffectText): two instructions written as one sentence. */
export function rewriteB131C(raw) {
  return String(raw)
    // Phyrexian Rebirth
    .replace(/\b(Destroy all [a-z ]+?), then (create an X\/X [^,.]+? tokens?, where X is the number of [a-z ]+? destroyed this way\.)/g, (_, a, b) => `${a}. ${b[0].toUpperCase()}${b.slice(1)}`);
}

/** Whole text: "Exile target player's graveyard. For each artifact or land card exiled this way, create a 1/1 … token." (Canoptek Scarab Swarm).
 *  The graveyard is the chosen PLAYER's (the older reading of "target player's graveyard" is a permanent target); what was exiled is counted from the log. */
export function wholeB131C(text, compileFn) {
  const m = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').match(/^[Ee]xile target player'?s graveyard\. For each ((?:[a-z]+ )+?cards?) exiled this way, (create an? [^.]+?)\.$/);
  if (!m || /\bfor each\b/i.test(m[2])) return null;
  const r = compileFn(`Create ${m[2].slice(7)} for each ${m[1]} exiled this way.`, {});
  if (!r.supported || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || !r.effects[0].amount || typeof r.effects[0].amount !== 'object' || r.requirements.length) return null;
  const count = JSON.stringify(r.effects[0].amount);
  if (!count.includes('"verb":"exiled"')) return null;
  return { effects: [{ kind: 'b101-exile-graveyard', bind: 'player0', whole: true }, r.effects[0]], requirements: [{ kind: 'player', bind: 'player0', scope: 'player', label: 'target player' }], unsupported: [], supported: true };
}
