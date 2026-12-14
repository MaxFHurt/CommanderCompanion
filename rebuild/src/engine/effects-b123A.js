// Phase 14 batch 13, agent A: more card wordings (rules long tail). Hooked from effects.js next to the b114 hooks.
//  - "Sacrifice a nontoken creature." / "Sacrifice a non-Demon creature." / "Sacrifice a Blood token." (a filtered sacrifice, alone, after
//    "you may" or before "If you do"): Altar of the Wretched, Feed the Pack, Dreadfeast Demon, Promise of Aclazotz, Bloodcrazed Socialite,
//    Wedding Security, The Cabbage Merchant. The sacrifice sets requireDone, so "If you do" is held back when nothing could be sacrificed.
//  - "Target creature you control deals damage equal to twice its power to target creature an opponent controls." (Punishing Punch, Thing Swing)
//  - "A creature dealt damage this way can't be regenerated this turn." after a one-target damage sentence (Incinerate, Jaya Ballard):
//    the creature is marked before the damage (lethal damage and regeneration are settled inside the damage effect) and the mark is taken
//    off again if no damage was dealt (prevented, or the target was a player).
//  - Keywords and a quoted triggered ability granted together: 'Until end of turn, target creature gains trample and "Whenever this
//    creature deals combat damage to a player, draw a card."' (optionally with a pump in front): Hunter's Prowess, Pain 101, Strength of Will ...
import { numberFromText, compileEffectText, locateCardInGame, definitionFor } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const realType = w => CREATURE_TYPES.some(x => x.toLowerCase() === String(w).toLowerCase());
const ARTIFACT_SUBTYPES = /^(?:Blood|Food|Treasure|Clue|Map|Gold|Powerstone|Junk)$/;

export const QUICK_B123A = /^(?:sacrifice (?:a|an) (?:nontoken creature|non-[A-Za-z]+ creature|[A-Za-z]+ token)\.?$|target creature you control deals damage equal to twice its power to target creature (?:an opponent controls|you don'?t control)\.?$)/i;

export function compileB123A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim();
  let m;
  // A filtered sacrifice.
  if ((m = t.match(/^Sacrifice (?:a|an) (nontoken creature|non-([A-Za-z]+) creature|([A-Za-z]+) token)\.?$/i))) {
    let filter, label;
    if (/^nontoken/i.test(m[1])) { filter = 'creature|nontoken'; label = 'nontoken creature'; }
    else if (m[2]) {
      if (!realType(m[2])) return null;   // a capitalised word is a type only if it is a real subtype
      filter = `creature|nonsub:${m[2].toLowerCase()}`; label = `non-${m[2]} creature`;
    } else {
      const w = m[3][0].toUpperCase() + m[3].slice(1).toLowerCase();
      if (!ARTIFACT_SUBTYPES.test(w)) return null;
      filter = `permanent|token|subtype:${w}`; label = `${w} token`;
    }
    const bind = `cards${reqCount}`;
    return {
      effects: [{ kind: 'sacrifice-many', scope: 'you', amount: 1, filter, bind, requireDone: true }],
      requirements: [{ kind: 'card-selection', bind, scope: 'you', filter, amount: 1, label: `Choose a ${label} to sacrifice` }]
    };
  }
  // "Target creature you control deals damage equal to twice its power to target creature an opponent controls."
  if ((m = t.match(/^Target creature you control deals damage equal to twice its power to (target creature (?:an opponent controls|you don'?t control))\.?$/i))) {
    const src = `target${reqCount}`, dst = `target${reqCount + 1}`;
    return {
      effects: [{ kind: 'damage-from-selected-creature', sourceBind: src, targetBind: dst, amount: { kind: 'times', n: 2, of: { kind: 'source-power' } } }],
      requirements: [
        { kind: 'target', bind: src, scope: 'target creature you control', label: 'Creature you control' },
        { kind: 'target', bind: dst, scope: m[1].toLowerCase().replace(/don'?t/, "don't"), label: m[1].toLowerCase(), excludeBind: src }
      ]
    };
  }
  return null;
}

// ---- sentences that need the sentence before ----
const KW = '(?:flying|first strike|double strike|deathtouch|haste|hexproof|indestructible|lifelink|menace|reach|trample|vigilance|wither|infect)';
const KW_LIST = `${KW}(?:(?:, | and |, and )${KW})*`;
const SUBJ = '(?:target (?:attacking )?creature(?: you control)?(?: with power \\d+ or greater)?|(?:each creature|creatures) you control)';
const GRANT_RX = new RegExp(`^(Until end of turn, )?(${SUBJ}) (?:gets? ([+-]\\d+\\/[+-]\\d+) and )?gains? (${KW_LIST}),? and ((?:"[^"]+"(?:,? and )?)+?)( until end of turn)?\\.?$`, 'i');

/** A quoted ability the granting code can run: a triggered ability whose body compiles. */
function quoteOk(q) {
  const m = String(q).trim().match(/^(?:When|Whenever)\b[^,]*,\s*(.+)$/i);
  if (!m) return false;
  const r = compileEffectText(m[1].replace(/^You may /, ''), { sourceName: 'this creature' });
  return !!(r && r.supported && !r.unsupported.length);
}

export function compileSeqB123A(clauses, i, parts = [], sourceName = 'This card') {
  const c0 = String(clauses[i] || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  let m;
  // "A creature dealt damage this way can't be regenerated this turn."
  if (/^A creature dealt damage this way can'?t be regenerated this turn\.?$/i.test(c0)) {
    const prev = parts[parts.length - 1];
    const dmg = prev && !(prev.unsupported || []).length ? (prev.effects || []).filter(e => e.kind === 'damage') : [];
    if (dmg.length !== 1 || !dmg[0].bind || (prev.effects || []).some(e => e.kind === 'damage-each')) return null;
    const at = prev.effects.indexOf(dmg[0]);
    prev.effects.splice(at, 0, { kind: 'b123A-noregen-pre', bind: dmg[0].bind });
    return { part: { effects: [{ kind: 'b123A-noregen-post', bind: dmg[0].bind }], requirements: [], unsupported: [] }, consumed: 1 };
  }
  // Keywords and a quoted triggered ability.
  if ((m = c0.match(GRANT_RX)) && (m[1] || m[6])) {
    const quotes = [...m[5].matchAll(/"([^"]+)"/g)].map(x => x[1]);
    if (!quotes.length || !quotes.every(quoteOk)) return null;
    const plural = /^(?:each creature|creatures) you control$/i.test(m[2]);
    const base = compileEffectText(`Until end of turn, ${m[2]} ${m[3] ? `${plural ? 'get' : 'gets'} ${m[3]} and ` : ''}${plural ? 'gain' : 'gains'} ${m[4]}.`, { sourceName });
    if (!base.supported || base.unsupported.length) return null;
    if (plural) {
      if (base.requirements.length) return null;
      return { part: { effects: [...base.effects, { kind: 'grant-text-each', filter: 'creature', texts: quotes, until: 'turn' }], requirements: [], unsupported: [] }, consumed: 1 };
    }
    const t = base.requirements.find(r => r.kind === 'target');
    if (!t || base.requirements.length !== 1) return null;
    return { part: { effects: [...base.effects, { kind: 'grant-text', bind: t.bind, texts: quotes, until: 'turn' }], requirements: base.requirements, unsupported: [] }, consumed: 1 };
  }
  return null;
}

// ---- apply ----
export function applyB123A(game, controllerId, effect, bindings, notes) {
  if (effect.kind === 'b123A-noregen-pre') {
    const hit = locateCardInGame(game, bindings[effect.bind] || effect.bind);
    if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(definitionFor(game, hit.card)?.typeLine || '')) { bindings.__noregenB123A = null; return true; }
    const mark = { kind: 'cant-regenerate', expires: 'cleanup', b123A: true };
    hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), mark];
    bindings.__noregenB123A = { id: hit.card.instanceId, before: Number(hit.card.damageMarked || 0), mark };
    return true;
  }
  if (effect.kind === 'b123A-noregen-post') {
    const s = bindings.__noregenB123A;
    bindings.__noregenB123A = null;
    if (!s) return true;
    const hit = locateCardInGame(game, s.id);
    if (!hit || hit.zone !== 'battlefield') return true;   // it died or left: nothing more to do
    if (Number(hit.card.damageMarked || 0) > s.before) { notes.push(`${definitionFor(game, hit.card)?.name || 'It'} can't be regenerated this turn.`); return true; }
    hit.card.temporaryEffects = (hit.card.temporaryEffects || []).filter(e => e !== s.mark);   // no damage was dealt: no mark
    return true;
  }
  return false;
}
