// Phase 15 batch 51 (agent A): by-hand cards from the popularity list. All code here; shared files have only hook lines.
//  - Malicious Malfunction / Flaying Tendrils / Malicious Eclipse: "<effect>. If a creature [an opponent controls] would die this turn, exile it instead."
//    (a per-turn game flag, read by replacements.js graveyardDestination via exileDiesB161A)
//  - Unnatural Aggression: "<fight>. If the creature an opponent controls would die this turn, exile it instead." (that target is marked before the fight)
//  - Seismic Wave: "<Name> deals 2 damage to any target and 1 damage to each nonartifact creature target opponent controls."
//  - Rally the Righteous: "Untap target creature and each other creature that shares a color with it. Those creatures get +2/+0 until end of turn."
import { locateCardInGame, definitionFor } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const escRx = s => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-text reader: returns a compiled result or null. */
export function wholeB161A(text, compileFn, sourceName = 'This card') {
  const s = norm(String(text || '').replace(/^\s*(?:Devoid|Changeling)(?:\s*\([^)\n]*\))?\s*\n/i, ''));   // a spell's first line "Devoid (…)"
  let m;
  if (!compileFn || !s) return null;

  // --- "<instruction>. If a creature [an opponent controls] would die this turn, exile it instead."
  if ((m = s.match(/^(.+?\.) if a creature( an opponent controls)? would die this turn, exile it instead\.?$/i)) && !/\bif\b|\bunless\b|\bmay\b|\bthen\b/i.test(m[1])) {
    const a = compileFn(m[1], { sourceName });
    if (!ok(a) || a.effects.some(e => /^(?:may-pay|unless-pays|condition|if-you-do|b1\d\d[A-Z]-)/.test(e.kind) || e.skip)) return null;
    // the flag goes first: the -2/-2 may kill creatures while the first instruction resolves, and they must already be exiled
    return done([{ kind: 'b161A-exile-dies', who: m[2] ? 'opponents' : 'all' }, ...a.effects], a.requirements);
  }

  // --- Unnatural Aggression: the opposing creature of a fight is marked before the fight
  if ((m = s.match(/^(target creature you control fights target creature an opponent controls\.) if the creature an opponent controls would die this turn, exile it instead\.?$/i))) {
    const a = compileFn(m[1], { sourceName });
    const f = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || f.kind !== 'fight' || a.requirements.length !== 2 || f.targetBind !== a.requirements[1].bind || !/an opponent controls$/.test(a.requirements[1].scope || '')) return null;
    return done([{ kind: 'exile-if-dies', bind: f.targetBind }, f], a.requirements);
  }

  // --- Seismic Wave
  if ((m = s.match(/^(.+? deals \d+ damage to any target) and (\d+) damage to each ((?:nonartifact )?creature) target opponent controls\.?$/i)) && new RegExp(`^(?:${escRx(String(sourceName).toLowerCase())}|${escRx(String(sourceName).split(',')[0].toLowerCase())}|this spell) deals`, 'i').test(m[1])) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    const b = compileFn(`${String(sourceName)} deals ${m[2]} damage to each creature target opponent controls.`, { sourceName });
    const d = a?.effects?.[0], e = b?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'damage' || a.requirements.length !== 1 || !ok(b) || b.effects.length !== 1 || e.kind !== 'damage-each' || e.creatures !== 'bound' || b.requirements.length !== 1 || b.requirements[0].kind !== 'player') return null;
    return done([d, { ...e, filter: /^nonartifact/i.test(m[3]) ? 'creature|non:artifact' : 'creature' }], [...a.requirements, ...b.requirements]);
  }

  // --- Rally the Righteous: untap a creature and every other creature sharing a color with it
  if ((m = s.match(/^(?:radiance [—-] )?untap target creature and each other creature that shares a color with it\.(?: those creatures get \+(\d+)\/\+(\d+) until end of turn\.?)?$/i))) {
    const a = compileFn('Untap target creature.', { sourceName });
    const u = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || u.kind !== 'untap' || a.requirements.length !== 1 || a.requirements[0].kind !== 'target') return null;
    return done([u, { kind: 'b161A-untap-sharing-color', bind: u.bind, ...(m[1] ? { power: Number(m[1]), toughness: Number(m[2]) } : {}) }], a.requirements);
  }
  return null;
}

export function applyB161A(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b161A-')) return false;
  if (k === 'b161A-exile-dies') {
    game.exileDiesB161A = [...(game.exileDiesB161A || []).filter(x => x.turn === game.turnNumber), { turn: game.turnNumber, who: effect.who, controllerId }];
    notes.push(`If ${effect.who === 'opponents' ? 'a creature an opponent controls' : 'a creature'} would die this turn, it is exiled instead.`);
    return true;
  }
  if (k === 'b161A-untap-sharing-color') {
    const id = bindings[effect.bind], hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
    const colors = definitionFor(game, hit.card)?.colors || [];
    let n = 0;
    const pump = c => { if (effect.power != null) c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]; };   // "Those creatures get +2/+0": the target and each creature that shares a color with it
    pump(hit.card);
    if (colors.length) for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
      if (c.instanceId === id) continue;
      const d = definitionFor(game, c);
      if (!/\bCreature\b/.test(d?.typeLine || '') || !(d?.colors || []).some(x => colors.includes(x))) continue;
      pump(c);
      if (c.tapped) { c.tapped = false; n++; }
    }
    notes.push(`${n} other creature${n === 1 ? '' : 's'} sharing a color untap${n === 1 ? 's' : ''}.`);
    return true;
  }
  return false;
}

/** Does a creature leaving the battlefield for the graveyard get exiled by a "would die this turn" flag? (replacements.js) */
export function exileDiesB161A(game, card, def) {
  const flags = (game?.exileDiesB161A || []).filter(x => x.turn === game.turnNumber);
  if (!flags.length || card?.zone !== 'battlefield' || !/\bCreature\b/.test(def?.typeLine || '')) return false;
  const ctl = card.controllerId || card.ownerId;
  return flags.some(f => f.who === 'all' || ctl !== f.controllerId);
}
