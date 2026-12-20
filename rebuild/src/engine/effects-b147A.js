// Phase 14 batch 37 (agent A): popular by-hand cards, in EDHREC order. All code here; effects.js has only hook lines.
//  - "it / this creature deals N damage to each creature [without flying] defending player controls" (Scalding Salamander, Gouged Zealot)
//  - "defending player discards all the cards in their hand, then draws that many cards" (Robber Fly)
//  - "This creature gets +3/+3 and becomes a Bear Berserker until end of turn" (Ursine Champion): the creature types are replaced
//  - "Each creature without flanking blocking this creature gets -1/-1 until end of turn" (Knight of Valor)
//  - "Target creature can't be blocked this turn except by Walls" (Joven's Tools)
//  - "Target player loses 1 life and reveals their hand" (Thoughtcutter Agent)
//  - "This creature gains / loses flying" with no duration (Mist Dragon): lasts as long as it is on the battlefield
//  - "Destroy all enchantments of the color of your choice" (Root Greevil); "Untap all creatures of the creature type of your choice" (Riptide Chronologist)
//  - "If the top card of target player's graveyard is a creature card, put that card on top of that player's library" (Guiding Spirit)
//  - "Sacrifice this creature unless you mill two cards" (Deep Spawn)
//  - "Destroy this creature unless you pay {cost}. If this creature is destroyed this way, it deals 7 damage to you." (Cosmic Horror)
//  - "Defending player may pay {4}. If that player doesn't, this creature can't be blocked this turn." (Shrouded Serpent)
//  - "Destroy target creature an opponent controls. Each other creature that player controls gets -2/-0 until end of turn." (Public Execution)
//  - "At end of combat, tap all creatures that blocked this creature this turn. They don't untap …" (Joven's Ferrets)
//  - "Reveal the top card of your library. If it has the same name as a card in your graveyard, put it into your graveyard. Otherwise, draw a card." (Candles of Leng)
//  - "Destroy target creature. If a white creature dies this way, SELF deals damage to that creature's controller equal to the creature's power." (Cinder Cloud)
//  - "Target player sacrifices an artifact or creature of their choice. SELF deals damage to that player equal to that permanent's mana value." (Hit // Run)
//  - "Reveal the top three cards … put one of them into your hand. You gain life equal to that card's mana value. Put all other cards … into your graveyard." (Reviving Vapors)
//  - "You may have it deal 2 damage to another creature you control. If you do, draw a card." (Wicked Guardian)
//  - "Discard any number of creature cards. For each card discarded this way, put two +1/+1 counters on this creature." (Mind Maggots)
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { effectivePower, cardHasKeyword } from './combat.js';
import { blockersOfB114 } from './effects-b114.js';
import { CREATURE_TYPES } from '../data/creature-types.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const KW = 'flying|reach|first strike|double strike|deathtouch|lifelink|menace|trample|vigilance|haste|flanking|shadow|horsemanship';
const typeLineOf = (game, c) => String(definitionFor(game, c)?.typeLine || '');
const ctrlOf = (c, p) => c.controllerId || p?.playerId;

export const QUICK_B147A = new RegExp('^(?:'
  + `(?:it|this creature) deals (?:one|two|three|four|five|six|\\d+) damage to each creature (?:(?:without|with) (?:${KW}) )?defending player controls`
  + '|defending player discards all the cards in their hand, then draws that many cards'
  + `|this creature gets [+-]\\d+\\/[+-]\\d+ and becomes an? [A-Za-z]+(?: [A-Za-z]+)? until end of turn`
  + `|each creature (?:without|with) (?:${KW}) blocking (?:it|this creature) gets [+-]\\d+\\/[+-]\\d+ until end of turn`
  + "|target creature can't be blocked this turn except by [a-z]+s"
  + '|target player loses \\d+ life and reveals their hand'
  + `|this creature (?:gains|loses) (?:${KW})`
  + '|destroy all enchantments of the color of your choice'
  + '|untap all creatures of the creature type of your choice'
  + "|if the top card of target player's graveyard is a creature card, put that card on top of that player's library"
  + '|sacrifice this creature unless you mill (?:one|two|three|four|five|\\d+) cards?'
  + ')$', 'i');

export function compileB147A(c, reqCount = 0, sourceName = 'This card', compileFn) {
  const t = clean(c);
  let m;
  // Scalding Salamander / Gouged Zealot: the creatures of the player this creature is attacking (the older reader has "it deals N damage to each creature defending player controls")
  if ((m = t.match(new RegExp(`^(?:it|this creature) deals (one|two|three|four|five|six|\\d+) damage to each creature (?:(without|with) (${KW}) )?defending player controls$`, 'i'))) && num(m[1]) != null) {
    const filter = m[2] ? `creature|${/^without$/i.test(m[2]) ? 'nokeyword' : 'keyword'}:${m[3].toLowerCase()}` : 'creature';
    return { effects: [{ kind: 'damage-each', amount: num(m[1]), creatures: 'bound', creaturesBind: 'defendingPlayer', filter, sourceName }], requirements: [] };
  }
  // Robber Fly: "defending player" is the player the blocked creature is attacking
  if (/^defending player discards all the cards in their hand, then draws that many cards$/i.test(t))
    return { effects: [{ kind: 'b147A-defender' }, { kind: 'discard-hand', scope: 'you', bind: 'b147Adef' }, { kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'thatMany' }, bind: 'b147Adef' }], requirements: [] };
  // Ursine Champion: "becomes a Bear Berserker" replaces the creature types for the turn
  if ((m = t.match(/^this creature gets ([+-]\d+)\/([+-]\d+) and becomes an? ([A-Za-z]+(?: [A-Za-z]+)?) until end of turn$/i))) {
    const subs = m[3].split(' ').map(w => w[0].toUpperCase() + w.slice(1).toLowerCase());
    if (!subs.every(s => CREATURE_TYPES.includes(s))) return null;
    return { effects: [{ kind: 'pump', bind: 'sourceId', power: Number(m[1]), toughness: Number(m[2]), expires: 'cleanup' },
      { kind: 'animate', bind: 'sourceId', power: null, toughness: null, addTypes: [], subtypes: subs, replaceSubtypes: true, keywords: [], colors: null, expires: 'cleanup' }], requirements: [] };
  }
  // Knight of Valor
  if ((m = t.match(new RegExp(`^each creature (without|with) (${KW}) blocking (?:it|this creature) gets ([+-]\\d+)\\/([+-]\\d+) until end of turn$`, 'i'))))
    return { effects: [{ kind: 'b147A-blockers-pump', power: Number(m[3]), toughness: Number(m[4]), keyword: m[2].toLowerCase(), without: /^without$/i.test(m[1]) }], requirements: [] };
  // Joven's Tools: the older reader (effects-b135B.js) has "another target creature you control … except by <Type>s"
  if (compileFn && (m = t.match(/^target creature can't be blocked this turn except by ([a-z]+)s$/i)) && CREATURE_TYPES.includes(m[1] = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase())) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = `target${reqCount}`;
    return { effects: [{ kind: 'b135B-except-subtype', bind, subtype: m[1] }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Thoughtcutter Agent: one player target, both things happen to that player
  if (compileFn && (m = t.match(/^target player loses (\d+) life and reveals their hand$/i))) {
    const r = compileFn(`Target player loses ${m[1]} life.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'life' || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
    const bind = `player${reqCount}`;
    return { effects: [{ ...r.effects[0], bind }, { kind: 'reveal-hand', playerBind: bind, scope: null }], requirements: [{ ...r.requirements[0], bind }] };
  }
  // Mist Dragon: "{0}: This creature gains flying." lasts indefinitely
  if ((m = t.match(new RegExp(`^this creature (gains|loses) (${KW})$`, 'i'))))
    return { effects: [{ kind: 'b147A-keyword-forever', bind: 'sourceId', keyword: m[2].toLowerCase(), enabled: /^gains$/i.test(m[1]) }], requirements: [] };
  // Root Greevil
  if (/^destroy all enchantments of the color of your choice$/i.test(t)) {
    const bind = `color${reqCount}`;
    return { effects: [{ kind: 'b147A-color-sweep', colorBind: bind }], requirements: [{ kind: 'color', bind, includeColorless: false, label: 'Choose a color' }] };
  }
  // Riptide Chronologist
  if (/^untap all creatures of the creature type of your choice$/i.test(t)) {
    const bind = `creatureType${reqCount}`;
    return { effects: [{ kind: 'b147A-untap-type', bind }], requirements: [{ kind: 'creature-type-choice', bind, label: 'Choose a creature type' }] };
  }
  // Guiding Spirit
  if (/^if the top card of target player's graveyard is a creature card, put that card on top of that player's library$/i.test(t)) {
    const bind = `player${reqCount}`;
    return { effects: [{ kind: 'b147A-gy-top-to-library', playerBind: bind }], requirements: [{ kind: 'player', bind, scope: 'player', label: 'Target player' }] };
  }
  // Deep Spawn: the cost is milling (Echo's "do it or sacrifice" pair: asked as the upkeep trigger resolves)
  if ((m = t.match(/^sacrifice this creature unless you mill (one|two|three|four|five|\d+) cards?$/i)) && num(m[1]) != null) {
    const n = num(m[1]);
    return { effects: [{ kind: 'may-pay', cost: '', lifeCost: 0, skip: 1, invert: true, doText: `mill ${m[1].toLowerCase()} card${n === 1 ? '' : 's'}`, doLabel: `Mill ${m[1].toLowerCase()} card${n === 1 ? '' : 's'}`, doEffects: [{ kind: 'mill', scope: 'you', amount: n }], doReqs: [] },
      { kind: 'sacrifice', bind: 'sourceId' }], requirements: [] };
  }
  return null;
}

/** Several sentences read as one. Returns {part, consumed} or null. */
export function compileSeqB147A(clauses, i, parts = [], sourceName = 'This card', compileFn) {
  const a = clean(clauses[i]), b = clean(clauses[i + 1] || ''), c3 = clean(clauses[i + 2] || '');
  let m, m2;
  const part = (effects, requirements, consumed) => ({ part: { effects, requirements, unsupported: [] }, consumed });
  const selfName = s => { const x = String(s || '').trim().toLowerCase(); return /^(?:this (?:spell|creature|permanent|artifact|enchantment|card)|it)$/.test(x) || String(sourceName || '').toLowerCase().split(/\s*\/\/\s*|,/).map(y => y.trim()).includes(x); };
  // Robber Fly: "defending player" is the player the blocked creature is attacking
  if (/^defending player discards all the cards in their hand, then draws that many cards$/i.test(a))
    return part([{ kind: 'b147A-defender' }, { kind: 'discard-hand', scope: 'you', bind: 'b147Adef' }, { kind: 'draw', scope: 'you', amount: { kind: 'binding', bind: 'thatMany' }, bind: 'b147Adef' }], [], 1);
  // Cosmic Horror
  if ((m = a.match(/^destroy this creature unless you pay ((?:\{[^}]+\})+)$/i)) && (m2 = b.match(/^if this creature is destroyed this way, it deals (\w+) damage to you$/i)) && num(m2[1]) != null)
    return part([{ kind: 'may-pay', cost: m[1], lifeCost: 0, skip: 1, invert: true }, { kind: 'b147A-destroy-self-damage', amount: num(m2[1]) }], [], 2);
  // Shrouded Serpent: the defending player decides (ops.js asks the payer named by payerBind)
  if (compileFn && (m = a.match(/^defending player may pay \{(\d+)\}$/i)) && (m2 = b.match(/^if that player doesn'?t, (.+)$/i))) {
    const r = compileFn(`${m2[1][0].toUpperCase()}${m2[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.requirements.length || r.effects.length !== 1 || r.effects[0].kind !== 'combat-restriction') return null;
    return part([{ kind: 'unless-pays', cost: `{${m[1]}}`, payerBind: 'defendingPlayer', skip: 1 }, ...r.effects], [], 2);
  }
  // Public Execution
  if (compileFn && /^destroy target creature an opponent controls$/i.test(a) && (m = b.match(/^each other creature that player controls gets ([+-]\d+)\/([+-]?0|\+\d+) until end of turn$/i))) {
    const r = compileFn('Destroy target creature an opponent controls.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const bind = r.effects[0].bind;
    return part([{ kind: 'remember-controller', bind, as: 'b147Actrl' }, r.effects[0], { kind: 'b147A-pump-controllers-others', ctrlBind: 'b147Actrl', exceptBind: bind, power: Number(m[1]), toughness: Number(m[2]) }], r.requirements, 2);
  }
  // Joven's Ferrets
  if (/^tap all creatures that blocked this creature this turn$/i.test(a) && /^they don'?t untap during their controller'?s next untap step$/i.test(b))
    return part([{ kind: 'b147A-tap-blockers-stay' }], [], 2);
  // Candles of Leng
  if (/^reveal the top card of your library$/i.test(a) && /^if it has the same name as a card in your graveyard, put it into your graveyard$/i.test(b) && /^otherwise, draw a card$/i.test(c3))
    return part([{ kind: 'b147A-candles' }], [], 3);
  // Cinder Cloud
  if (compileFn && /^destroy target creature$/i.test(a) && (m = b.match(/^if a white creature dies this way, (.+?) deals damage to that creature'?s controller equal to the creature'?s power$/i)) && selfName(m[1])) {
    const r = compileFn('Destroy target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'destroy' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return part([{ kind: 'b147A-destroy-white-punish', bind: r.effects[0].bind, sourceName }], r.requirements, 2);
  }
  // Hit // Run
  if (compileFn && /^target player sacrifices an artifact or creature of their choice$/i.test(a) && (m = b.match(/^(.+?) deals damage to that player equal to that permanent'?s mana value$/i)) && selfName(m[1])) {
    const r = compileFn('Target player sacrifices an artifact or creature of their choice.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'sacrifice-many' || !r.effects[0].playerBind) return null;
    return part([{ kind: 'b147A-reset-sacrificed' }, r.effects[0], { kind: 'b147A-damage-sacrificed-mv', playerBind: r.effects[0].playerBind, sourceName }], r.requirements, 2);
  }
  // Reviving Vapors: the life gain comes between the two instructions, but the card put in hand is the only one it can mean
  if (compileFn && (m = a.match(/^reveal the top (two|three|four|five) cards of your library and put one of them into your hand$/i))) {
    const life = /^you gain life equal to that card'?s mana value$/i.test(b), rest = /^put all other cards revealed this way into your graveyard$/i.test(life ? c3 : b);
    if (!rest) return null;
    const r = compileFn(`Reveal the top ${m[1]} cards of your library. Put one of them into your hand and the rest into your graveyard.${life ? " You gain life equal to that card's mana value." : ''}`, { sourceName });
    if (!ok(r) || r.effects.length !== (life ? 2 : 1) || r.effects[0].kind !== 'dig' || (life && r.effects[1].kind !== 'life')) return null;
    return part(r.effects, r.requirements, life ? 3 : 2);
  }
  // Wicked Guardian: "another creature you control" is chosen as it resolves (not a target)
  if (/^you may have it deal (\w+) damage to another creature you control$/i.test(a) && /^if you do, draw a card$/i.test(b)) {
    const n = num(a.match(/deal (\w+) damage/i)[1]);
    if (n == null) return null;
    return part([{ kind: 'b147A-guardian', mayBind: 'b147Amay', cardsBind: 'b147Acards', amount: n, sourceName }],
      [{ kind: 'yes-no', bind: 'b147Amay', label: `Have it deal ${n} damage to another creature you control?` },
        { kind: 'card-selection', bind: 'b147Acards', scope: 'you', filter: 'creature', amount: 1, notSource: true, label: 'another creature you control', onlyIf: { test: 'chosen', bind: 'b147Amay' } }], 2);
  }
  // Mind Maggots
  if (/^discard any number of creature cards$/i.test(a) && /^for each card discarded this way, put two \+1\/\+1 counters on this creature$/i.test(b))
    return part([{ kind: 'b101-discard-chosen', bind: 'discardUpTo0' }, { kind: 'b147A-counters-per-discard', per: 2 }],
      [{ kind: 'b101-hand-cards', bind: 'discardUpTo0', min: 0, max: 99, filter: 'creature', label: 'any number of creature cards to discard' }], 2);
  return null;
}

export function applyB147A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b147A-blockers-pump': {
      const { ids } = blockersOfB114(game, bindings, 'self');
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        const has = hasKeyword(game, hit.card, effect.keyword);
        if (effect.without ? has : !has) continue;
        bindings.b147Aone = id;
        applyFx([{ kind: 'pump', bind: 'b147Aone', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }]);
        n++;
      }
      notes.push(`${n} blocking creature${n === 1 ? ' gets' : 's get'} ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b147A-defender': {
      // "defending player" for a creature that became blocked: the player the attacker (this creature) attacks. The 'blocks' event carries the blocker, not the defender.
      const a = (game.combatState?.attackers || []).find(x => x.instanceId === bindings.sourceId);
      bindings.b147Adef = a?.defenderId || bindings.defendingPlayer || null;
      return true;
    }
    case 'b147A-keyword-forever': {
      const hit = locateCardInGame(game, bindings[effect.bind] || bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const kw = effect.keyword, low = kw.toLowerCase();
      // the newest word wins: an older "loses"/"gains" of the same keyword (lasting) is replaced, a turn-long one is left
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []).filter(e => !(e?.kind === 'keyword' && e.b147A && String(e.keyword).toLowerCase() === low)),
        { kind: 'keyword', keyword: kw.replace(/\b\w/g, ch => ch.toUpperCase()), enabled: !!effect.enabled, expires: null, b147A: true }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} ${effect.enabled ? 'gains' : 'loses'} ${kw}.`);
      return true;
    }
    case 'b147A-color-sweep': {
      const col = String(bindings[effect.colorBind] || '').toUpperCase();
      if (!/^[WUBRG]$/.test(col)) { notes.push('No color was chosen.'); return true; }
      applyFx([{ kind: 'zone-each', scope: 'all', filter: `enchantment|color:${col}`, to: 'graveyard', destroy: true }]);
      return true;
    }
    case 'b147A-untap-type': {
      const ty = String(bindings[effect.bind] || '').trim();
      if (!ty) { notes.push('No creature type was chosen.'); return true; }
      const f = `creature|subtype:${ty.toLowerCase()}`;
      applyFx([{ kind: 'untap-each', scope: 'you', filter: f }, { kind: 'untap-each', scope: 'opponents', filter: f }]);
      return true;
    }
    case 'b147A-gy-top-to-library': {
      const p = (game.players || []).find(x => x.playerId === bindings[effect.playerBind]);
      const gy = p?.deck?.graveyard || [], top = gy[gy.length - 1];
      if (!top) { notes.push('That graveyard is empty.'); return true; }
      if (!/\bCreature\b/.test(typeLineOf(game, top))) { notes.push(`${definitionFor(game, top)?.name || 'The top card'} is not a creature card.`); return true; }
      moveCard(game, top.instanceId, 'library', { position: 'top', onEvent: emit });
      notes.push(`${definitionFor(game, top)?.name || 'The card'} goes on top of ${p.displayName}'s library.`);
      return true;
    }
    case 'b147A-destroy-self-damage': {
      const hit = locateCardInGame(game, bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('It is already gone.'); return true; }
      applyFx([{ kind: 'destroy', bind: 'sourceId' }]);
      const now = locateCardInGame(game, bindings.sourceId);
      if (now && now.zone === 'graveyard') { notes.push(`${definitionFor(game, now.card)?.name || 'It'} was destroyed.`); applyFx([{ kind: 'damage', amount: effect.amount, toController: true, sourceName: definitionFor(game, now.card)?.name }]); }
      else notes.push('It was not destroyed, so it deals no damage.');
      return true;
    }
    case 'b147A-pump-controllers-others': {
      const ctrl = bindings[effect.ctrlBind];
      let n = 0;
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        if (ctrlOf(c, p) !== ctrl || c.instanceId === bindings[effect.exceptBind] || !/\bCreature\b/.test(typeLineOf(game, c))) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} other creature${n === 1 ? ' gets' : 's get'} ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b147A-tap-blockers-stay': {
      const { ids } = blockersOfB114(game, bindings, 'self');
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield') continue;
        bindings.b147Aone = id;
        applyFx([{ kind: 'tap', bind: 'b147Aone' }, { kind: 'skip-untap', bind: 'b147Aone' }]);
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} that blocked it ${n === 1 ? 'is' : 'are'} tapped and won't untap during ${n === 1 ? 'its' : 'their'} controller's next untap step.`);
      return true;
    }
    case 'b147A-candles': {
      const me = (game.players || []).find(p => p.playerId === controllerId);
      const top = (me?.deck?.remainingLibrary || [])[0];
      const name = top ? definitionFor(game, top)?.name : null;
      if (name) notes.push(`${me.displayName} reveals ${name}.`);
      if (top && (me.deck.graveyard || []).some(c => definitionFor(game, c)?.name === name)) {
        moveCard(game, top.instanceId, 'graveyard', { onEvent: emit });
        notes.push(`${name} has the same name as a card in the graveyard and goes to the graveyard.`);
      } else applyFx([{ kind: 'draw', scope: 'you', amount: 1 }]);
      return true;
    }
    case 'b147A-destroy-white-punish': {
      const hit = locateCardInGame(game, bindings[effect.bind]);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const d = definitionFor(game, hit.card), white = (d?.colors || []).includes('W');
      const power = Math.max(0, Number(effectivePower(hit.card, d, game) || 0)), owner = ctrlOf(hit.card, hit.player);
      applyFx([{ kind: 'destroy', bind: effect.bind }]);
      const now = locateCardInGame(game, hit.card.instanceId);
      if (white && now && now.zone !== 'battlefield' && now.zone === 'graveyard' && power > 0) {
        bindings.b147Actrl = owner;
        applyFx([{ kind: 'damage', amount: power, bind: 'b147Actrl', sourceName: effect.sourceName }]);
      }
      return true;
    }
    case 'b147A-reset-sacrificed': { delete bindings.sacrificedManaValue; return true; }
    case 'b147A-damage-sacrificed-mv': {
      const mv = Number(bindings.sacrificedManaValue || 0);
      if (!mv) { notes.push('Nothing was sacrificed worth damage.'); return true; }
      applyFx([{ kind: 'damage', amount: mv, bind: effect.playerBind, sourceName: effect.sourceName }]);
      return true;
    }
    case 'b147A-guardian': {
      if (bindings[effect.mayBind] !== true) { notes.push('It does not deal damage.'); return true; }
      const raw = bindings[effect.cardsBind], id = (Array.isArray(raw) ? raw : raw ? Object.values(raw).flat() : [])[0];
      const hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('There is no other creature to deal damage to.'); return true; }
      bindings.b147Apick = id;
      applyFx([{ kind: 'damage', amount: effect.amount, bind: 'b147Apick', sourceName: effect.sourceName }, { kind: 'draw', scope: 'you', amount: 1 }]);
      return true;
    }
    case 'b147A-counters-per-discard': {
      const n = Math.max(0, Number(bindings.thatMany || 0)) * effect.per;
      if (n) applyFx([{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: n }]);
      else notes.push('No counters: nothing was discarded.');
      return true;
    }
  }
  return false;
}

const hasKeyword = (game, card, kw) => cardHasKeyword(card, definitionFor(game, card), kw, game);
