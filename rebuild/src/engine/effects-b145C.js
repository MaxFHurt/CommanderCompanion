// Phase 14 batch 145 (agent C): keyword mechanics left by hand. All code here; effects.js has only hook lines.
//  - Kinship (Wandering Graybeard, Winnower Patrol, Wolf-Skull Shaman, ...): "At the beginning of your upkeep, you may look at the
//    top card of your library. If it shares a creature type with this creature, you may reveal it. If you do, <effect>."
//    Read as: the player is shown the top card (dig peek), is asked "reveal it?" and, if yes AND it really shares a creature type
//    (a Changeling on either side shares with every creature), the effect after "If you do" runs.
import { definitionFor, locateCardInGame } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const KIN = /^(?:you may )?look at the top card of your library\. if it shares a creature type with (?:this creature|this permanent|(?:SELFNAME|[A-Z][\w'’,\- ]*?)), you may reveal it\. if you do, (.+)$/i;

export function wholeB145C(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/^Kinship\s*[—-]\s*/i, '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  if (!compileFn) return null;
  const m = s.match(KIN);
  if (!m) return null;
  const body = m[1].replace(/^./, c => c.toUpperCase());
  if (/\bplay\b|\bcast\b/i.test(body)) return null;   // Leaf-Crowned Elder: playing the revealed card stays by hand
  const look = compileFn('Look at the top card of your library.', { sourceName });
  const inner = compileFn(body, { sourceName });
  if (!ok(look) || look.effects.length !== 1 || look.effects[0].kind !== 'dig' || !ok(inner)) return null;
  const bind = 'b145Ckin';
  return done(
    [...look.effects, { kind: 'b145C-kinship', bind, skip: inner.effects.length }, ...inner.effects],
    [...look.requirements, { kind: 'yes-no', bind, label: `Kinship: reveal the top card of your library if it shares a creature type with ${sourceName}?` }, ...inner.requirements]);
}

const typesOf = (game, c) => {
  const tl = String(definitionFor(game, c)?.typeLine || '');
  if (!/\b(?:Creature|Kindred|Tribal)\b/.test(tl)) return null;
  return tl.split('—')[1]?.trim().split(/\s+/).filter(Boolean) || [];
};
const changeling = (game, c) => /\bChangeling\b/i.test(definitionFor(game, c)?.oracleText || '') || (definitionFor(game, c)?.keywords || []).some(k => /changeling/i.test(k));

export function applyB145C(game, controllerId, effect, bindings, notes, emit) {
  if (effect.kind !== 'b145C-kinship') return false;
  const fail = why => { bindings.skipEffects = effect.skip || 0; notes.push(why); bindings.__notDone = true; };
  if (!bindings[effect.bind]) { fail('Kinship: the top card was not revealed.'); return true; }
  const p = (game.players || []).find(x => x.playerId === controllerId);
  const top = p?.deck?.remainingLibrary?.[0];
  const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
  if (!top || !src) { fail('Kinship: there is no top card or source.'); return true; }
  const mine = typesOf(game, src.card), theirs = typesOf(game, top);
  const shares = !!mine && !!theirs && (changeling(game, src.card) || changeling(game, top) || theirs.some(w => mine.includes(w)));
  if (!shares) { fail('Kinship: the top card does not share a creature type.'); return true; }
  bindings.__notDone = false;
  notes.push(`${p.displayName} reveals ${definitionFor(game, top)?.name || 'the top card'}: it shares a creature type.`);
  return true;
}
