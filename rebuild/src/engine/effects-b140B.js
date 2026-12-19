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
//  - Kalitas, Bloodchief of Ghet ("If that creature dies this way, create a black Vampire token with that creature's power and toughness")
//  - Evolved Sleeper (the conditional "If this creature is a Cleric/Phyrexian, …" abilities)
//  - Black Panther, Most Dangerous ("he deals that much damage to any other target")
//  - Ian the Reckless ("If it's modified, you may have it deal damage equal to its power to you and any target")
//  - Boneyard Desecrator ("If an outlaw was sacrificed this way, create a Treasure token")
//  - Contested Game Ball ("the attacking player gains control of this artifact and untaps it"), Namor ("other creatures you control attacking that player get +2/+0")
//  - First Responder ("return another creature you control to its owner's hand, then put a number of +1/+1 counters equal to that creature's power on SELF")
//  - Lat-Nam's Legacy ("Shuffle a card from your hand into your library. If you do, draw two cards at the beginning of the next turn's upkeep.")
import { effectivePower, effectiveToughness } from './combat.js';
import { definitionFor, locateCardInGame, cardMatchesFilter, setTapped } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isSelfName = (name, sourceName) => { const full = String(sourceName || ''), short = full.split(',')[0].trim(); return !!name && (/^this (?:creature|permanent|artifact|enchantment|spell|card)$/i.test(name) || name === full || name === short); };
const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUMS[String(w).toLowerCase()] ?? null);

export function wholeB140B(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Boneyard Desecrator: outlaws are Assassins, Mercenaries, Pirates, Rogues and Warlocks; read by the ordinary "the sacrificed creature was a …" test.
  if (compileFn && /\bif an outlaw was sacrificed (?:this way|as a cost),/i.test(s)) {
    const r = compileFn(s.replace(/\b([Ii])f an outlaw was sacrificed (?:this way|as a cost),/, '$1f the sacrificed creature was an Assassin or Mercenary or Pirate or Rogue or Warlock,'), { sourceName });
    return ok(r) && r.effects.some(e => e.test === 'b114-sacrificed-is') ? r : null;
  }
  // Contested Game Ball: "the attacking player" is the controller of the creature that dealt the combat damage to you.
  if (/^the attacking player gains control of this (?:artifact|permanent) and untaps it\.?$/i.test(s))
    return { effects: [{ kind: 'b139B-give-self', who: 'eventController' }, { kind: 'untap', bind: 'sourceId' }], requirements: [], unsupported: [], supported: true };
  // Namor: the other creatures you control that are attacking the player Namor attacked (not that player's planeswalkers).
  if ((m = s.match(/^other creatures you control attacking that player get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i)))
    return { effects: [{ kind: 'b140B-pump-attackers', power: Number(m[1]), toughness: Number(m[2]) }], requirements: [], unsupported: [], supported: true };
  // First Responder: the creature's power as it was on the battlefield, counters only if it really left (the optional "you may" is the trigger's own).
  if (compileFn && (m = s.match(/^return another creature you control to its owner'?s hand, then put a number of \+1\/\+1 counters equal to that creature'?s power on (this creature|[A-Z][\w'’ ,-]*?)\.?$/i)) && isSelfName(m[1], sourceName)) {
    const r = compileFn('Return another creature you control to its owner\'s hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'choose-permanent') return null;
    return { effects: [{ kind: 'b140B-bounce-power-counters', bind: r.effects[0].bind, bounce: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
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
  // Kalitas: the creature's power and toughness as it was (read before the destroy); the token only if it actually died (not exiled, not saved).
  if (compileFn && (m = s.match(/^[Dd]estroy target creature\. [Ii]f that creature dies this way, [Cc]reate an? ((?:[a-z]+ )+[A-Z][a-z]+ creature) token\. [Ii]ts power is equal to that creature'?s power and its toughness is equal to that creature'?s toughness\.?$/))) {
    const d = compileFn('Destroy target creature.', { sourceName }), tk = compileFn(`Create a 1/1 ${m[1]} token.`, { sourceName });
    if (!ok(d) || !ok(tk) || d.effects.length !== 1 || d.effects[0].kind !== 'destroy' || d.requirements.length !== 1 || tk.effects.length !== 1 || tk.effects[0].kind !== 'create-token' || tk.effects[0].amount !== 1) return null;
    return { effects: [{ kind: 'b140B-destroy-copy-pt', bind: d.effects[0].bind, destroy: d.effects[0], token: tk.effects[0] }], requirements: d.requirements, unsupported: [], supported: true };
  }
  // Evolved Sleeper: "If this creature is a Cleric, put a deathtouch counter on it and it becomes a Phyrexian Human Cleric with base power and toughness 3/3."
  if (compileFn && (m = s.match(/^[Ii]f this creature is an? ([A-Z][a-z]+), put an? ([a-z ]+) counter on it and it becomes an? ([A-Z][A-Za-z ]+) with base power and toughness (\d+)\/(\d+)\.?$/))) {
    const c = compileFn(`If this creature is a ${m[1]}, draw a card.`, { sourceName }), k = compileFn(`Put a ${m[2]} counter on this creature.`, { sourceName }), b = compileFn(`This creature becomes a ${m[3]} with base power and toughness ${m[4]}/${m[5]}.`, { sourceName });
    if (!ok(c) || c.effects[0]?.kind !== 'condition' || c.effects.length !== 2 || !ok(k) || k.effects.length !== 1 || k.effects[0].bind !== 'sourceId' || !ok(b) || b.effects.length !== 1 || b.effects[0].kind !== 'animate' || b.effects[0].bind !== 'sourceId' || k.requirements.length || b.requirements.length) return null;
    return { effects: [{ ...c.effects[0], skip: 2 }, k.effects[0], b.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Evolved Sleeper: "If this creature is a Phyrexian, put a +1/+1 counter on it, then you draw a card and you lose 1 life."
  if (compileFn && (m = s.match(/^[Ii]f this creature is an? ([A-Z][a-z]+), put a \+1\/\+1 counter on it, then you draw a card and you lose (\w+) life\.?$/)) && num(m[2]) !== null) {
    const c = compileFn(`If this creature is a ${m[1]}, draw a card.`, { sourceName }), k = compileFn('Put a +1/+1 counter on this creature.', { sourceName }), l = compileFn(`You lose ${m[2]} life.`, { sourceName });
    if (!ok(c) || c.effects[0]?.kind !== 'condition' || c.effects.length !== 2 || c.effects[1].kind !== 'draw' || !ok(k) || k.effects.length !== 1 || k.effects[0].bind !== 'sourceId' || !ok(l) || l.effects.length !== 1 || l.effects[0].kind !== 'life') return null;
    return { effects: [{ ...c.effects[0], skip: 3 }, k.effects[0], c.effects[1], l.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Black Panther: the damage this creature was just dealt (eventAmount) goes to any target but itself.
  if (compileFn && (m = s.match(/^(he|she|this creature|[A-Z][\w'’ ,-]*?) deals that much damage to any other target\.?$/i)) && (/^(?:he|she)$/i.test(m[1]) || isSelfName(m[1], sourceName))) {
    const r = compileFn('This creature deals 1 damage to any other target.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'b115B-damage-other' || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'binding', bind: 'eventAmount' } }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Ian the Reckless: a modified creature has a counter, Equipment, or an Aura you control on it.
  if (compileFn && /^if it'?s modified, you may have it deal damage equal to its power to you and any target\.?$/i.test(s)) {
    const r = compileFn('This creature deals 1 damage to any target.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'condition', test: 'b140B-source-modified', iv: true, skip: 1 }, { kind: 'b140B-deal-power-you-and', bind: r.effects[0].bind, mayBind: 'b140Bmay', sourceName }],
      requirements: [...r.requirements, { kind: 'yes-no', bind: 'b140Bmay', label: 'Have it deal damage equal to its power to you and the target?' }], unsupported: [], supported: true };
  }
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
  if (effect.test === 'b140B-source-modified') {
    const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
    if (!hit || hit.zone !== 'battlefield') return false;
    const mine = hit.card.controllerId || hit.player.playerId;
    if (Object.values(hit.card.counters || {}).some(n => Number(n) > 0)) return true;
    return (game.players || []).some(p => (p.deck.battlefield || []).some(c => c.attachedTo === hit.card.instanceId && (/\bEquipment\b/.test(definitionFor(game, c)?.typeLine || '') || (/\bAura\b/.test(definitionFor(game, c)?.typeLine || '') && (c.controllerId || p.playerId) === mine))));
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
    case 'b140B-destroy-copy-pt': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is gone, so nothing is destroyed.'); return true; }
      const d = definitionFor(game, hit.card), power = effectivePower(hit.card, d, game), toughness = effectiveToughness(hit.card, d, game);
      notes.push(...applyFx([effect.destroy]));
      const now = locateCardInGame(game, id);
      if (now && now.zone !== 'graveyard') { notes.push('It did not die, so no token is made.'); return true; }
      notes.push(...applyFx([{ ...effect.token, power, toughness }]));
      return true;
    }
    case 'b140B-deal-power-you-and': {
      const yes = [true, 'yes', 'true'].includes(bindings[effect.mayBind]);
      const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (!yes || !hit || hit.zone !== 'battlefield') { notes.push('No damage is dealt.'); return true; }
      const n = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
      bindings.__b140me = controllerId;
      notes.push(...applyFx([{ kind: 'damage', amount: n, bind: '__b140me', sourceName: effect.sourceName }, { kind: 'damage', amount: n, bind: effect.bind, sourceName: effect.sourceName }]));
      delete bindings.__b140me;
      return true;
    }
    case 'b140B-pump-attackers': {
      const who = bindings.defendingPlayer;
      const ids = (game.combatState?.attackers || []).filter(a => who && a.defenderId === who && a.playerId === controllerId && a.instanceId !== bindings.sourceId).map(a => a.instanceId);
      for (const id of ids) { bindings.__b140id = id; notes.push(...applyFx([{ kind: 'pump', bind: '__b140id', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }])); }
      delete bindings.__b140id;
      if (!ids.length) notes.push('No other creatures are attacking that player.');
      return true;
    }
    case 'b140B-bounce-power-counters': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is no creature to return.'); return true; }
      const power = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
      notes.push(...applyFx([effect.bounce]));
      const now = locateCardInGame(game, id);
      if (now && now.zone === 'battlefield') { notes.push('It was not returned, so no counters are put on this creature.'); return true; }
      if (power) notes.push(...applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: power }]));
      return true;
    }
    default: return false;
  }
}
