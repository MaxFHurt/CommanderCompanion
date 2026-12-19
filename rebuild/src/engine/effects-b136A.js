// Phase 14 batch 26 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Discard two cards, then draw two cards. For each nonland card discarded this way, create a 1/1 red Elemental creature token." (Seasoned Pyromancer)
//    The count is read from this resolution's discard events (the "milled this way" reader with the verb swapped).
//  - "Detain each nonland permanent your opponents control with mana value 4 or less." (Lavinia of the Tenth)
//  - "Choose a creature card at random from target opponent's graveyard. Put that card onto the battlefield under your control." (Tariel)
//  - "You gain 3 life and that creature fights up to one target creature you don't control." (Tolsimir): that creature = the one that entered.
//  - "If a Pirate and a Vehicle attacked this combat, draw three cards, then discard two cards." (Fearless Swashbuckler): intervening if.
//  - "If SELF has one or more +1/+1 counters on it, you may remove all of them. If you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way." (Sarulf)
//  - "Until end of turn, gain control of target creature and it gains haste. Untap and goad that creature." (Besmirch; the older reading kept control for good)
//  - Mogg Infestation (two Goblins per creature destroyed, for that player); Retrofitted Transmogrant (return tapped with +1/+1 counters)
//  - Monkey Cage (sacrifice + X tokens, X = mana value of the creature that entered); Mortuary (that card on top of the library); Fruit of the First Tree (toughness as it died)
//  - 'Create a colorless artifact token named Land Mine with "...". Then flip a coin. If you lose the flip, this creature deals 2 damage to itself.' (Goblin Kaboomist)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower } from './combat.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const TYPES136 = new Set((CREATURE_TYPES || []).map(x => String(x).toLowerCase()));
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const typesOf = (game, card) => String(definitionFor(game, card)?.typeLine || '');

export function wholeB136A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  // Seasoned Pyromancer: only a "you" discard (with an optional draw) followed by "for each <kind> card discarded this way, create …".
  if (compileFn && (m = s.match(/^(discard (?:a|one|two|three|\d+) cards?(?:, then draw (?:a|one|two|three|\d+) cards?)?)\. for each ((?:non)?(?:creature|artifact|land|enchantment|instant|sorcery|planeswalker) card) discarded this way, (create .+?)\.?$/i))) {
    const first = compileFn(`${m[1]}.`, { sourceName });
    const tok = compileFn(`Mill three cards. For each ${m[2]} milled this way, ${m[3]}.`, { sourceName });
    if (!ok(first) || first.effects[0].kind !== 'discard' || first.effects[0].scope !== 'you' || first.effects.length > 2) return null;
    if (!ok(tok) || tok.requirements.length || tok.effects.length !== 2 || tok.effects[0].kind !== 'mill' || tok.effects[1].kind !== 'create-token') return null;
    const t = tok.effects[1];
    if (!t.amount || t.amount.kind !== 'b114-log' || t.amount.verb !== 'milled' || t.forPlayerBind || /^(?:target|each|opponent)/.test(String(t.scope || ''))) return null;
    return { effects: [...first.effects, { ...t, amount: { ...t.amount, verb: 'discarded' } }], requirements: first.requirements, unsupported: [], supported: true };
  }
  // Goblin Kaboomist: the quoted ability holds a full stop, so the sentences are read together.
  if (compileFn && (m = s.match(/^(create a colorless artifact token named [A-Z][A-Za-z ]+ with "[^"]+")\.? then (flip a coin\. if you lose the flip, this creature deals \d+ damage to itself)\.?$/i))) {
    const a = compileFn(`${m[1]}.`, { sourceName }), b = compileFn(`${m[2]}.`, { sourceName });
    if (!ok(a) || a.requirements.length || a.effects.length !== 1 || a.effects[0].kind !== 'create-token') return null;
    if (!ok(b) || b.requirements.length || b.effects.length !== 3 || b.effects[0].kind !== 'flip-coin' || b.effects[1].kind !== 'condition' || b.effects[1].won !== false || b.effects[2].kind !== 'damage' || b.effects[2].bind !== 'sourceId') return null;
    return { effects: [...a.effects, ...b.effects], requirements: [], unsupported: [], supported: true };
  }
  // Fearless Swashbuckler: "if a Pirate and a Vehicle attacked this combat" (intervening if: checked as the trigger would go on the stack).
  if (compileFn && (m = s.match(/^if an? ([A-Za-z]+) and an? ([A-Za-z]+) attacked this combat, (draw (?:a|one|two|three) cards?(?:, then discard (?:a|one|two|three) cards?)?)\.?$/i))) {
    const kinds = [m[1], m[2]].map(x => x.toLowerCase());
    if (!kinds.every(k => TYPES136.has(k) || k === 'vehicle')) return null;
    const body = compileFn(`${m[3]}.`, { sourceName });
    if (!ok(body) || body.effects[0].kind !== 'draw' || body.effects[0].scope !== 'you') return null;
    return { effects: [{ kind: 'condition', test: 'b136A-attacked-pair', kinds, iv: true, skip: body.effects.length }, ...body.effects], requirements: body.requirements, unsupported: [], supported: true };
  }
  // Tolsimir: "that creature" is the Wolf that entered (not Tolsimir); no second creature chosen means no fight.
  if (compileFn && (m = s.match(/^you gain (\d+|one|two|three|four|five) life and that creature fights up to one target creature you don'?t control\.?$/i))) {
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()];
    const r = compileFn('That creature fights up to one target creature you don\'t control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'fight' || !r.effects[0].optionalTarget || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional) return null;
    return { effects: [{ kind: 'life', scope: 'you', amount: n, deltaSign: 1 }, { ...r.effects[0], sourceBind: 'eventCard' }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Sarulf, Realm Eater: the +1/+1 counters on THIS creature, a yes/no choice, then the count removed sets the mana value limit.
  if ((m = s.match(/^if (this creature|[A-Z][\w'’-]*(?:,? [A-Za-z'’-]+)*) has one or more \+1\/\+1 counters on it, you may remove all of them\. if you do, exile each other nonland permanent with mana value less than or equal to the number of counters removed this way\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[1]) && m[1] !== full && m[1] !== short) return null;
    return { effects: [{ kind: 'condition', test: 'b136A-src-counters', counter: '+1/+1', iv: true, skip: 2 }, { kind: 'condition', test: 'chosen', bind: 'mayB136A0', skip: 1 }, { kind: 'b136A-remove-all-exile' }],
      requirements: [{ kind: 'yes-no', bind: 'mayB136A0', label: `Remove all +1/+1 counters from ${short || 'this creature'}? If you do, exile each other nonland permanent with that mana value or less.` }], unsupported: [], supported: true };
  }
  // Besmirch: gain control until end of turn, haste, untap, goad (the older single-sentence reading of "Until end of turn, gain control of … and it gains haste" kept the control for good).
  if (compileFn && (m = s.match(/^until end of turn, gain control of (target creature) and it gains haste\.(?: untap and goad that creature\.)?$/i))) {
    const r = compileFn('Gain control of target creature until end of turn. Untap that creature. It gains haste until end of turn.', { sourceName });
    const b = r.requirements?.[0]?.bind;
    if (!ok(r) || r.requirements.length !== 1 || r.effects.length !== 3 || r.effects[0].kind !== 'gain-control' || r.effects[0].untilEndOfTurn !== true || r.effects.some(e => e.bind !== b)) return null;
    return { effects: [...r.effects.filter(e => e.kind !== 'untap' || /untap/i.test(s)), ...(/goad/i.test(s) ? [{ kind: 'goad', bind: b }] : [])], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Mogg Infestation: the player's creatures are destroyed; that player gets two Goblins for each one that was destroyed.
  if (compileFn && (m = s.match(/^destroy all creatures target player controls\. for each creature that died this way, that player creates two (1\/1 red Goblin creature tokens?)\.?$/i))) {
    const r = compileFn('Destroy all creatures target player controls. That player creates a 1/1 red Goblin creature token for each creature destroyed this way.', { sourceName });
    if (!ok(r) || r.effects.length !== 2 || r.effects[0].kind !== 'zone-each' || r.effects[1].kind !== 'create-token' || r.effects[1].forPlayerBind !== r.requirements[0]?.bind || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], r.effects[1], { ...r.effects[1] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Retrofitted Transmogrant: back from the graveyard tapped, with counters.
  if ((m = s.match(/^return this card from your graveyard to the battlefield tapped with (a|one|two|three|\d+) (\+1\/\+1) counters? on it\.?$/i)))
    return { effects: [{ kind: 'b136A-return-self-counters', counter: m[2], amount: /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()] }], requirements: [], unsupported: [], supported: true };
  // Monkey Cage: "sacrifice this artifact and create X … tokens, where X is that creature's mana value" (the creature that entered).
  if (compileFn && (m = s.match(/^sacrifice this (artifact|enchantment) and (create) x ([^.]+? tokens?), where x is that creature'?s mana value\.?$/i))) {
    const tok = compileFn(`Create a ${m[3].replace(/\btokens\b/i, 'token')}.`, { sourceName });
    if (!ok(tok) || tok.requirements.length || tok.effects.length !== 1 || tok.effects[0].kind !== 'create-token' || tok.effects[0].forPlayerBind || Number(tok.effects[0].amount) !== 1) return null;
    return { effects: [{ kind: 'b136A-sac-tokens-event-mv', tokenFx: tok.effects[0] }], requirements: [], unsupported: [], supported: true };
  }
  // Mortuary: the creature card that was just put into your graveyard goes on top of your library instead of staying there.
  if (/^put that card on top of your library\.?$/i.test(s)) return { effects: [{ kind: 'b136A-event-to-top' }], requirements: [], unsupported: [], supported: true };
  // Fruit of the First Tree: the toughness the creature had as it died.
  if (/^you gain x life and draw x cards, where x is its toughness\.?$/i.test(s)) return { effects: [{ kind: 'b136A-gain-draw-last-toughness' }], requirements: [], unsupported: [], supported: true };
  // Mangara of Corondor: "Exile <its own name> and target permanent" (the short-name rewrite misses "… of Corondor").
  if (compileFn && (m = s.match(/^exile (.+?) and target permanent\.?$/i)) && sourceName && m[1].toLowerCase() === String(sourceName).toLowerCase()) {
    const r = compileFn('Exile this creature and target permanent.', { sourceName });
    if (ok(r) && r.effects.length === 2 && r.requirements.length === 1 && r.effects.some(e => e.kind === 'exile' && e.bind === 'sourceId')) return { effects: r.effects, requirements: r.requirements, unsupported: [], supported: true };
    return null;
  }
  // Bearer of the Heavens: the same delayed trigger as "At the beginning of the next end step, destroy all permanents."
  if (compileFn && /^destroy all permanents at the beginning of the next end step\.?$/i.test(s)) {
    const r = compileFn('At the beginning of the next end step, destroy all permanents.', { sourceName });
    return ok(r) && r.effects.length === 1 && r.effects[0].kind === 'delay' ? r : null;
  }
  // Godsire: the engine reads "red, green, and white Beast" as a type line of "red, green, Beast": build the colours by hand.
  if (compileFn && (m = s.match(/^create an? (\d+)\/(\d+) beast creature token that'?s red, green, and white\.?$/i))) {
    const r = compileFn(`Create a ${m[1]}/${m[2]} red Beast creature token.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [{ ...r.effects[0], colors: ['R', 'G', 'W'], typeLine: 'Token Creature — Beast' }], requirements: [], unsupported: [], supported: true };
  }
  // Decimator Web: one target opponent for all three results, in order.
  if (compileFn && /^target opponent loses 2 life, gets a poison counter, then mills six cards\.?$/i.test(s)) {
    const a = compileFn('Target opponent loses 2 life.', { sourceName }), b = compileFn('Target opponent gets a poison counter.', { sourceName }), c = compileFn('Target opponent mills six cards.', { sourceName });
    if (![a, b, c].every(ok) || [a, b, c].some(x => x.effects.length !== 1 || x.requirements.length !== 1 || x.requirements[0].bind !== 'player0' || x.effects[0].bind !== 'player0' && x.effects[0].playerBind !== 'player0')) return null;
    return { effects: [a.effects[0], b.effects[0], c.effects[0]], requirements: a.requirements, unsupported: [], supported: true };
  }
  // Flying Crane Technique: "They" are the creatures just untapped (all creatures you control).
  if (compileFn && /^untap all creatures you control\. they gain flying and double strike until end of turn\.?$/i.test(s)) {
    const r = compileFn('Untap all creatures you control. Creatures you control gain flying and double strike until end of turn.', { sourceName });
    return ok(r) && r.effects.length === 3 && !r.requirements.length ? r : null;
  }
  // Might of the Nephilim: +2/+2 for each colour the target has (counted as it resolves).
  if (compileFn && /^target creature gets \+2\/\+2 until end of turn for each of its colors\.?$/i.test(s)) {
    const r = compileFn('Target creature gets +2/+2 until end of turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'pump' || r.requirements.length !== 1) return null;
    return { effects: [{ kind: 'b136A-pump-per-color', pumpFx: r.effects[0] }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Kratos, Stoic Father: as many +1/+1 counters as experience counters.
  if (compileFn && /^put a number of \+1\/\+1 counters on target creature equal to the number of experience counters you have\.?$/i.test(s)) {
    const r = compileFn('Put three +1/+1 counters on target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1) return null;
    return { effects: [{ ...r.effects[0], amount: { kind: 'b101-player-counter', counter: 'experience' } }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Duggan: twice its power (read as it resolves) to another target creature.
  if (compileFn && (m = s.match(/^(this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) deals damage equal to twice its power to another target creature\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim().split(' ')[0];
    if (!/^this creature$/i.test(m[1]) && m[1] !== full && m[1] !== short) return null;
    const r = compileFn('This creature deals 2 damage to another target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.requirements.length !== 1 || !r.requirements[0].notSource) return null;
    return { effects: [{ kind: 'b136A-damage-twice-power', bind: r.effects[0].bind, sourceName }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Enslave: the enchanted creature is the damage source and its OWNER (not its controller) takes it.
  if ((m = s.match(/^enchanted creature deals (a|one|two|three|\d+) damage to its owner\.?$/i)))
    return { effects: [{ kind: 'b136A-attached-damage-owner', amount: /^\d+$/.test(m[1]) ? Number(m[1]) : NUM[m[1].toLowerCase()], sourceName }], requirements: [], unsupported: [], supported: true };
  // Barren Glory: win only if this is the only permanent you control and your hand is empty (intervening if).
  if (compileFn && (m = s.match(/^if you control no permanents other than (this enchantment|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) and have no cards in hand, you win the game\.?$/i)) && (/^this enchantment$/i.test(m[1]) || m[1] === sourceName)) {
    const r = compileFn('You win the game.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'game-result' || r.effects[0].win !== true) return null;
    return { effects: [{ kind: 'condition', test: 'b136A-only-permanent', iv: true, skip: 1 }, r.effects[0]], requirements: [], unsupported: [], supported: true };
  }
  // Korvold, Gleeful Glutton: X counters on itself and X cards, X = permanent types among cards in your graveyard.
  if ((m = s.match(/^put x \+1\/\+1 counters on (this creature|[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*) and draw x cards, where x is the number of permanent types among cards in your graveyard\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!/^this creature$/i.test(m[1]) && m[1] !== full && m[1] !== short) return null;
    return { effects: [{ kind: 'b136A-counters-draw-permtypes' }], requirements: [], unsupported: [], supported: true };
  }
  // Tariel: a random creature card from the chosen opponent's graveyard, under your control.
  if ((m = s.match(/^choose a creature card at random from target opponent'?s graveyard\. put that card onto the battlefield under your control\.?$/i)))
    return { effects: [{ kind: 'b136A-steal-random', playerBind: 'player0' }], requirements: [{ kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }], unsupported: [], supported: true };
  // Lavinia of the Tenth: every matching permanent (no choice).
  if ((m = s.match(/^detain each (nonland permanent|creature) your opponents control(?: with mana value (\d+) or less)?\.?$/i)))
    return { effects: [{ kind: 'b136A-detain-each', what: m[1].toLowerCase() === 'creature' ? 'creature' : 'nonland', maxMv: m[2] == null ? null : Number(m[2]) }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function applyB136A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b136A-steal-random': {
      const owner = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
      if (!owner) { notes.push('No opponent was chosen.'); return true; }
      const pool = (owner.deck?.graveyard || []).filter(c => /\bCreature\b/.test(typesOf(game, c).split('—')[0]));
      if (!pool.length) { notes.push(`${owner.displayName} has no creature card in the graveyard.`); return true; }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      notes.push(`${definitionFor(game, pick)?.name || 'A creature card'} is chosen at random.`);
      moveCard(game, pick.instanceId, 'battlefield', { controllerId, onEvent: emit });
      bindings.lastMoved = [pick.instanceId];
      return true;
    }
    case 'b136A-detain-each': {
      let n = 0;
      for (const p of game.players || []) {
        if (p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          const def = definitionFor(game, c), tl = String(def?.typeLine || '').split('—')[0];
          if (effect.what === 'creature' ? !/\bCreature\b/.test(tl) : /\bLand\b/.test(tl)) continue;
          if (effect.maxMv != null && Number(def?.manaValue ?? def?.cmc ?? 0) > effect.maxMv) continue;
          const expires = `turn-start:${controllerId}`;
          c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-attack-or-block', expires }, { kind: 'detained', expires }];
          n++;
        }
      }
      notes.push(`${n} permanent${n === 1 ? ' is' : 's are'} detained until your next turn.`);
      return true;
    }
    case 'b136A-sac-tokens-event-mv': {
      const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
      const n = hit ? Math.max(0, Number(definitionFor(game, hit.card)?.manaValue ?? definitionFor(game, hit.card)?.cmc ?? 0)) : 0;
      const me = locateCardInGame(game, bindings.sourceId);
      if (me && me.zone === 'battlefield') notes.push(...applyFx([{ kind: 'sacrifice', bind: 'sourceId' }]));
      if (n > 0) notes.push(...applyFx([{ ...effect.tokenFx, amount: n }]));
      else notes.push('That creature has mana value 0, so no tokens are created.');
      return true;
    }
    case 'b136A-event-to-top': {
      const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
      if (!hit || hit.zone !== 'graveyard') { notes.push('That card is no longer in the graveyard.'); return true; }
      moveCard(game, hit.card.instanceId, 'library', { position: 'top', onEvent: emit });
      notes.push(`${definitionFor(game, hit.card)?.name || 'The card'} goes on top of its owner's library.`);
      return true;
    }
    case 'b136A-gain-draw-last-toughness': {
      const n = Number(bindings.eventLast?.toughness);
      if (!Number.isFinite(n)) { notes.push('The creature\u2019s toughness as it died is not known.'); return true; }
      notes.push(...applyFx([{ kind: 'life', scope: 'you', amount: Math.max(0, n), deltaSign: 1 }, { kind: 'draw', scope: 'you', amount: Math.max(0, n) }]));
      return true;
    }
    case 'b136A-pump-per-color': {
      const hit = locateCardInGame(game, bindings[effect.pumpFx.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('The target is no longer on the battlefield.'); return true; }
      const n = 2 * (definitionFor(game, hit.card)?.colors || []).length;
      notes.push(...applyFx([{ ...effect.pumpFx, power: n, toughness: n }]));
      return true;
    }
    case 'b136A-damage-twice-power': {
      const me = locateCardInGame(game, bindings.sourceId);
      if (!me || me.zone !== 'battlefield') { notes.push('The source is no longer on the battlefield, so it deals no damage.'); return true; }
      const n = Math.max(0, 2 * effectivePower(me.card, definitionFor(game, me.card), game));
      notes.push(...applyFx([{ kind: 'damage', amount: n, bind: effect.bind, sourceName: effect.sourceName }]));
      return true;
    }
    case 'b136A-attached-damage-owner': {
      const me = locateCardInGame(game, bindings.sourceId), host = me?.card?.attachedTo ? locateCardInGame(game, me.card.attachedTo) : null;
      if (!host || host.zone !== 'battlefield') { notes.push('It is not attached to a creature, so nothing is dealt.'); return true; }
      bindings.b136Owner = host.card.ownerId;
      notes.push(...applyFx([{ kind: 'damage', amount: effect.amount, bind: 'b136Owner', sourceName: definitionFor(game, host.card)?.name || effect.sourceName }]));
      return true;
    }
    case 'b136A-counters-draw-permtypes': {
      const me = (game.players || []).find(p => p.playerId === controllerId), types = new Set();
      for (const c of me?.deck?.graveyard || []) for (const w of String(definitionFor(game, c)?.typeLine || '').split('—')[0].split(/\s+/)) if (['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'].includes(w)) types.add(w);
      const n = types.size;
      if (n > 0) {
        const src = locateCardInGame(game, bindings.sourceId);
        if (src && src.zone === 'battlefield') notes.push(...applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]));
        notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: n }]));
      } else notes.push('There are no permanent types in the graveyard.');
      return true;
    }
    case 'b136A-return-self-counters': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'graveyard') { notes.push('This card is no longer in the graveyard.'); return true; }
      const moved = moveCard(game, hit.card.instanceId, 'battlefield', { controllerId, tapped: true, onEvent: emit });
      moved.card.tapped = true;
      moved.card.counters = { ...(moved.card.counters || {}), [effect.counter]: Number(moved.card.counters?.[effect.counter] || 0) + effect.amount };
      notes.push(`${definitionFor(game, moved.card)?.name || 'It'} returns to the battlefield tapped with ${effect.amount} ${effect.counter} counters.`);
      return true;
    }
    case 'b136A-remove-all-exile': {
      const me = locateCardInGame(game, bindings.sourceId), n = me && me.zone === 'battlefield' ? Number(me.card.counters?.['+1/+1'] || 0) : 0;
      if (!n) { notes.push('There are no +1/+1 counters to remove.'); return true; }
      delete me.card.counters['+1/+1'];
      notes.push(`${n} +1/+1 counter${n === 1 ? ' is' : 's are'} removed.`);
      const ids = [];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const def = definitionFor(game, c);
        if (c.instanceId === bindings.sourceId || /\bLand\b/.test(String(def?.typeLine || '').split('—')[0])) continue;
        if (Number(def?.manaValue ?? def?.cmc ?? 0) <= n) ids.push(c.instanceId);
      }
      for (const id of ids) moveCard(game, id, 'exile', { onEvent: emit });
      notes.push(`${ids.length} permanent${ids.length === 1 ? ' is' : 's are'} exiled.`);
      return true;
    }
    default: return false;
  }
}

export function conditionHoldsB136A(game, controllerId, effect, bindings) {
  if (effect.test === 'b136A-src-counters') { const c = locateCardInGame(game, bindings.sourceId); return !!c && c.zone === 'battlefield' && Number(c.card.counters?.[effect.counter] || 0) > 0; }
  if (effect.test === 'b136A-only-permanent') { const me = (game.players || []).find(p => p.playerId === controllerId); return !!me && !(me.deck?.hand || []).length && (me.deck?.battlefield || []).every(c => c.instanceId === bindings.sourceId); }
  if (effect.test !== 'b136A-attacked-pair') return undefined;
  const mine = (game.combatState?.attackers || []).filter(a => a.playerId === controllerId).map(a => locateCardInGame(game, a.instanceId)).filter(Boolean);
  return effect.kinds.every(k => mine.some(h => new RegExp(`\\b${k}\\b`, 'i').test(typesOf(game, h.card))));
}
