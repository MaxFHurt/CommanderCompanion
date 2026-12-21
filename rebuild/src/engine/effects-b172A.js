// Phase 14 batch 62 (agent A, third pass): by-hand cards from the popularity list. All code here; other files have only hook lines.
//  - Ignite Memories: "Target player reveals a card at random from their hand. SELF deals damage to that player equal to that card's mana value."
//  - Hope-Ender Coatl: "Counter target spell an opponent controls unless they pay {N}." ("they" = the targeted spell's controller; ops.js b172A)
//  - Cosmic Crucible: "Add four mana in any combination of colors." (four colours chosen as it resolves)
//  - Wall of Nets: "Exile all creatures blocked by this creature." (the attackers this creature blocked this combat)
import { definitionFor, locateCardInGame, moveCard } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelf = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^(?:this (?:creature|spell|card|permanent)|test card)$/i.test(name) || name === full || name === short || name === short.split(' ')[0]); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB172A(text, compileFn, sourceName = 'This card') {
  const s = norm(text).replace(/\.$/, '');
  let m;
  if (!compileFn || !s) return null;
  const c = t => compileFn(t, { sourceName });

  // ---- Ignite Memories ----
  if ((m = s.match(/^target player reveals a card at random from their hand\. (.+?) deals damage to that player equal to that card's mana value$/i)) && isSelf(m[1], sourceName)) {
    const probe = c('Target player discards a card at random.');
    if (!ok(probe) || probe.requirements.length !== 1 || probe.requirements[0].kind !== 'player' || probe.requirements[0].scope !== 'player') return null;
    const pr = probe.requirements[0];
    return done([{ kind: 'b172A-reveal-damage', playerBind: pr.bind, sourceName }], [pr]);
  }

  // ---- Hope-Ender Coatl ----
  if ((m = s.match(/^counter target spell an opponent controls unless they pay (\{[^}]+\}(?:\{[^}]+\})*)$/i))) {
    const r = c(`Counter target spell you don't control unless they pay ${m[1]}.`);
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'unless-pays' || r.effects[1].kind !== 'counter-spell' || r.requirements.length !== 1 || r.requirements[0].kind !== 'stack-target' || !r.requirements[0].notYours) return null;
    return done([{ ...r.effects[0], b172Aspell: true }, r.effects[1]], r.requirements);
  }

  // ---- Cosmic Crucible ----
  if (/^add four mana in any combination of colors$/i.test(s)) {
    const reqs = [0, 1, 2, 3].map(k => ({ kind: 'color', bind: `b172AMana${k}`, includeColorless: false, label: `mana color ${k + 1}` }));
    return done(reqs.map(q => ({ kind: 'add-mana', amount: 1, color: null, colorBind: q.bind })), reqs);
  }

  // ---- Wall of Nets ----
  if ((m = s.match(/^exile all creatures blocked by (this creature|[A-Z][\w'-]*(?:,? [A-Za-z'-]+)*)$/i)) && isSelf(m[1], sourceName))
    return done([{ kind: 'b172A-exile-blocked' }]);
  return null;
}

/** Apply: returns true when it handled the effect. */
export function applyB172A(game, controllerId, effect, bindings, notes, run, emit) {
  const k = effect.kind;
  if (typeof k !== 'string' || !k.startsWith('b172A-')) return false;

  if (k === 'b172A-reveal-damage') {
    const who = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!who) { notes.push('There is no player to reveal a card.'); return true; }
    const hand = who.deck.hand || [];
    if (!hand.length) { notes.push(`${who.displayName} has no cards in hand to reveal.`); return true; }
    const card = hand[Math.floor(Math.random() * hand.length)], def = definitionFor(game, card);
    const mv = Math.max(0, Number(def?.manaValue ?? def?.cmc ?? 0) || 0);
    notes.push(`${who.displayName} reveals ${def?.name || 'a card'} (mana value ${mv}) at random.`);
    if (mv > 0) { bindings.__b172Ap = who.playerId; run([{ kind: 'damage', amount: mv, bind: '__b172Ap', sourceName: effect.sourceName }]); }
    return true;
  }

  if (k === 'b172A-exile-blocked') {
    const self = bindings.sourceId, ids = new Set();
    for (const b of Object.values(game.combatState?.blocks || {})) for (const a of (b.assignments || [])) if (a.blockerId === self && a.attackerId) ids.add(a.attackerId);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0])) continue;
      moveCard(game, id, 'exile', { onEvent: emit });
      n++;
    }
    notes.push(n ? `${n} creature${n === 1 ? '' : 's'} blocked by it ${n === 1 ? 'is' : 'are'} exiled.` : 'It blocked no creature that is still on the battlefield.');
    return true;
  }
  return false;
}
