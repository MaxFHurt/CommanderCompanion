// Phase 14 batch 56 (agent B, third pass): by-hand cards from the popularity list.
//  - "Choose a creature type. Creatures you control of the chosen type get +1/+0 and gain indestructible until end of turn." (And They Shall Know No Fear)
//    "… Other permanents you control of that type gain hexproof and indestructible until end of turn." (Selfless Safewright)
//    The type comes from the choose step just before; the group is worked out when the effect resolves (so a creature that
//    entered earlier this turn still counts, one that left does not). Only "you control" groups; "Other" skips the source.
//  - "Each opponent gets a poison counter. Then each creature your opponents control gets -1/-1 until end of turn for each poison counter its controller has." (Phyresis Outbreak)
//    Each creature is shrunk by ITS controller's poison counters, counted after the counter was given.
import { cardMatchesFilter } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const KW = ['hexproof', 'indestructible', 'vigilance', 'trample', 'haste', 'lifelink', 'deathtouch', 'flying', 'menace', 'reach', 'first strike'];

export function wholeB166B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  if ((m = s.match(/^Choose a creature type\. (Other permanents|Creatures) you control of (?:that|the chosen) type (?:get ([+-]\d+)\/([+-]\d+) and gain|gain) ([a-z ]+?) until end of turn\.?$/i))) {
    const kws = m[4].toLowerCase().split(/,? and |, /).map(x => x.trim()).filter(Boolean);
    if (!kws.length || !kws.every(k => KW.includes(k))) return null;
    const ch = compileFn('Choose a creature type.', { sourceName });
    if (!ok(ch) || ch.effects.length !== 1 || ch.effects[0].kind !== 'choose-creature-type') return null;
    const other = /^other/i.test(m[1]);
    return done([ch.effects[0], { kind: 'b166B-type-group', permanents: /permanents/i.test(m[1]), other, power: m[2] ? Number(m[2]) : 0, toughness: m[3] ? Number(m[3]) : 0, keywords: kws }], ch.requirements);
  }

  if ((m = s.match(/^(Each opponent gets a poison counter\.) Then each creature your opponents control gets -1\/-1 until end of turn for each poison counter its controller has\.?$/i))) {
    const a = compileFn(m[1], { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'player-counter') return null;
    return done([a.effects[0], { kind: 'b166B-poison-shrink' }]);
  }
  return null;
}

export function applyB166B(game, controllerId, effect, bindings, notes, run) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b166B-')) return false;
  if (k === 'b166B-type-group') {
    const type = String(bindings.chosenCreatureType || '').replace(/[^A-Za-z' -]/g, '').trim();
    if (!type) { notes.push('No creature type was chosen.'); return true; }
    const filter = `${effect.permanents ? 'permanent' : 'creature'}|anysub:${type}`;
    if (effect.power || effect.toughness) run([{ kind: 'pump-each', scope: 'you', filter, power: effect.power, toughness: effect.toughness, expires: 'cleanup', ...(effect.other ? { exceptSource: true } : {}) }]);
    for (const keyword of effect.keywords) run([{ kind: 'grant-keyword-each', scope: 'you', filter, keyword, expires: 'cleanup', ...(effect.other ? { exceptSource: true } : {}) }]);
    return true;
  }
  if (k === 'b166B-poison-shrink') {
    let n = 0;
    for (const p of (game.players || []).filter(q => q.playerId !== controllerId && !q.eliminated)) {
      const poison = Math.max(0, Number(p.poison || 0));
      if (!poison) continue;
      for (const c of p.deck?.battlefield || []) {
        if (!cardMatchesFilter(game, c, 'creature') || (c.controllerId || p.playerId) !== p.playerId) continue;
        c.temporaryEffects = c.temporaryEffects || [];
        c.temporaryEffects.push({ kind: 'pt', power: -poison, toughness: -poison, expires: 'cleanup' });
        n++;
      }
    }
    notes.push(`${n} creature${n === 1 ? '' : 's'} get -1/-1 for each poison counter their controller has.`);
    return true;
  }
  return false;
}
