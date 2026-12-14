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
import { numberFromText, compileEffectText, locateCardInGame, definitionFor, moveCard } from './effects.js';
import { cardFitsWords } from './effects-catalog.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const realType = w => CREATURE_TYPES.some(x => x.toLowerCase() === String(w).toLowerCase());
const ARTIFACT_SUBTYPES = /^(?:Blood|Food|Treasure|Clue|Map|Gold|Powerstone|Junk)$/;

/** "nontoken creature", "nonartifact creature", "non-Demon creature", "Blood token" (and, with plain, "creature" ...): { filter, label } or null. */
function sacSpecB123A(w, plain) {
  let m;
  if (/^nontoken creature$/i.test(w)) return { filter: 'creature|nontoken', label: 'nontoken creature' };
  if (/^nonartifact creature$/i.test(w)) return { filter: 'creature|non:artifact', label: 'nonartifact creature' };
  if ((m = w.match(/^non-([A-Za-z]+) creature$/i))) return realType(m[1]) ? { filter: `creature|nonsub:${m[1].toLowerCase()}`, label: `non-${m[1]} creature` } : null;   // a capitalised word is a type only if it is a real subtype
  if ((m = w.match(/^([A-Za-z]+) token$/i))) {
    const x = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    return ARTIFACT_SUBTYPES.test(x) ? { filter: `permanent|token|subtype:${x}`, label: `${x} token` } : null;
  }
  if (plain && (m = w.match(/^(creature|artifact|enchantment|land|permanent)$/i))) return { filter: m[1].toLowerCase(), label: m[1].toLowerCase() };
  return null;
}

export const QUICK_B123A = /^(?:sacrifice (?:a|an) (?:nontoken creature|nonartifact creature|non-[A-Za-z]+ creature|[A-Za-z]+ token)\.?$|target creature you control deals damage equal to twice its power to target creature (?:an opponent controls|you don'?t control)\.?$)/i;

export function compileB123A(c, reqCount = 0, sourceName = 'This card') {
  const t = String(c || '').trim();
  let m;
  // A filtered sacrifice.
  if ((m = t.match(/^Sacrifice (?:a|an) (.+?)\.?$/i))) {
    const spec = sacSpecB123A(m[1], false);
    if (!spec) return null;
    const bind = `cards${reqCount}`;
    return {
      effects: [{ kind: 'sacrifice-many', scope: 'you', amount: 1, filter: spec.filter, bind, requireDone: true }],
      requirements: [{ kind: 'card-selection', bind, scope: 'you', filter: spec.filter, amount: 1, label: `Choose a ${spec.label} to sacrifice` }]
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
  { const ps = compilePickSeqB123A(clauses, i, parts, sourceName); if (ps) return ps; }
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


// ---- "(You may) exile/sacrifice <something>. If you do, A. If you don't, B." ----
const CNT = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const PICK_TYPES = /^(?:creature|artifact|enchantment|land|instant|sorcery|planeswalker|instant or sorcery)?\s*$/i;
const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
const NO_PRONOUN = /\b(?:it|its|that|those|them|they|their)\b/i;

function compilePickSeqB123A(clauses, i, parts, sourceName) {
  const c0 = String(clauses[i] || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  const c1 = String(clauses[i + 1] || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  const c2 = String(clauses[i + 2] || '').replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim();
  let m;
  const doM = c1.match(/^If you do, (.+?)\.?$/i);
  if (!doM) return null;
  const elseM = c2.match(/^(?:If you don't|If you do not|Otherwise), (.+?)\.?$/i);
  let pick = null, may = false;
  if ((m = c0.match(/^(you may )?exile (a|an|one|two|three) ([a-z ]*?)cards? from (your graveyard|a graveyard|your hand)\.?$/i)) && PICK_TYPES.test(m[3])) {
    const zone = /hand/i.test(m[4]) ? 'hand' : /^a graveyard/i.test(m[4]) ? 'graveyard-any' : 'graveyard-own';
    may = !!m[1];
    pick = { type: 'exile', zone, count: CNT[m[2].toLowerCase()], filter: m[3].trim().toLowerCase() };
  } else if ((m = c0.match(/^(you may )?sacrifice (?:a|an) (.+?)\.?$/i)) && elseM) {   // without an "If you don't" the older readings take it
    const spec = sacSpecB123A(m[2], true);
    if (spec) { may = !!m[1]; pick = { type: 'sacrifice', spec }; }
  }
  if (!pick) return null;
  // The two outcomes. Neither may use a pronoun for the card that was picked ("that card"); "sacrifice it" is this creature.
  const read = (text, allowIt) => {
    const t = allowIt && /^sacrifice it$/i.test(text) ? 'sacrifice this creature' : text;
    if (NO_PRONOUN.test(t)) return null;
    const r = compileEffectText(cap(t) + '.', { sourceName });
    return r.supported && !r.unsupported.length && r.effects.length ? r : null;
  };
  const A = read(doM[1], false);
  if (!A) return null;
  const B = elseM ? read(elseM[1], true) : null;
  if (elseM && !B) return null;
  const taken = new Set(parts.flatMap(p => (p.requirements || []).map(q => q.bind)));
  if ([...A.requirements, ...(B ? B.requirements : [])].some(q => taken.has(q.bind))) return null;
  if (B && B.requirements.length) return null;
  const k = parts.reduce((n, p) => n + (p.requirements || []).length, 0);
  const mayBind = may ? `b123Amay${k}` : null, bind = `b123Apick${k}`;
  const requirements = [], effects = [];
  if (may) requirements.push({ kind: 'yes-no', bind: mayBind, label: `${pick.type === 'exile' ? `exile ${pick.count === 1 ? 'a' : pick.count} ${pick.filter ? pick.filter + ' ' : ''}card${pick.count === 1 ? '' : 's'}` : `sacrifice a ${pick.spec.label}`}?` });
  const onlyIf = may ? { test: 'chosen', bind: mayBind } : null;
  effects.push({ kind: 'b123A-start', mayBind });
  if (may) effects.push({ kind: 'condition', test: 'chosen', bind: mayBind, skip: 1 });
  if (pick.type === 'exile') {
    requirements.push({ kind: 'b123A-pick', bind, zone: pick.zone, count: pick.count, filter: pick.filter, label: `${pick.count === 1 ? 'a' : pick.count} ${pick.filter ? pick.filter + ' ' : ''}card${pick.count === 1 ? '' : 's'} ${pick.zone === 'hand' ? 'from your hand' : pick.zone === 'graveyard-any' ? 'from a graveyard' : 'from your graveyard'} to exile`, ...(onlyIf ? { onlyIf } : {}) });
    effects.push({ kind: 'b123A-exile-pick', bind, zone: pick.zone, count: pick.count });
  } else {
    requirements.push({ kind: 'card-selection', bind, scope: 'you', filter: pick.spec.filter, amount: 1, label: `Choose a ${pick.spec.label} to sacrifice`, ...(onlyIf ? { onlyIf } : {}) });
    effects.push({ kind: 'sacrifice-many', scope: 'you', amount: 1, filter: pick.spec.filter, bind, requireDone: true });
  }
  effects.push({ kind: 'condition', test: 'done', skip: A.effects.length }, ...A.effects);
  requirements.push(...A.requirements);
  if (B) effects.push({ kind: 'condition', test: 'b120B-notdone', skip: B.effects.length }, ...B.effects);
  return { part: { effects, requirements, unsupported: [] }, consumed: elseM ? 3 : 2 };
}

export function gatherB123A(game, ctx, req, bindings, ask, key, title, base, util) {
  if (req.kind !== 'b123A-pick') return false;
  const { player } = ctx;
  const own = (player.deck.graveyard || []).map(c => ({ c, owner: player }));
  const rows = (req.zone === 'hand' ? (player.deck.hand || []).map(c => ({ c, owner: player }))
    : req.zone === 'graveyard-any' ? (game.players || []).flatMap(q => (q.deck.graveyard || []).map(c => ({ c, owner: q })))
    : own).filter(r => r.c.instanceId !== bindings.sourceId && (!req.filter || cardFitsWords(util.defOf(game, r.c), req.filter)));
  const need = req.count;
  if (rows.length < need) { bindings[req.bind] = []; return true; }
  bindings[req.bind] = rows.length === need ? rows.map(r => r.c.instanceId)
    : ask(key, () => ({ ...base, cancellable: false, kind: 'choose-many', ...(req.zone === 'hand' ? { private: true } : {}), title, prompt: `Choose ${req.label}.`,
      options: rows.map(r => util.cardOption(game, r.c, r.owner, req.zone === 'graveyard-any' ? `${r.owner.displayName}'s graveyard — ${util.defOf(game, r.c)?.typeLine || ''}` : util.defOf(game, r.c)?.typeLine || '')), min: need, max: need }));
  return true;
}

// ---- apply ----
export function applyB123A(game, controllerId, effect, bindings, notes, emit = null) {
  if (effect.kind === 'b123A-start') { bindings.__notDone = !!effect.mayBind && bindings[effect.mayBind] !== true; return true; }
  if (effect.kind === 'b123A-exile-pick') {
    const ids = [].concat(bindings[effect.bind] || []);
    const hits = ids.map(id => locateCardInGame(game, id));
    const wanted = effect.zone === 'hand' ? 'hand' : 'graveyard';
    const owners = hits.map(h => h && h.zone === wanted && (effect.zone === 'graveyard-any' || h.player?.playerId === controllerId));
    if (ids.length !== effect.count || !owners.every(Boolean)) { bindings.__notDone = true; notes.push('Nothing was exiled.'); return true; }
    for (const h of hits) { moveCard(game, h.card.instanceId, 'exile', { onEvent: emit }); notes.push(`${definitionFor(game, h.card)?.name || 'A card'} is exiled.`); }
    return true;
  }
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
