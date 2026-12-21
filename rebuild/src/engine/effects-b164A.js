// Phase 15 batch 54 (agent A): by-hand cards from the popularity list. All code here; other files have only small hook lines.
//  - Shrine of Limitless Power: "Target player discards a card for each charge counter on this artifact." (the artifact is sacrificed as a cost:
//    ops.js remembers the counters as X before the cost is paid, like Aether Vial)
//  - Hour of Glory: "Exile target creature. If that creature was a God, its controller reveals their hand and exiles all cards from it with the same name as that creature."
//  - Blinding Beam (mode 2): "Creatures don't untap during target player's next untap step."
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

/** Whole-text reader: returns a compiled result or null. */
export function wholeB164A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // ---- Shrine of Limitless Power: one discard per charge counter the artifact had (X is remembered by ops.js before the sacrifice) ----
  if (/^target player discards a card for each charge counter on (?:this artifact|this permanent|this card)\.?$/i.test(s)) {
    const r = compileFn('Target player discards X cards, where X is the number of charge counters on this artifact.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'set-x' || r.effects[1].kind !== 'discard' || r.requirements.length !== 2) return null;
    return done([r.effects[1]], r.requirements);
  }

  // ---- Hour of Glory ----
  if (/^exile target creature\. if that creature was a god, its controller reveals their hand and exiles all cards from it with the same name as that creature\.?$/i.test(s)) {
    const r = compileFn('Exile target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'exile' || r.requirements.length !== 1) return null;
    return done([{ kind: 'b164A-hour-of-glory', bind: r.effects[0].bind }], r.requirements);
  }

  // ---- Blinding Beam: "Creatures don't untap during target player's next untap step" = that player's creatures stay tapped through it ----
  if (/^creatures don'?t untap during target player'?s next untap step\.?$/i.test(s)) {
    const r = compileFn("Creatures target player controls don't untap during their next untap step.", { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b122A-each' || r.effects[0].action !== 'skip-untap' || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    return r;
  }
  return null;
}

/** Applies a b164A effect. Returns true if handled. */
export function applyB164A(game, controllerId, effect, bindings, notes, run, emitFx) {
  const k = effect.kind;
  if (k === 'b164A-hour-of-glory') {
    const hit = locateCardInGame(game, bindings[effect.bind]);
    if (!hit || hit.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
    const d = definitionFor(game, hit.card);
    const isGod = /\bGod\b/.test(String(d?.typeLine || '').split('\u2014')[1] || '') || /^changeling\b/im.test(d?.oracleText || '');
    const name = d?.name, owner = hit.card.controllerId || hit.player?.playerId || controllerId;   // its controller (not the owner)
    run([{ kind: 'exile', bind: effect.bind }]);
    if (!isGod) return true;
    const p = playerOf(game, owner);
    if (!p) return true;
    const same = (p.deck.hand || []).filter(c => definitionFor(game, c)?.name === name);
    notes.push(`${p.displayName} reveals their hand.`);
    for (const c of [...same]) moveCard(game, c.instanceId, 'exile', { onEvent: emitFx });
    notes.push(`${same.length} card${same.length === 1 ? '' : 's'} named ${name} ${same.length === 1 ? 'is' : 'are'} exiled from ${p.displayName}'s hand.`);
    return true;
  }
  return false;
}
