// Phase 14 batch 13 (C): keyword mechanics the engine left by hand and triggers it never fired.
//   - "Raid — This spell costs {1} less to cast if you attacked this turn." (Siren Reaver), "Morbid — This spell costs {3} less to cast if a creature
//     died this turn." (Grim Reaper's Sprint): casting.js costChanges calls costLessB123C. "Undergrowth — … for each creature card in your graveyard"
//     (Molderhulk) was already read by casting.js; staticAutoB123C tells the rules audit these lines are applied.
import { parseConditionB113, conditionHoldsB113 } from './effects-b113.js';

const PREFIX = '(?:(?:Raid|Morbid|Undergrowth|Void) — )?';
const reCostLess = new RegExp(`^${PREFIX}This spell costs \\{(\\d+)\\} less to cast if (you attacked this turn|a creature died this turn|a nonland permanent left the battlefield this turn or a spell was warped this turn)\\.?$`, 'i');   // batch 25 review: Void (Temporal Intervention; warp is not in the engine)
const reUndergrowth = /^Undergrowth — This spell costs \{\d+\} less to cast for each creature card in your graveyard\.?$/i;
const bare = line => String(line || '').replace(/\([^()]*\)/g, '').trim();

/** "This spell costs {N} less to cast if you attacked this turn / a creature died this turn": the generic amount it saves now. */
export function costLessB123C(game, player, card, def) {
  let n = 0;
  for (const l of String(def?.oracleText || '').split('\n')) {
    const m = bare(l).match(reCostLess);
    if (!m) continue;
    if (/nonland permanent left/i.test(m[2])) {
      if (game.b135C?.turn === Number(game.turnNumber || 0) && game.b135C.left) n += Number(m[1]);
    } else if (/attacked/i.test(m[2])) {
      const a = game.attackedWithTurn?.[player.playerId];
      if (a && a.turn === game.turnNumber && a.n > 0) n += Number(m[1]);
    } else {
      const cond = parseConditionB113('a creature died this turn');
      if (cond && conditionHoldsB113(game, player.playerId, cond, {})) n += Number(m[1]);
    }
  }
  return n;
}
/** For the rules audit (tools/rules-audit.mjs staticVerdict via staticAutoB116C): the static lines this batch applies. */
const reChosenMore = /^Spells with the chosen name enchanted player casts cost \{(\d+)\} more to cast\.?$/i;
/** Curse of Silence: "Spells with the chosen name enchanted player casts cost {2} more to cast." The extra generic cost `player` pays for this spell. */
export function costMoreB123C(game, player, def) {
  let n = 0;
  const name = String(def?.name || '').split(' // ')[0].trim().toLowerCase();
  if (!name) return 0;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
    if (c.attachedTo !== player.playerId || String(c.chosenCardName || '').trim().toLowerCase() !== name) continue;
    for (const l of String(game.cardDefinitions?.[c.definitionId]?.oracleText || '').split('\n')) { const m = bare(l).match(reChosenMore); if (m) n += Number(m[1]); }
  }
  return n;
}
export function staticAutoB123C(line) {
  const t = bare(line);
  if (reChosenMore.test(t)) return true;
  return reCostLess.test(t) && /^(?:Raid|Morbid|Void) — /.test(t) || reUndergrowth.test(t);
}

// ── effect wordings ─────────────────────────────────────────────────────────────────────────────────────────────────
const LIST3 = /^(?:you )?((?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b[^,]*), ((?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b[^,]*), and ((?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b[^,]*?)\.?$/i;
export const QUICK_B123C = /^(?:they lose \d+ life and you draw a card\.?$|put (?:a|an|\w+) [^ ]+ counters? on it and (?:a|an|\w+) [^ ]+ counters? on [^.,]+\.?$|if it'?s your main phase, there is an additional combat phase after this phase\.?$|(?:you )?(?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b[^,]*, (?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b[^,]*, and (?:draw|lose|gain|put|create|scry|get|mill|surveil|discard|sacrifice)\b)/i;
const NOT_LIST = /\b(?:may|if|unless|target|each|that|those|instead|then|where|equal|for each|other|another|its|their|they|them|it)\b|["']/i;
/** One clause → { effects, requirements } or null (left by hand). */
export function compileB123C(c, reqLen, sourceName, compile) {
  let m0;
  // Grim Reaper's Sprint: "If it's your main phase, there is an additional combat phase after this phase." (reads as Moraug's "there's")
  if (/^if it'?s your main phase, there is an additional combat phase after this phase\.?$/i.test(c))
    return { effects: [{ kind: 'condition', test: 'b49-your-main', skip: 1 }, { kind: 'extra-combat' }], requirements: [] };
  // Sumala Sentry: "put a +1/+1 counter on it and a +1/+1 counter on this creature." (the trigger's card, then this one: two counters, not one)
  { const n = { a: 1, an: 1, one: 1, two: 2, three: 3 };
    let cs = c; for (const nm of [String(sourceName || '').split(' // ')[0], String(sourceName || '').split(',')[0]].filter(x => x.length > 2)) cs = cs.split(nm).join('this creature');
    const k = cs.match(/^put (a|an|one|two|three) ([^ ]+) counters? on it and (a|an|one|two|three) ([^ ]+) counters? on this (?:creature|permanent|artifact|enchantment)\.?$/i);
    if (k && !/^(?:and|or)$/i.test(k[2]))
      return { effects: [{ kind: 'counter', bind: 'eventCard', counter: k[2], amount: n[k[1].toLowerCase()] }, { kind: 'counter', bind: 'sourceId', counter: k[4], amount: n[k[3].toLowerCase()] }], requirements: [] }; }
  // Silverquill Silencer: "they lose 3 life and you draw a card" (they: the opponent who cast the spell with the chosen name).
  if (/^Silverquill Silencer$/i.test(String(sourceName || '')) && (m0 = c.match(/^they lose (\d+) life and you draw a card\.?$/i)))
    return { effects: [{ kind: 'life', scope: 'you', amount: Number(m0[1]), deltaSign: -1, forPlayerBind: 'eventPlayer' }, { kind: 'draw', scope: 'you', amount: 1 }], requirements: [] };
  // "You draw a card, lose 1 life, and put a plan counter on this enchantment." (Robot Domination), "draw three cards, gain 6 life, and create three … tokens":
  // a list of three plain "you" instructions, each read as its own sentence; every part must be understood and ask nothing.
  const m = c.match(LIST3);
  if (m && compile && !NOT_LIST.test(c.replace(/\b(?:this (?:creature|enchantment|artifact|permanent|land|planeswalker|token))\b/gi, ''))) {
    const effects = [], requirements = [];
    for (const part of [m[1], m[2], m[3]]) {
      const r = compile(part.charAt(0).toUpperCase() + part.slice(1) + '.', { sourceName });
      if (!r.supported || !r.effects.length || r.unsupported.length) return null;
      // a part that asks something ("Choose creature to sacrifice") keeps its question; its bind names move to this clause's place in the list
      let json = JSON.stringify(r.effects);
      const reqs = r.requirements.map(q => {
        const nb = String(q.bind).replace(/\d+$/, '') + (reqLen + requirements.length);
        json = json.split(`"${q.bind}"`).join(`"${nb}"`);
        return { ...q, bind: nb };
      });
      if (reqs.some(q => requirements.some(x => x.bind === q.bind))) return null;
      effects.push(...JSON.parse(json)); requirements.push(...reqs);
    }
    return { effects, requirements };
  }
  return null;
}
export function applyB123C(game, controllerId, effect, bindings, notes, emit) {
  return false;
}

// ── triggers ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export const PROBE_EVENTS_B123C = ['turned-face-up', 'spell-cast'];
/** true / false when this batch reads the wording, undefined to leave it to the other readers. */
export function b123cTriggerMatch(game, row, t, event, h = {}) {
  const me = row.player.playerId, selfId = row.card.instanceId;
  let m;
  // Sumala Sentry: "Whenever a face-down permanent you control is turned face up" (the game sends 'turned-face-up' with the card's controller).
  if (/^Whenever a face-down permanent you control is turned face up$/i.test(t)) return event.type === 'turned-face-up' && event.controllerId === me;
  // Creeping Chill: "When this card is put into your graveyard from your library" (the milled card itself; it listens from the graveyard, see triggers.js sourceRows).
  if ((m = t.match(/^When (.+?) is put into your graveyard from your library$/i)) && h.isSelfName && h.isSelfName(m[1]))
    return event.type === 'put-into-graveyard' && event.sourceId === selfId && event.from === 'library' && event.ownerId === me;
  // Silverquill Silencer / Curse of Silence: spells with the card name chosen as the permanent entered (card.chosenCardName; only spells, never abilities).
  if ((m = t.match(/^Whenever (an opponent|enchanted player) casts a spell with the chosen name$/i))) {
    if (event.type !== 'spell-cast') return false;
    const chosen = String(row.card.chosenCardName || '').trim().toLowerCase();
    if (!chosen) return false;
    const d = game.cardDefinitions?.[event.definitionId];
    const names = [d?.name, ...String(d?.name || '').split(' // ')].filter(Boolean).map(x => String(x).trim().toLowerCase());
    if (!names.includes(chosen)) return false;
    return /^an opponent$/i.test(m[1]) ? event.controllerId !== me : (!!row.card.attachedTo && event.controllerId === row.card.attachedTo);
  }
  return undefined;
}

/** "Whenever a creature with skulk deals combat damage to one of your opponents" (The Master, Mesmerist): the same as "to an opponent" (the opponents of the
 *  trigger's controller), which the combat readers already know. */
export function normalizeTriggerB123C(t) {
  return /^(?:When|Whenever) .+ deals? combat damage to one of your opponents$/i.test(t) && !/\bone or more\b/i.test(t) ? t.replace(/ to one of your opponents$/i, ' to an opponent') : t;
}
