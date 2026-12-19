// Phase 14 batch 30 (agent C): popular by-hand cards. All code here; effects.js has only hook lines.
import { locateCardInGame, definitionFor } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;

/** Whole-text readers (several sentences). Returns a compile result or null. */
export function wholeB140C(text, compileFn, opts = {}) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  const res = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true, raw: String(text), guidedFallbackAvailable: false });
  let m;
  // Brackish Blunder: the creature's tapped state is read before it leaves
  if (compileFn && (m = s.match(/^return target creature to its owner'?s hand\. if it was tapped, create a Map token\.?$/i))) {
    const r = compileFn("Return target creature to its owner's hand.", opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1) return null;
    return res([{ kind: 'b140C-bounce-map', bind: r.effects[0].bind }], r.requirements);
  }
  // Aerie Ouphes: "Sacrifice this creature: It deals damage equal to its power to target creature with flying." (its power as it was sacrificed)
  if (compileFn && (m = s.match(/^it deals damage equal to its power to target creature with flying\.?$/i))) {
    const r = compileFn('This creature deals damage equal to its power to target creature with flying.', opts);
    return ok(r) && r.effects.length === 2 && r.effects[0].kind === 'set-x' && r.effects[1].kind === 'damage' ? res(r.effects, r.requirements) : null;
  }
  // Incite Rebellion
  if ((m = s.match(/^for each player, ([A-Z][^,.]*?|this spell) deals damage to that player and each creature that player controls equal to the number of creatures they control\.?$/i)) && (/^this spell$/i.test(m[1]) || m[1].toLowerCase() === String(opts.sourceName || '').toLowerCase()))
    return res([{ kind: 'b140C-incite', sourceName: String(opts.sourceName || 'This spell') }], []);
  // Souls of the Faultless: the attacking player is the controller of the creature that dealt the damage
  if (/^you gain that much life and attacking player loses that much life\.?$/i.test(s)) return res([{ kind: 'b140C-souls' }], []);
  // Can't Stay Away
  if (compileFn && (m = s.match(/^(return target creature card with mana value \d+ or less from your graveyard to the battlefield)\. it gains "if this creature would die, exile it instead\."$/i))) {
    const r = compileFn(`${m[1]}.`, opts);
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.requirements.length !== 1) return null;
    return res([r.effects[0], { kind: 'b140C-exile-if-dies', bind: r.effects[0].bind }], r.requirements);
  }
  return null;
}

/** Souls of the Faultless: "you gain that much life and attacking player loses that much life". */
export function triggerWholeB140C(text, compileFn, opts = {}) { return null; }

export function applyB140C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  if (effect.kind === 'b140C-bounce-map') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    const wasTapped = !!(hit && hit.zone === 'battlefield' && hit.card.tapped);
    notes.push(...applyFx([{ kind: 'bounce', bind: effect.bind }]));
    if (wasTapped) notes.push(...applyFx([{ kind: 'create-token', amount: 1, name: 'Map', typeLine: 'Token Artifact — Map', oracleText: '{1}, {T}, Sacrifice this artifact: Target creature you control explores. Activate only as a sorcery.' }]));
    return true;
  }
  if (effect.kind === 'b140C-incite') {
    const per = (game.players || []).filter(p => !p.eliminated).map(p => ({ p, n: (p.deck?.battlefield || []).filter(c => /\bCreature\b/.test(definitionFor(game, c)?.typeLine || '')) }));
    for (const { p, n } of per) {
      if (!n.length) continue;
      bindings.__b140Cp = p.playerId;
      notes.push(...applyFx([{ kind: 'damage', amount: n.length, bind: '__b140Cp', sourceName: effect.sourceName }]));
      for (const c of n) { bindings.__b140Cc = c.instanceId; notes.push(...applyFx([{ kind: 'damage', amount: n.length, bind: '__b140Cc', sourceName: effect.sourceName }])); }
    }
    return true;
  }
  if (effect.kind === 'b140C-exile-if-dies') {
    const id = bindings[effect.bind], hit = id && locateCardInGame(game, id);
    if (hit && hit.zone === 'battlefield') { hit.card.exileInsteadOfGraveyard = true; notes.push('It will be exiled instead of dying.'); }
    return true;
  }
  if (effect.kind === 'b140C-souls') {
    const n = Number(bindings.eventAmount || 0), who = bindings.eventController;
    if (n > 0) notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }]));
    if (n > 0 && who) { bindings.__b140Cw = who; notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: -1, bind: '__b140Cw' }])); }
    return true;
  }
  return false;
}

export function conditionHoldsB140C() { return undefined; }
