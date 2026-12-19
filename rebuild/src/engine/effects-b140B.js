// Phase 14 batch 30 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Siege Dragon ("if defending player controls no Walls, it deals 2 damage to each creature without flying that player controls")
//  - Kill Switch ("Tap all other artifacts. They don't untap … for as long as this artifact remains tapped.")
//  - Hoarding Recluse ("put up to one other target card from a graveyard on the bottom of its owner's library")
//  - Jadzia Dax ("put a +1/+1 counter on SELF, then add an amount of {G} equal to the number of counters on her")
//  - Simulacrum (life gained and damage dealt both equal the damage dealt to you this turn)
//  - False Cure ("until end of turn, whenever a player gains life, that player loses 2 life for each 1 life they gained")
//  - Awaken the Sleeper ("If it's equipped, you may destroy all Equipment attached to that creature")
//  - Epicenter (Threshold: every player sacrifices all lands instead of one chosen player sacrificing a land)
//  - Witchbane Orb ("destroy all Curses attached to you")
//  - Lat-Nam's Legacy ("Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep.")
import { definitionFor, locateCardInGame, cardMatchesFilter, setTapped } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|spell|card)$/i.test(name) || name === full || name === short); };
const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUMS[String(w).toLowerCase()] ?? null);

export function wholeB140B(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Siege Dragon: the condition is the ordinary "defending player controls no X"; "that player" is the defending player named in it.
  if (compileFn && (m = s.match(/^(if defending player controls [^,]+), it deals (\w+) damage to each creature without flying that player controls\.?$/i)) && num(m[2]) !== null) {
    const r = compileFn(`${m[1]}, it deals ${m[2]} damage to each creature defending player controls.`, { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'condition' || r.effects[1].kind !== 'damage-each' || r.effects[1].creaturesBind !== 'defendingPlayer' || r.requirements.length) return null;
    return { effects: [r.effects[0], { ...r.effects[1], filter: 'creature|nokeyword:flying' }], requirements: [], unsupported: [], supported: true };
  }
  // Kill Switch: every other artifact is tapped and held tapped while this artifact stays tapped.
  if ((m = s.match(/^tap all other artifacts\. they don'?t untap during their controllers'? untap steps for as long as (this artifact|[A-Z][\w'’ -]*?) remains tapped\.?$/i)) && isSelfName(m[1], sourceName))
    return { effects: [{ kind: 'b140B-tap-lock-all', filter: 'artifact' }], requirements: [], unsupported: [], supported: true };
  // Hoarding Recluse: any graveyard, one card or none, never the dying creature itself.
  if (/^put up to one other target card from a graveyard on the bottom of its owner'?s library\.?$/i.test(s))
    return { effects: [{ kind: 'b140B-gy-bottom', bind: 'b140Bgy0' }], requirements: [{ kind: 'b101-gy-cards', bind: 'b140Bgy0', max: 1, label: 'up to one other card from a graveyard' }], unsupported: [], supported: true };
  // Jadzia Dax: all counters on the creature count, after the new one is on it.
  if ((m = s.match(/^put a \+1\/\+1 counter on (this creature|[A-Z][\w'’ ,-]*?), then add an amount of \{([WUBRGC])\} equal to the number of counters on (?:her|him|it|this creature)\.?$/i)) && isSelfName(m[1], sourceName) && compileFn) {
    const r = compileFn('Put a +1/+1 counter on this creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.effects[0].bind !== 'sourceId' || r.requirements.length) return null;
    return { effects: [r.effects[0], { kind: 'b140B-mana-counters', color: m[2].toUpperCase() }], requirements: [], unsupported: [], supported: true };
  }
  // Simulacrum: the tally of damage dealt to its controller this turn (triggers.js damageTakenTurn) feeds both halves.
  if (compileFn && (m = s.match(/^you gain life equal to the damage dealt to you this turn\. (this spell|[A-Z][\w'’ ,-]*?) deals damage to target creature you control equal to the damage dealt to you this turn\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('This creature deals 1 damage to target creature you control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b140B-damage-taken-twice', damage: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // False Cure: a watcher until end of turn on every player's life gain (b128C-watch, event b140B-life-gained-any).
  if ((m = s.match(/^until end of turn, whenever a player gains life, that player loses (\w+) life for each 1 life they gained\.?$/i)) && num(m[1]) !== null)
    return { effects: [{ kind: 'b128C-watch', ev: 'b140B-life-gained-any', repeat: true, effects: [{ kind: 'life', scope: 'you', amount: { kind: 'b101-math', op: 'times', a: { kind: 'binding', bind: 'eventAmount' }, b: num(m[1]) }, deltaSign: -1, forPlayerBind: 'eventPlayer' }] }], requirements: [], unsupported: [], supported: true };
  // Awaken the Sleeper: the first sentences are the ordinary ones; the question is only asked when the target is equipped.
  if (compileFn && (m = s.match(/^(gain control of target creature until end of turn\. untap that creature\. it gains haste until end of turn)\. if it'?s equipped, you may destroy all equipment attached to that creature\.?$/i))) {
    const r = compileFn(`${m[1]}.`, { sourceName });
    const t = r?.requirements?.[0];
    if (!ok(r) || r.requirements.length !== 1 || t.kind !== 'target' || r.effects.some(e => e.bind !== t.bind)) return null;
    return { effects: [...r.effects, { kind: 'b140B-destroy-equipment', bind: t.bind, mayBind: 'b140Bmay' }], requirements: [t, { kind: 'yes-no', bind: 'b140Bmay', label: 'Destroy all Equipment attached to that creature?', onlyIf: { test: 'b140B-bound-equipped', bind: t.bind } }], unsupported: [], supported: true };
  }
  // Epicenter: with Threshold (seven or more cards in your graveyard) all lands go instead; the player is still chosen either way.
  if (compileFn && /^target player sacrifices a land of their choice\. threshold — each player sacrifices all lands they control instead if there are seven or more cards in your graveyard\.?$/i.test(s)) {
    const r = compileFn('Target player sacrifices a land of their choice.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || r.requirements.length !== 2 || r.requirements[0].kind !== 'player' || r.requirements[1].kind !== 'card-selection') return null;
    const gate = { test: 'b140B-your-graveyard-min', min: 7 };
    return { effects: [{ kind: 'condition', ...gate, negate: true, skip: 1 }, r.effects[0], { kind: 'condition', ...gate, skip: 1 }, { kind: 'zone-each', scope: 'all', filter: 'land', to: 'graveyard', sacrifice: true }],
      requirements: [r.requirements[0], { ...r.requirements[1], onlyIf: { ...gate, negate: true } }], unsupported: [], supported: true };
  }
  // Witchbane Orb: Curses are Auras attached to a player (attachedTo is that player's id).
  if (/^destroy all curses attached to you\.?$/i.test(s))
    return { effects: [{ kind: 'b140B-destroy-curses' }], requirements: [], unsupported: [], supported: true };
  // Lat-Nam's Legacy: the card is chosen from your hand; the delayed draw only follows if one was shuffled in.
  if (compileFn && (m = s.match(/^shuffle a card from your hand into your library\. if you do, (draw (?:a|one|two|three) cards? at the beginning of the next turn'?s upkeep)\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'delay' || r.requirements.length) return null;
    return { effects: [{ kind: 'b140B-shuffle-hand-card', bind: 'b140Bhand0' }, { kind: 'condition', test: 'b120B-notdone', negate: true, skip: 1 }, r.effects[0]],
      requirements: [{ kind: 'b101-hand-cards', bind: 'b140Bhand0', min: 1, max: 1, label: 'a card to shuffle into your library' }], unsupported: [], supported: true };
  }
  return null;
}

export function conditionHoldsB140B(game, controllerId, effect, bindings) {
  if (effect.test === 'b140B-bound-equipped') {
    const id = [].concat(bindings[effect.bind] || [])[0];
    return !!id && (game.players || []).some(p => (p.deck.battlefield || []).some(c => c.attachedTo === id && /\bEquipment\b/.test(definitionFor(game, c)?.typeLine || '')));
  }
  if (effect.test === 'b140B-your-graveyard-min') return Number(playerOf(game, controllerId)?.deck?.graveyard?.length || 0) >= effect.min;
  return undefined;
}

const playerOf = (game, id) => (game.players || []).find(p => p.playerId === id);

export function applyB140B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b140B-tap-lock-all': {
      const src = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      let n = 0;
      for (const p of game.players || []) for (const card of [...(p.deck.battlefield || [])]) {
        if (card.instanceId === bindings.sourceId || !cardMatchesFilter(game, card, effect.filter)) continue;
        setTapped(card, true);
        if (src && src.zone === 'battlefield' && src.card.tapped)
          card.temporaryEffects = [...(card.temporaryEffects || []), { kind: 'no-untap-while', sourceId: src.card.instanceId, mode: 'tapped', controllerId: src.card.controllerId || controllerId }];
        n++;
      }
      notes.push(`${n} other artifact${n === 1 ? '' : 's'} tapped${src?.card?.tapped ? ' and held tapped while the source stays tapped' : ''}.`);
      return true;
    }
    case 'b140B-gy-bottom': {
      const ids = [].concat(bindings[effect.bind] || []).filter(id => id && id !== bindings.sourceId).slice(0, 1);
      if (!ids.length) { notes.push('No card was chosen.'); return true; }
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'graveyard') { notes.push('The card is no longer in a graveyard.'); continue; }
        notes.push(...applyFx([{ kind: 'move-zone', targetId: id, to: 'library', position: 'bottom' }]));
      }
      return true;
    }
    case 'b140B-mana-counters': {
      const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      const n = hit && hit.zone === 'battlefield' ? Object.values(hit.card.counters || {}).reduce((a, v) => a + Math.max(0, Number(v) || 0), 0) : 0;
      if (!n) { notes.push('No counters, so no mana.'); return true; }
      notes.push(...applyFx([{ kind: 'add-mana', amount: n, color: effect.color, colorBind: null }]));
      return true;
    }
    case 'b140B-damage-taken-twice': {
      const n = Number(game.damageTakenTurn?.[controllerId]?.turn === game.turnNumber ? game.damageTakenTurn[controllerId].n : 0);
      if (!n) { notes.push('No damage was dealt to you this turn.'); return true; }
      notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }, { ...effect.damage, amount: n }]));
      return true;
    }
    case 'b140B-destroy-equipment': {
      const id = [].concat(bindings[effect.bind] || [])[0];
      const yes = [true, 'yes', 'true'].includes(bindings[effect.mayBind]);
      if (!id || !yes) { notes.push('No Equipment is destroyed.'); return true; }
      const gear = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => c.attachedTo === id && /\bEquipment\b/.test(definitionFor(game, c)?.typeLine || ''));
      for (const c of gear) { bindings.__b140id = c.instanceId; notes.push(...applyFx([{ kind: 'destroy', bind: '__b140id' }])); }
      delete bindings.__b140id;
      if (!gear.length) notes.push('It has no Equipment attached.');
      return true;
    }
    case 'b140B-destroy-curses': {
      const curses = (game.players || []).flatMap(p => p.deck.battlefield || []).filter(c => c.attachedTo === controllerId && /\bCurse\b/.test(definitionFor(game, c)?.typeLine || ''));
      for (const c of curses) { bindings.__b140id = c.instanceId; notes.push(...applyFx([{ kind: 'destroy', bind: '__b140id' }])); }
      delete bindings.__b140id;
      if (!curses.length) notes.push('No Curses are attached to you.');
      return true;
    }
    case 'b140B-shuffle-hand-card': {
      const me = playerOf(game, controllerId), id = [].concat(bindings[effect.bind] || []).find(x => typeof x === 'string');
      const i = me ? me.deck.hand.findIndex(c => c.instanceId === id) : -1;
      if (i < 0) { bindings.__notDone = true; notes.push('No card was shuffled into the library.'); return true; }
      const [card] = me.deck.hand.splice(i, 1);
      card.zone = 'library'; me.deck.remainingLibrary.push(card);
      notes.push(...applyFx([{ kind: 'shuffle' }]));
      bindings.__notDone = false;
      notes.push(`${me.displayName} shuffles a card from their hand into their library.`);
      return true;
    }
    default: return false;
  }
}
