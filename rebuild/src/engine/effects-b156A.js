// Phase 15 batch 46 (agent A, second pass): by-hand cards from the popularity list. All code here; effects.js has only hook lines.
//  - Wakestone Gargoyle: "Creatures you control with defender can attack this turn as though they didn't have defender."
//  - Druidic Satchel: "Reveal the top card of your library. If it's a creature card, … If it's a land card, … If it's a noncreature, nonland card, …" (several ifs, each on the one revealed card)
//  - Basalt Ravager: "it deals X damage to any target, where X is the greatest number of creatures you control that have a creature type in common."
//  - Gisa's Favorite Shovel: "Defending player sacrifices a creature of their choice. If they do, you create a Walker token." (the "If they do" holds only when a creature was sacrificed)
//  - Nacatl War-Pride: "Create X tokens that are copies of it and that are tapped and attacking, where X is the number of creatures defending player controls. Exile the tokens at the beginning of the next end step."
//  - Mana Breach: "that player returns a land they control to its owner's hand." (that player chooses)
//  - Strategic Betrayal: "Target opponent exiles a creature they control and their graveyard."
//  - Norin, Swift Survivalist: "You may exile it. You may play that card from exile this turn." (read as the older "play that card this turn")
import { definitionFor, locateCardInGame, moveCard, copyableDef } from './effects.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const norm = text => { const x = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/’/g, "'"); return x.charAt(0).toUpperCase() + x.slice(1); };
const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const front = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—')[0];
const subtypesOf = (game, c) => String(definitionFor(game, c)?.typeLine || '').split('—').slice(1).join(' ').trim().split(/\s+/).filter(Boolean);
const isChangeling = (game, c) => /\bChangeling\b/i.test(String(definitionFor(game, c)?.oracleText || '')) || (definitionFor(game, c)?.keywords || []).some(k => /^changeling$/i.test(k));
const REVEAL_TYPES = ['creature', 'land', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'permanent'];

/** "creature" / "noncreature, nonland" / "creature or land": a list of AND words ("a, b") or OR words ("a or b"); null when a word is not a plain card type. */
function parseRevealWords(phrase) {
  const p = String(phrase).toLowerCase().trim();
  const orParts = p.split(/\s+or\s+/), andParts = p.split(/,\s*(?:and\s+)?/);
  const parts = orParts.length > 1 && andParts.length === 1 ? orParts : andParts.length > 1 && orParts.length === 1 ? andParts : orParts.length === 1 ? orParts : null;
  if (!parts) return null;
  const words = parts.map(w => { const mm = w.match(/^(non)?([a-z]+)$/); return mm && REVEAL_TYPES.includes(mm[2]) ? { w: mm[2], neg: !!mm[1] } : null; });
  if (words.some(x => !x)) return null;
  return { words, any: orParts.length > 1 };
}

/** Whole-text reader: returns a compiled result or null. */
export function wholeB156A(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;
  if (!compileFn || !s) return null;

  // --- Wakestone Gargoyle: each of my creatures that has defender may attack this turn (it loses defender until end of turn)
  if (/^Creatures you control with defender can attack this turn as though they didn't have defender\.?$/i.test(s))
    return done([{ kind: 'grant-keyword-each', scope: 'you', filter: 'b120B:Creatures~kw:defender', keyword: 'Defender', enabled: false, expires: 'cleanup' }]);

  // --- Druidic Satchel: reveal the top card, then two or more "If it's a … card, …" sentences, each tested on that one card
  if ((m = s.match(/^Reveal the top card of your library\. ((?:If it's an? [^,.]+(?:, [^,.]+)*? card, [^.]+\.?\s*){2,})$/i))) {
    const sentences = m[1].trim().split(/(?<=\.)\s+(?=If it's )/);
    const out = [{ kind: 'b110-reveal-top' }], reqs = [];
    for (const sent of sentences) {
      const mm = sent.match(/^If it's an? (.+?) card, (.+?)\.?$/i);
      if (!mm) return null;
      const cond = parseRevealWords(mm[1]);
      if (!cond) return null;
      const body = mm[2].replace(/\.$/, '');
      let fx = null;
      if (/^put (?:that card|it) onto the battlefield( under your control)?( tapped)?$/i.test(body)) { const tm = body.match(/( tapped)$/i); fx = [{ kind: 'move-zone', bind: 'revealedTop', to: 'battlefield', tapped: !!tm }]; }
      else if (/^put (?:that card|it) into your hand$/i.test(body)) fx = [{ kind: 'move-zone', bind: 'revealedTop', to: 'hand' }];
      else if (!/\b(?:it|its|that card|them|those)\b/i.test(body)) {
        const r = compileFn(`${body.charAt(0).toUpperCase()}${body.slice(1)}.`, { sourceName });
        if (!ok(r)) return null;
        fx = r.effects; reqs.push(...r.requirements);
      }
      if (!fx) return null;
      out.push({ kind: 'condition', test: 'b156A-revealed', words: cond.words, any: cond.any, skip: fx.length }, ...fx);
    }
    return done(out, reqs);
  }

  // --- Basalt Ravager: X is the most creatures I control that share one creature type (a changeling shares every type)
  if ((m = s.match(/^(?:It|This creature|[^.]{2,40}?) deals X damage to any target, where X is the greatest number of creatures you control that have a creature type in common\.?$/i)) && !/^(?:you|each|target)\b/i.test(s)) {
    const r = compileFn('This creature deals X damage to any target, where X is the number of creatures you control.', { sourceName });
    const sx = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 2 || sx.kind !== 'set-x' || r.effects[1].kind !== 'damage' || r.effects[1].amount !== 'X' || r.requirements.length !== 1) return null;
    if (!/^(?:It|This creature)$/i.test(s.split(' deals ')[0]) && s.split(' deals ')[0].toLowerCase() !== String(sourceName).toLowerCase()) return null;
    return done([{ ...sx, amount: { kind: 'b156A-shared-type' } }, r.effects[1]], r.requirements);
  }

  // --- Gisa's Favorite Shovel: "<who> sacrifices a creature of their choice. If they do, <effect>."
  if ((m = s.match(/^(Defending player|That player|Target opponent|Target player) sacrifices (a|an|one) ([a-z]+)(?: of their choice)?\. If they do, (.+?)\.?$/i)) && /^(?:creature|artifact|enchantment|land|permanent)$/i.test(m[3])) {
    const a = compileFn(`${m[1]} sacrifices a ${m[3]}.`, { sourceName });
    const sac = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || sac.kind !== 'sacrifice-many' || !sac.playerBind || a.requirements.length < 1 || a.requirements.at(-1).bind !== sac.bind) return null;
    const r = compileFn(`${m[4].charAt(0).toUpperCase()}${m[4].slice(1)}.`, { sourceName });
    if (!ok(r) || /\b(?:they|them|their|that player)\b/i.test(m[4])) return null;
    return done([{ ...sac, requireDone: true }, { kind: 'condition', test: 'done', skip: r.effects.length }, ...r.effects], [...a.requirements, ...r.requirements]);
  }

  // --- Nacatl War-Pride: X copies of this creature, tapped and attacking the defending player; they are exiled at the next end step
  if ((m = s.match(/^Create X tokens that are copies of (?:it|this creature) and that are tapped and attacking, where X is the number of creatures defending player controls\.( Exile the tokens at the beginning of the next end step\.)?$/i))) {
    const eff = [{ kind: 'b156A-attack-copies' }];
    if (m[1]) {
      const d = compileFn('Exile the tokens at the beginning of the next end step.', { sourceName });
      if (!ok(d) || d.effects.length !== 1 || d.effects[0].kind !== 'delay') return null;
      eff.push(d.effects[0]);
    }
    return done(eff);
  }

  // --- Mana Breach: that player (the one in the trigger) chooses a land they control and returns it
  if (/^That player returns a land they control to its owner's hand\.?$/i.test(s))
    return done([{ kind: 'b156A-bounce-chosen', bind: 'b156Aland', playerBind: 'eventPlayer' }],
      [{ kind: 'card-selection', bind: 'b156Aland', scope: 'target', filter: 'land', amount: 1, playerBind: 'eventPlayer', label: "Choose a land to return to its owner's hand" }]);

  // --- Strategic Betrayal: the opponent chooses a creature they control; it and their whole graveyard are exiled
  if (/^Target opponent exiles a creature they control and their graveyard\.?$/i.test(s)) {
    const a = compileFn('Target opponent exiles a creature they control.', { sourceName });
    const g = compileFn("Exile target player's graveyard.", { sourceName });
    const mv = a?.effects?.[0], ge = g?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || mv.kind !== 'b115B-chosen-move' || mv.to !== 'exile' || a.requirements[0]?.kind !== 'player' || !ok(g) || g.effects.length !== 1 || ge.kind !== 'graveyard-zone-each' || ge.to !== 'exile') return null;
    return done([mv, { ...ge, playerBind: a.requirements[0].bind }], a.requirements);
  }

  // --- Norin, Swift Survivalist: "You may exile it. You may play that card from exile this turn." is read as "play that card this turn" (the card is in exile)
  if ((m = s.match(/^(You may exile it\.) You may play that card from exile this turn\.?$/i))) {
    const r = compileFn(`${m[1]} You may play that card this turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 3 || r.effects[1].kind !== 'exile-event-card' || r.effects[2].kind !== 'b114-permit' || r.effects[2].until !== 'turn') return null;
    return { ...r, effects: [{ ...r.effects[0], skip: 2 }, r.effects[1], r.effects[2]] };   // declining the exile also means there is nothing to play
  }

  // --- Contested Cliffs: "Target Beast creature you control fights target creature an opponent controls." (the first target is limited to that creature type)
  if ((m = s.match(/^Target ([A-Z][a-z]+) creature you control fights (target creature an opponent controls|target creature you don't control)\.?$/)) && CREATURE_TYPES.includes(m[1])) {
    const a = compileFn(`Target creature you control fights ${m[2]}.`, { sourceName });
    const f = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || f.kind !== 'fight' || a.requirements.length !== 2 || a.requirements[0].bind !== f.sourceBind) return null;
    const first = { ...a.requirements[0], scope: `target ${m[1].toLowerCase()} creature you control`, label: `Target ${m[1]} creature you control` };
    return done([f], [first, a.requirements[1]]);
  }

  // --- Sentry Bot: one energy counter for each creature attacking me (not a planeswalker of mine)
  if (/^You get \{E\} for each creature attacking you\.?$/i.test(s)) {
    const a = compileFn('You gain 1 life for each creature attacking you.', { sourceName });
    const l = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || l.kind !== 'life' || l.amount?.of?.kind !== 'b124A-attackers-me') return null;
    return done([{ kind: 'player-counter', counter: 'energy', amount: l.amount }]);
  }

  // --- Ride Down: the creatures the destroyed blocker was blocking (found before it dies) gain trample until end of turn
  if (/^Destroy target blocking creature\. Creatures that were blocked by that creature this combat gain trample until end of turn\.?$/i.test(s)) {
    const a = compileFn('Destroy target blocking creature.', { sourceName });
    const d = a?.effects?.[0];
    if (!ok(a) || a.effects.length !== 1 || d.kind !== 'destroy' || a.requirements.length !== 1 || a.requirements[0].bind !== d.bind) return null;
    return done([{ kind: 'b156A-snap-blocked', bind: d.bind, as: '__b156Ablocked' }, d, { kind: 'b156A-grant-snap', as: '__b156Ablocked', keyword: 'Trample' }], a.requirements);
  }
  return null;
}

/** Amounts. */
export function amountB156A(game, controllerId, amount) {
  if (amount.kind === 'b156A-shared-type') {
    const mine = (game.players || []).find(p => p.playerId === controllerId)?.deck?.battlefield?.filter(c => /\bCreature\b/.test(front(game, c))) || [];
    const bySub = new Map();
    let changelings = 0;
    for (const c of mine) {
      if (isChangeling(game, c)) { changelings++; continue; }
      for (const t of new Set(subtypesOf(game, c))) bySub.set(t, (bySub.get(t) || 0) + 1);
    }
    // a changeling has every creature type, so it counts toward each type (and alone it shares them all)
    let best = changelings;
    for (const n of bySub.values()) best = Math.max(best, n + changelings);
    return best;
  }
  return 0;
}

/** Conditions. undefined when the test is not ours. */
export function conditionHoldsB156A(game, controllerId, effect, bindings = {}) {
  if (effect.test !== 'b156A-revealed') return undefined;
  const hit = bindings.revealedTop && locateCardInGame(game, bindings.revealedTop);
  if (!hit) return false;
  const t = front(game, hit.card);
  const fits = ({ w, neg }) => { const has = w === 'permanent' ? !/\b(?:Instant|Sorcery)\b/.test(t) : new RegExp(`\\b${w}\\b`, 'i').test(t); return neg ? !has : has; };
  return effect.any ? effect.words.some(fits) : effect.words.every(fits);
}

/** Effects. Returns true when handled. */
export function applyB156A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const k = effect.kind, me = (game.players || []).find(p => p.playerId === controllerId);
  if (k === 'b156A-bounce-chosen') {
    const pid = bindings[effect.playerBind] || controllerId;
    const raw = bindings[effect.bind];
    const ids = Array.isArray(raw) ? raw : (raw && raw[pid]) || [];
    let n = 0;
    for (const id of ids.slice(0, 1)) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield' || (hit.card.controllerId || hit.player.playerId) !== pid) continue;
      moveCard(game, id, 'hand', { onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'A land'} returns to its owner's hand.`);
      n++;
    }
    if (!n) notes.push('No land was returned.');
    return true;
  }
  if (k === 'b156A-snap-blocked') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    const cs = game.combatState;
    bindings[effect.as] = id && cs ? Object.values(cs.blocks || {}).flatMap(b => (b?.assignments || []).filter(x => x.blockerId === id).map(x => x.attackerId)) : [];
    return true;
  }
  if (k === 'b156A-grant-snap') {
    let n = 0;
    for (const id of [...new Set(bindings[effect.as] || [])]) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: effect.keyword, enabled: true, expires: 'cleanup' }];
      n++;
    }
    notes.push(n ? `${n} creature${n === 1 ? '' : 's'} gain${n === 1 ? 's' : ''} ${effect.keyword.toLowerCase()} until end of turn.` : 'No creature was blocked by it.');
    return true;
  }
  if (k === 'b156A-attack-copies') {
    const src = bindings.sourceId && locateCardInGame(game, bindings.sourceId);
    if (!src || src.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield, so there is nothing to copy.'); return true; }
    let dp = bindings.defendingPlayer;
    const asCard = dp && locateCardInGame(game, dp);   // attacking a planeswalker: its controller is the defending player
    if (asCard && asCard.zone === 'battlefield') dp = asCard.card.controllerId || asCard.player.playerId;
    const them = (game.players || []).find(p => p.playerId === dp);
    if (!them) { notes.push('There is no defending player.'); return true; }
    const x = (them.deck?.battlefield || []).filter(c => /\bCreature\b/.test(front(game, c))).length;
    const d = copyableDef(game, src.card);
    const typeLine = String(d.typeLine || '');
    notes.push(`X is ${x} (creatures ${them.displayName} controls).`);
    for (let i = 0; i < x; i++)
      applyFx([{ kind: 'create-token', amount: 1, name: d.name, typeLine: /^Token\b/.test(typeLine) ? typeLine : `Token ${typeLine}`, oracleText: d.oracleText || '', power: d.power, toughness: d.toughness, keywords: d.keywords || [], colors: d.colors || [], tapped: true, attacking: true }]);
    return true;
  }
  return false;
}
