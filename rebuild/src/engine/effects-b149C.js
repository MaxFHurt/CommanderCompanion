// Phase 14 batch 149 (agent C): whole-text readers. All code here; effects.js has only hook lines.
//  - The Scarab God / Lazotep Quarry: "Exile target creature card from a graveyard. Create a token that's a copy of it, except it's a 4/4 black Zombie."
//  - Allosaurus Shepherd: "Until end of turn, each Elf creature you control has base power and toughness 5/5 and becomes a Dinosaur in addition to its other creature types."
//  - Tezzeret the Seeker: "Artifacts you control become artifact creatures with base power and toughness 5/5 until end of turn."
//    The exiled card's copiable values (name, cost, abilities) are kept; power/toughness 4/4, colour black, creature types replaced by Zombie.
import { locateCardInGame, definitionFor, makeTokenB116B } from './effects.js';
import { parseSetB120B } from './effects-b120B.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');

export function wholeB149C(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Scarab God / Lazotep Quarry
  if ((m = s.match(/^(Exile target creature card (?:from a graveyard|with mana value X from your graveyard))\. Create a token that'?s a copy of it, except it'?s a 4\/4 black Zombie\.?(?: Activate only as a sorcery\.)?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(a) || a.effects.length !== 1 || a.effects[0].kind !== 'move-zone' || a.effects[0].to !== 'exile' || a.requirements.length !== 1 || a.requirements[0].kind !== 'graveyard-target') return null;
    return done([a.effects[0], { kind: 'b149C-gy-zombie-copy', bind: a.effects[0].bind }], a.requirements);
  }

  // --- Allosaurus Shepherd: a set of creatures gets base P/T and one more creature type until end of turn.
  if ((m = s.match(/^(?:Until end of turn, )?(each|all) (.+? you control) (?:has|have) base power and toughness (\d+)\/(\d+) and (?:becomes?|are) (?:a|an) ([A-Z][a-z]+) in addition to (?:its|their) other creature types(?: until end of turn)?\.?$/))) {
    const set = parseSetB120B(`${m[1]} ${m[2]}`);
    if (!set || set.scope !== 'you' || set.other || !/^b120B:[A-Z][a-z]+ creature$/.test(set.filter) || !CREATURE_TYPES.includes(m[5])) return null;
    return done([{ kind: 'animate-each', scope: 'you', filter: set.filter, power: m[3], toughness: m[4], addTypes: [], subtypes: [m[5]], keywords: [], colors: null, expires: 'cleanup' }]);
  }

  // --- Tezzeret the Seeker: every artifact you control becomes an artifact creature with base P/T until end of turn.
  if ((m = s.match(/^Artifacts you control become artifact creatures with base power and toughness (\d+)\/(\d+) until end of turn\.?$/i)))
    return done([{ kind: 'animate-each', scope: 'you', filter: 'artifact', power: m[1], toughness: m[2], addTypes: ['Creature', 'Artifact'], subtypes: [], keywords: [], colors: null, expires: 'cleanup' }]);
  return null;
}

export function applyB149C(game, controllerId, effect, bindings, notes, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b149C-')) return false;
  const me = (game.players || []).find(p => p.playerId === controllerId);

  if (k === 'b149C-gy-zombie-copy') {
    const id = bindings[effect.bind];
    const hit = id ? locateCardInGame(game, id) : null;
    if (!hit || hit.zone !== 'exile') { notes.push('No card was exiled, so no token is created.'); return true; }
    const d = definitionFor(game, hit.card);
    if (!d || !me) return true;
    // creature types become Zombie; supertypes and card types stay
    const [front] = String(d.typeLine || 'Creature').split('—');
    const types = front.trim().replace(/^Token\s+/i, '');
    const token = makeTokenB116B(game, me, { name: d.name, typeLine: `Token ${types} — Zombie`, oracleText: d.oracleText || '', power: '4', toughness: '4', keywords: [...(d.keywords || [])], colors: ['B'] }, 0);
    me.deck.battlefield.push(token);
    bindings.lastCreated = [...(bindings.lastCreated || []), token.instanceId];
    emit({ type: 'token-created', sourceId: token.instanceId, definitionId: token.definitionId, controllerId });
    emit({ type: 'enters-battlefield', sourceId: token.instanceId, definitionId: token.definitionId, controllerId, typeLine: definitionFor(game, token)?.typeLine || '', token: true });
    notes.push(`${me.displayName} creates a 4/4 black Zombie token that's a copy of ${d.name}.`);
    return true;
  }
  return false;
}
