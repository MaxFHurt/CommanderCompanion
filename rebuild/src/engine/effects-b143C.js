// Phase 14 batch 43 (agent C): keyword-ish and popular by-hand cards. All code here; effects.js has only hook lines.
//  - Vulshok Battlemaster (attach every Equipment on the battlefield to this creature)
//  - Vampire Lacerator ("you lose 1 life unless an opponent has 10 or less life")
//  - Unagi's Spray ("If you control a Fish, Octopus, …, <effect>": any of several subtypes)
//  - Stronghold Overseer (creatures with / without a keyword get opposite pumps)
//  - Ensign Harry Kim (the entering creature has greater power than this one)
//  - Archon of the Triumvirate (detain up to two targets)
//  - Joraga Invocation (each creature you control gets +N/+N and must be blocked)
//  - Mirkwood Meditator (base power and toughness become N/M)
import { definitionFor, locateCardInGame, conditionHolds } from './effects.js';
import { cardHasKeyword, effectivePower } from './combat.js';
import { withOverlay } from './overlay.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const KW = ['flying', 'first strike', 'double strike', 'deathtouch', 'indestructible', 'lifelink', 'menace', 'trample', 'reach', 'haste', 'vigilance', 'hexproof', 'shadow', 'fear', 'intimidate', 'defender'];

export function wholeB143C(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  if (!compileFn) return null;
  // Vulshok Battlemaster: "attach all Equipment on the battlefield to it" (its own enters trigger: "it" is this creature).
  if (/^attach all equipment on the battlefield to (?:it|this creature)\.?$/i.test(s))
    return { effects: [{ kind: 'b143C-attach-all-equipment', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  // Vampire Lacerator: the life is lost unless an opponent is at 10 or less (checked as the ability resolves).
  if ((m = s.match(/^you lose (\d+) life unless an opponent has (\d+) or less life\.?$/i))) {
    const r = compileFn(`You lose ${m[1]} life.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life') return null;
    return { effects: [{ kind: 'condition', test: 'b113-opp-life', n: Number(m[2]), negate: true, skip: 1 }, r.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Unagi's Spray: "<sentence>. If you control a A, B, C, or D, <effect>." (any one of the subtypes).
  if ((m = s.match(/^(.+?\.) [Ii]f you control (?:a|an) ([A-Z][a-z]+(?:, (?:an? )?[A-Z][a-z]+)+),? or (?:an? )?([A-Z][a-z]+), ([^.]+)\.?$/))) {
    const subs = [...m[2].split(/,\s*(?:an? )?/), m[3]];
    const first = compileFn(m[1], { sourceName });
    if (!ok(first) || first.unsupported.length) return null;
    const tail = [];
    let n = null;
    for (const sub of subs) {
      const r = compileFn(`If you control a ${sub}, ${m[4]}.`, { sourceName });
      if (!ok(r) || r.requirements.length || r.effects[0].kind !== 'condition' || r.effects[0].test !== 'control' || String(r.effects[0].subject).replace(/^a /, '') !== sub.replace(/(?<!plain)s$/i, '') || r.effects[0].skip !== r.effects.length - 1) return null;
      if (n === null) n = r.effects.slice(1); else if (JSON.stringify(n) !== JSON.stringify(r.effects.slice(1))) return null;
      tail.push({ ...r.effects[0], subject: sub });
    }
    if (!n?.length) return null;
    return { effects: [...first.effects, { kind: 'condition', test: 'b143C-control-any', parts: tail, skip: n.length }, ...n], requirements: first.requirements, unsupported: [], supported: true };
  }
  // Stronghold Overseer: keyword holders and non-holders (both players' creatures) get opposite changes.
  if ((m = s.match(/^creatures with ([a-z ]+?) get ([+-]\d+)\/([+-]\d+) until end of turn and creatures without \1 get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)) && KW.includes(m[1].toLowerCase()))
    return { effects: [{ kind: 'b143C-pump-keyword', keyword: m[1].toLowerCase(), withP: Number(m[2]), withT: Number(m[3]), withoutP: Number(m[4]), withoutT: Number(m[5]) }], requirements: [], unsupported: [], supported: true };
  // Ensign Harry Kim: the entering creature (eventCard) has greater power than this creature.
  if ((m = s.match(/^if it has greater power than (this creature|[A-Z][\w' ,-]*?), put a \+1\/\+1 counter on (this creature|[A-Z][\w' ,-]*?)\.?$/i)) && (m[1] === m[2] || (/^this creature$/i.test(m[1]) && /^this creature$/i.test(m[2])))) {
    const nameOk = /^this creature$/i.test(m[1]) || String(m[1]).split(' ').every(w => String(sourceName).split(/[ ,]+/).includes(w));   // short name ("Ensign Kim" for "Ensign Harry Kim, Operations")
    if (!nameOk) return null;
    return { effects: [{ kind: 'condition', test: 'b143C-greater-power', iv: true, skip: 1 }, { kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1 }], requirements: [], unsupported: [], supported: true };
  }
  // Archon of the Triumvirate: detain up to N targets.
  if ((m = s.match(/^detain up to (one|two|three) (target nonland permanents? your opponents control)\.?$/i))) {
    const r = compileFn(`Tap up to ${m[1]} ${m[2]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap-many' || r.requirements.length !== 1 || r.requirements[0].kind !== 'multi-target') return null;
    return { effects: [{ kind: 'b143C-detain-many', bind: r.requirements[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Joraga Invocation: the pump and "must be blocked this turn if able" for each creature you control.
  if ((m = s.match(/^(each creature you control gets [+-]\d+\/[+-]\d+ until end of turn) and must be blocked this turn if able\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump-each' || r.effects[0].scope !== 'you') return null;
    return { effects: [r.effects[0], { kind: 'b143C-mass-must-be-blocked' }], requirements: [], unsupported: [], supported: true };
  }
  // Mirkwood Meditator (after "you may"): this creature's base power and toughness become N/M until end of turn.
  if ((m = s.match(/^have this creature'?s base power and toughness become (\d+)\/(\d+) until end of turn\.?$/i))) {
    const r = compileFn(`This creature has base power and toughness ${m[1]}/${m[2]} until end of turn.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'animate' || r.effects[0].bind !== 'sourceId') return null;
    return { effects: r.effects, requirements: [], unsupported: [], supported: true };
  }
  // Organ Hoarder: "look at the top three cards …, then put one of them into your hand and the rest into your graveyard" (the same dig).
  if ((m = s.match(/^(look at the top (?:two|three|four|five|\d+) cards of your library), then (put one of them into your hand and the rest into your graveyard)\.?$/i))) {
    const r = compileFn(`${m[1]}. ${m[2][0].toUpperCase()}${m[2].slice(1)}.`, { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'dig' && !r.unsupported.length ? r : null;
  }
  // Neurok Transmuter: the target stops being an artifact and becomes blue (its other colours are replaced).
  if (/^until end of turn, target artifact creature becomes blue and isn'?t an artifact\.?$/i.test(s)) {
    const t = compileFn('Tap target artifact creature.', { sourceName });
    if (!ok(t) || t.requirements.length !== 1 || t.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b143C-blue-not-artifact', bind: t.requirements[0].bind }], requirements: t.requirements, unsupported: [], supported: true };
  }
  // Guardian of the Ages: a defender loses defender for good and gains trample.
  if (/^if this creature has defender, it loses defender and gains trample\.?$/i.test(s))
    return { effects: [{ kind: 'condition', test: 'b143C-source-defender', iv: true, skip: 1 }, { kind: 'b143C-lose-defender-gain-trample' }], requirements: [], unsupported: [], supported: true };
  // Rafter Demon / Rix Maadi Reveler: "if its / this creature's spectacle cost was paid" (the cast mode it entered with).
  if ((m = s.match(/^if (?:its|this creature'?s) spectacle cost was paid, (each opponent discards a card)\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length > 1) return null;
    return { effects: [{ kind: 'condition', test: 'b143C-cast-mode', mode: 'spectacle', iv: true, skip: r.effects.length }, ...r.effects], requirements: r.requirements, unsupported: [], supported: true };
  }
  if ((m = s.match(/^discard a card, then draw a card\. if this creature'?s spectacle cost was paid, instead discard your hand, then draw three cards\.?$/i))) {
    const a = compileFn('Discard a card, then draw a card.', { sourceName }), b = compileFn('Discard your hand, then draw three cards.', { sourceName });
    if (!ok(a) || !ok(b) || a.effects.length !== 2 || b.effects.length !== 2 || a.requirements.length !== 1 || b.requirements.length) return null;
    return { effects: [{ kind: 'condition', test: 'b143C-cast-mode', mode: 'spectacle', negate: true, skip: 2 }, ...a.effects, { kind: 'condition', test: 'b143C-cast-mode', mode: 'spectacle', skip: 2 }, ...b.effects], requirements: a.requirements, unsupported: [], supported: true };
  }
  // Celestial Kirin: every permanent whose mana value equals the cast spell's (X counted while it is on the stack).
  if (/^destroy all permanents with that spell'?s mana value\.?$/i.test(s))
    return { effects: [{ kind: 'b143C-destroy-event-mv' }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function conditionHoldsB143C(game, controllerId, effect, bindings) {
  if (effect.test === 'b143C-control-any') return effect.parts.some(p => conditionHolds(game, controllerId, p, bindings));
  if (effect.test === 'b143C-cast-mode') return locateCardInGame(game, bindings.sourceId)?.card?.castModeB143C === effect.mode;
  if (effect.test === 'b143C-source-defender') { const me = locateCardInGame(game, bindings.sourceId); return !!me && me.zone === 'battlefield' && cardHasKeyword(me.card, withOverlay(me.card, definitionFor(game, me.card)), 'defender', game); }
  if (effect.test === 'b143C-greater-power') {
    const ev = locateCardInGame(game, bindings.eventCard), me = locateCardInGame(game, bindings.sourceId);
    if (!ev || !me || ev.zone !== 'battlefield' || me.zone !== 'battlefield') return false;
    return effectivePower(ev.card, definitionFor(game, ev.card), game) > effectivePower(me.card, definitionFor(game, me.card), game);
  }
  return undefined;
}

export function applyB143C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const nm = c => definitionFor(game, c)?.name || 'It';
  switch (effect.kind) {
    case 'b143C-attach-all-equipment': {
      const host = locateCardInGame(game, bindings[effect.bind] || effect.bind);
      if (!host || host.zone !== 'battlefield') { notes.push('The creature is no longer on the battlefield.'); return true; }
      const eqs = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => /\bEquipment\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[1] || '') && c.instanceId !== host.card.instanceId && c.attachedTo !== host.card.instanceId);
      for (const eq of eqs) { bindings.__b143Ceq = eq.instanceId; bindings.__b143Chost = host.card.instanceId; applyFx([{ kind: 'attach', equipmentBind: '__b143Ceq', creatureBind: '__b143Chost' }]); }
      notes.push(`${eqs.length} Equipment ${eqs.length === 1 ? 'is' : 'are'} attached to ${nm(host.card)}.`);
      return true;
    }
    case 'b143C-pump-keyword': {
      let n = 0;
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        const has = cardHasKeyword(c, definitionFor(game, c), effect.keyword, game);
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: has ? effect.withP : effect.withoutP, toughness: has ? effect.withT : effect.withoutT, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} get the temporary power/toughness change.`);
      return true;
    }
    case 'b143C-detain-many': {
      const expires = `turn-start:${controllerId}`; let n = 0;
      for (const id of [].concat(bindings[effect.bind] || [])) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires }, { kind: 'detained', expires }];
        n++;
      }
      notes.push(`${n} permanent${n === 1 ? ' is' : 's are'} detained until your next turn.`);
      return true;
    }
    case 'b143C-mass-must-be-blocked': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      let n = 0;
      for (const c of me?.deck?.battlefield || []) {
        if (!/\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'must-be-blocked', expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} must be blocked this turn if able.`);
      return true;
    }
    case 'b143C-blue-not-artifact': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'animate', removeTypes: ['Artifact'], addTypes: [], subtypes: [], keywords: [], colors: ['U'], expires: 'cleanup' }];
      notes.push(`${nm(hit.card)} becomes blue and is not an artifact until end of turn.`);
      return true;
    }
    case 'b143C-lose-defender-gain-trample': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') return true;
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'keyword', keyword: 'defender', enabled: false, expires: 'permanent' }, { kind: 'keyword', keyword: 'trample', enabled: true, expires: 'permanent' }];
      notes.push(`${nm(hit.card)} loses defender and gains trample.`);
      return true;
    }
    case 'b143C-destroy-event-mv': {
      // The spell's mana value: printed value plus X for each {X} in its cost (the spell is still on the stack, above which this resolves).
      const sp = (game.stack || []).find(x => bindings.eventStackId && x.id === bindings.eventStackId);
      const xs = (String(definitionFor(game, sp?.card)?.manaCost || '').match(/\{X\}/g) || []).length;
      const mv = Number(bindings.eventManaValue || 0) + xs * Math.max(0, Number(sp?.effectBindings?.X || 0));
      const ids = (game.players || []).flatMap(p => p.deck?.battlefield || []).filter(c => Number(definitionFor(game, c)?.manaValue ?? definitionFor(game, c)?.cmc ?? 0) === mv).map(c => c.instanceId);
      for (const id of ids) { bindings.__b143Cone = id; applyFx([{ kind: 'destroy', bind: '__b143Cone' }]); }
      notes.push(ids.length ? `${ids.length} permanent${ids.length === 1 ? ' is' : 's are'} destroyed (mana value ${mv}).` : `No permanent has mana value ${mv}.`);
      return true;
    }
    default: return false;
  }
}
