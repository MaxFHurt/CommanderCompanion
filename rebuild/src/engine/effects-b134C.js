// Phase 14 batch 24 (agent C): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Sacrifice it unless it escaped." (Phlage): sacrificed unless it was cast with escape.
//  - "Put +1/+1 counters on that creature equal to its power." (Experiment Twelve): the creature that was turned face up.
//  - "Attach up to one target Equipment to her." (Amy Rose): any Equipment (not only yours).
//  - "Roll three six-sided dice. For each different result, create a … token." (Circuits Act)
//  - "Gain control of each noncommander creature with mana value 3 or less." (Subjugate the Hobbits): for good.
//  - "If it has madness, untap this creature." (Anje Falkenrath): the discarded card has Madness.
//  - "Each player mills three cards, then each opponent discards a card and you draw a card." (Invasion of Amonkhet): ", then" is a new sentence.
//  - Mass Polymorph: exile your creatures, reveal until that many creature cards, put them onto the battlefield, shuffle the rest in.
//  - Daretti, Rocketeer Engineer: "Choose target artifact card in your graveyard. You may sacrifice an artifact. If you do, return the chosen card."
import { locateCardInGame, definitionFor, moveCard } from './effects.js';
import { normalizeSelfB113 } from './effects-b113.js';
import { effectivePower } from './combat.js';

const clean = t => String(t || '').trim().replace(/\.$/, '');
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const isCreature = d => /\bCreature\b/.test(String(d?.typeLine || '').split('—')[0]);
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

export const QUICK_B134C = /^sacrifice it unless it escaped$|^put \+1\/\+1 counters on that creature equal to its power$|^attach up to one target equipment to (?:her|him|it|this creature)$|^if it has madness, untap |^(?:until end of turn, )?target creature you control assigns combat damage equal to its toughness rather than its power(?: this turn)?$|^creatures you control named .+? get [+-]\d+\/[+-]\d+ until end of turn$|^return target [a-z ]+? card from your graveyard to the battlefield with an? [a-z]+ counter and an? [a-z]+ counter on it$|^return target nonland permanent and all other permanents with the same name as that permanent to their owners' hands$|^creatures named .+? can't be blocked this turn$|^(?:you )?gain control of (?:all|each) (?:lands|enchantments|artifacts)(?: target (?:player|opponent) controls)?$|^gain control of each noncommander creature with mana value \d+ or less$/i;

/** ", then each opponent discards a card and you draw a card" is a sentence of its own (Invasion of Amonkhet). */
export function rewriteB134C(text) {
  return String(text || '').replace(/(\bmills? [a-z0-9]+ cards?), then (each opponent discards a card and you draw a card\.)/i, '$1. Each opponent discards a card and you draw a card.');
}

/** One sentence. */
export function compileB134C(c, compileFn, sourceName = 'This card') {
  const t = clean(c);
  let m;
  if (/^sacrifice it unless it escaped$/i.test(t))
    return { effects: [{ kind: 'condition', test: 'b113-cast-mode', mode: 'escape', negate: true, skip: 1 }, { kind: 'sacrifice', bind: 'sourceId' }], requirements: [] };
  if (/^put \+1\/\+1 counters on that creature equal to its power$/i.test(t))
    return { effects: [{ kind: 'b134C-counters-power' }], requirements: [] };
  // Amy Rose: the Equipment may belong to anyone (the older "you control" reading is only for "Equipment you control").
  if (compileFn && /^attach up to one target equipment to (?:her|him|it|this creature)$/i.test(t)) {
    const r = compileFn('Attach up to one target Equipment you control to this creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'attach' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional) return null;
    return { effects: [{ ...r.effects[0], bind: r.effects[0].equipmentBind, optionalTarget: true }], requirements: [{ ...r.requirements[0], scope: 'target equipment', label: 'Equipment' }] };   // optionalTarget: no Equipment chosen, nothing happens
  }
  // Anje Falkenrath: the discarded card (the event's card) must have Madness.
  if ((m = normalizeSelfB113(t).replace(/\bSELFNAME\b/g, 'this permanent').match(/^if it has madness, untap (?:this (?:creature|permanent)|SELF)$/i)))
    return { effects: [{ kind: 'condition', test: 'b134C-madness', iv: true, skip: 1 }, { kind: 'untap', bind: 'sourceId' }], requirements: [] };
  // Bill the Pony, Plagon: the chosen creature of mine uses its toughness for combat damage until end of turn.
  if (compileFn && /^(?:until end of turn, )?target creature you control assigns combat damage equal to its toughness rather than its power(?: this turn)?$/i.test(t)) {
    const r = compileFn('Destroy target creature you control.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b134C-by-toughness', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  // Genasi Enforcers: my creatures with that exact name.
  if ((m = t.match(/^creatures you control named (.+?) get ([+-]\d+)\/([+-]\d+) until end of turn$/i)))
    return { effects: [{ kind: 'b134C-pump-named', name: m[1], power: Number(m[2]), toughness: Number(m[3]) }], requirements: [] };
  // Leitmotif Composer: every creature with that name (anyone's) can't be blocked this turn.
  if ((m = t.match(/^creatures named (.+?) can't be blocked this turn$/i))) return { effects: [{ kind: 'b134C-named-unblockable', name: m[1] }], requirements: [] };
  // Perennation: two kinds of counter on the card that returns.
  if (compileFn && (m = t.match(/^(return target [a-z ]+? card from your graveyard to the battlefield) with an? ([a-z]+) counter and an? ([a-z]+) counter on it$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.requirements.length !== 1) return null;
    return { effects: [r.effects[0], { kind: 'counter', bind: r.effects[0].bind, counter: m[2].toLowerCase(), amount: 1 }, { kind: 'counter', bind: r.effects[0].bind, counter: m[3].toLowerCase(), amount: 1 }], requirements: r.requirements };
  }
  // Echoing Truth: the target and every other permanent with its name.
  if (compileFn && /^return target nonland permanent and all other permanents with the same name as that permanent to their owners' hands$/i.test(t)) {
    const r = compileFn('Return target nonland permanent to its owner\'s hand.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'bounce' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    return { effects: [{ kind: 'b134C-bounce-same-name', bind: r.effects[0].bind }], requirements: r.requirements };
  }
  // Gilt-Leaf Archdruid, Aura Thief: control of every permanent of one kind (of the chosen player), for good. Auras are not moved.
  if ((m = t.match(/^(?:you )?gain control of (?:all|each) (lands|enchantments|artifacts)(?: target (player|opponent) controls)?$/i))) {
    let req = [], bind = null;
    if (m[2]) {
      if (!compileFn) return null;
      const r = compileFn(`Target ${m[2].toLowerCase()} loses 1 life.`, { sourceName });
      if (!ok(r) || r.requirements.length !== 1 || r.requirements[0].kind !== 'player') return null;
      req = r.requirements; bind = r.requirements[0].bind;
    }
    return { effects: [{ kind: 'b134C-steal-all', filter: m[1].toLowerCase().replace(/s$/, ''), playerBind: bind }], requirements: req };
  }
  // Subjugate the Hobbits
  if ((m = t.match(/^gain control of each noncommander creature with mana value (\d+) or less$/i)))
    return { effects: [{ kind: 'b134C-steal-each', max: Number(m[1]) }], requirements: [] };
  return null;
}

/** Whole text. */
export function wholeB134C(text, compileFn) {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '');
  let m;
  // Circuits Act
  if (compileFn && (m = s.match(/^roll (two|three|four|five|six) (?:six-sided dice|d6)\. for each different result, (create an? .+? token)\.?$/i))) {
    const r = compileFn(`${m[2][0].toUpperCase()}${m[2].slice(1)}.`, {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [{ kind: 'b134C-roll-distinct', dice: NUM[m[1].toLowerCase()], sides: 6, token: r.effects[0] }], requirements: [], unsupported: [], supported: true };
  }
  // Last One Standing: every creature on the battlefield (whoever controls it) is in the draw.
  if (/^choose a creature at random, then destroy the rest\.?$/i.test(s)) return { effects: [{ kind: 'b134C-random-survivor' }], requirements: [], unsupported: [], supported: true };
  // Coalition Victory: all five basic land types among my lands, all five colours among my creatures (one multicoloured creature can cover several).
  if (/^you win the game if you control a land of each basic land type and a creature of each color\.?$/i.test(s))
    return { effects: [{ kind: 'condition', test: 'b134C-coalition', skip: 1 }, { kind: 'game-result', win: true }], requirements: [], unsupported: [], supported: true };
  // Mass Polymorph
  if (/^exile all creatures you control, then reveal cards from the top of your library until you reveal that many creature cards\. put all creature cards revealed this way onto the battlefield, then shuffle the rest of the revealed cards into your library\.?$/i.test(s))
    return { effects: [{ kind: 'b134C-mass-polymorph' }], requirements: [], unsupported: [], supported: true };
  // Daretti, Rocketeer Engineer
  if (compileFn && /^choose target artifact card in your graveyard\. you may sacrifice an artifact\. if you do, return the chosen card to the battlefield\.?$/i.test(s)) {
    const r = compileFn('Return target artifact card from your graveyard to the battlefield.', {});
    const q = compileFn('You may sacrifice an artifact. If you do, draw a card.', {});
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'return-from-graveyard' || r.effects[0].to !== 'battlefield' || r.requirements.length !== 1) return null;
    if (!ok(q) || q.effects.length !== 4 || q.effects[3].kind !== 'draw' || q.requirements.length !== 2) return null;
    const used = new Set(q.requirements.map(x => x.bind));
    if (used.has(r.requirements[0].bind)) return null;
    return { effects: [...q.effects.slice(0, 3), r.effects[0]], requirements: [...r.requirements, ...q.requirements], unsupported: [], supported: true };
  }
  return null;
}

/** Apply. Returns true when it handled the effect. */
export function applyB134C(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b134C-counters-power': {
      const hit = locateCardInGame(game, bindings.eventCard || bindings.sourceId);
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      const n = Math.max(0, Number(effectivePower(hit.card, definitionFor(game, hit.card), game) || 0));
      bindings.__b134Cc = hit.card.instanceId;
      if (n) notes.push(...applyFx([{ kind: 'counter', bind: '__b134Cc', counter: '+1/+1', amount: n }]));
      else notes.push('Its power is 0, so no counters are put on it.');
      return true;
    }
    case 'b134C-roll-distinct': {
      const seen = new Set();
      for (let i = 0; i < effect.dice; i++) {
        const r = 1 + Math.floor(Math.random() * effect.sides);
        seen.add(r);
        bindings.dieResult = r;
        emit({ type: 'die-rolled', playerId: controllerId, controllerId, result: r, amount: r, sides: effect.sides });
      }
      notes.push(`${me?.displayName || 'You'} rolls ${effect.dice} dice: ${seen.size} different result${seen.size === 1 ? '' : 's'}.`);
      notes.push(...applyFx([{ ...effect.token, amount: seen.size }]));
      return true;
    }
    case 'b134C-pump-named': {
      let n = 0;
      for (const c of me?.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (!isCreature(d) || String(d?.name || '').toLowerCase() !== String(effect.name).toLowerCase()) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'pt', power: effect.power, toughness: effect.toughness, expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} named ${effect.name} get${n === 1 ? 's' : ''} ${effect.power >= 0 ? '+' : ''}${effect.power}/${effect.toughness >= 0 ? '+' : ''}${effect.toughness} until end of turn.`);
      return true;
    }
    case 'b134C-named-unblockable': {
      let n = 0;
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
        const d = definitionFor(game, c);
        if (!isCreature(d) || String(d?.name || '').toLowerCase() !== String(effect.name).toLowerCase()) continue;
        c.temporaryEffects = [...(c.temporaryEffects || []), { kind: 'combat-restriction', restriction: 'cant-be-blocked', expires: 'cleanup' }];
        n++;
      }
      notes.push(`${n} creature${n === 1 ? '' : 's'} named ${effect.name} can't be blocked this turn.`);
      return true;
    }
    case 'b134C-random-survivor': {
      const all = (game.players || []).flatMap(p => (p.deck?.battlefield || []).filter(c => isCreature(definitionFor(game, c))));
      if (!all.length) { notes.push('There are no creatures.'); return true; }
      const keep = all[Math.floor(Math.random() * all.length)];
      notes.push(`${definitionFor(game, keep)?.name || 'A creature'} is chosen at random.`);
      for (const c of all) { if (c === keep) continue; bindings.__b134Cd = c.instanceId; notes.push(...applyFx([{ kind: 'destroy', bind: '__b134Cd' }])); }
      return true;
    }
    case 'b134C-bounce-same-name': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That permanent is no longer on the battlefield.'); return true; }
      const name = definitionFor(game, hit.card)?.name;
      const ids = [id];
      for (const p of game.players || []) for (const c of p.deck?.battlefield || []) if (c.instanceId !== id && name && definitionFor(game, c)?.name === name) ids.push(c.instanceId);
      for (const x of ids) { bindings.__b134Cb = x; notes.push(...applyFx([{ kind: 'bounce', bind: '__b134Cb' }])); }
      return true;
    }
    case 'b134C-by-toughness': {
      const id = [].concat(bindings[effect.bind] || [])[0], hit = id ? locateCardInGame(game, id) : null;
      if (!hit || hit.zone !== 'battlefield') { notes.push('That creature is no longer on the battlefield.'); return true; }
      hit.card.temporaryEffects = [...(hit.card.temporaryEffects || []), { kind: 'b134C-damage-by-toughness', expires: 'cleanup' }];
      notes.push(`${definitionFor(game, hit.card)?.name || 'The creature'} assigns combat damage equal to its toughness this turn.`);
      return true;
    }
    case 'b134C-steal-all': {
      const from = effect.playerBind ? bindings[effect.playerBind] : null;
      const ids = [];
      for (const p of game.players || []) {
        if (p.playerId === controllerId || (effect.playerBind && p.playerId !== from)) continue;
        for (const c of p.deck?.battlefield || []) if (new RegExp(`\\b${effect.filter}\\b`, 'i').test(String(definitionFor(game, c)?.typeLine || '').split('—')[0])) ids.push(c.instanceId);
      }
      for (const id of ids) { bindings.__b134Cs = id; notes.push(...applyFx([{ kind: 'gain-control', bind: '__b134Cs' }])); }
      if (!ids.length) notes.push(`There is no ${effect.filter} to gain control of.`);
      return true;
    }
    case 'b134C-steal-each': {
      const ids = [];
      for (const p of game.players || []) {
        if (p.playerId === controllerId) continue;
        for (const c of p.deck?.battlefield || []) {
          const d = definitionFor(game, c);
          if (!isCreature(d)) continue;
          if (Number(d?.manaValue ?? d?.cmc ?? 0) > effect.max) continue;
          const owner = (game.players || []).find(q => q.playerId === (c.ownerId || p.playerId));
          if (!c.token && (owner?.commanders || []).some(k => k.cardId === c.definitionId)) continue;   // a commander
          ids.push(c.instanceId);
        }
      }
      for (const id of ids) { bindings.__b134Cs = id; notes.push(...applyFx([{ kind: 'gain-control', bind: '__b134Cs' }])); }
      if (!ids.length) notes.push('There is no creature to gain control of.');
      return true;
    }
    case 'b134C-mass-polymorph': {
      if (!me) return true;
      const mine = (me.deck.battlefield || []).filter(c => isCreature(definitionFor(game, c)));
      const n = mine.length;
      for (const c of mine) moveCard(game, c.instanceId, 'exile', { onEvent: emit });
      notes.push(`${n} creature${n === 1 ? ' is' : 's are'} exiled.`);
      if (n > 0) {
        const lib = me.deck.remainingLibrary || [];
        const found = [];
        let count = 0;
        for (const c of lib) {
          if (isCreature(definitionFor(game, c))) { found.push(c.instanceId); count++; }
          if (count >= n) break;
        }
        notes.push(`${me.displayName} reveals cards until ${count} creature card${count === 1 ? '' : 's'}.`);
        for (const id of found) moveCard(game, id, 'battlefield', { controllerId, onEvent: emit });
      }
      notes.push(...applyFx([{ kind: 'shuffle' }]));
      return true;
    }
    default: return false;
  }
}

/** Truth of a b134C condition, or undefined when the test is not ours. */
export function conditionHoldsB134C(game, controllerId, effect, bindings) {
  if (effect.test === 'b134C-madness') {
    const hit = bindings.eventCard ? locateCardInGame(game, bindings.eventCard) : null;
    if (!hit) return false;
    const d = definitionFor(game, hit.card);
    return /(?:^|\n)\s*Madness\b/i.test(d?.oracleText || '') || (d?.keywords || []).some(k => /^madness$/i.test(k));
  }
  if (effect.test === 'b134C-coalition') {
    const mine = (game.players || []).find(p => p.playerId === controllerId)?.deck?.battlefield || [];
    const types = new Set(), colors = new Set();
    for (const c of mine) {
      const d = definitionFor(game, c), tl = String(d?.typeLine || '');
      if (/\bLand\b/.test(tl.split('—')[0])) for (const b of ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest']) if (new RegExp(`\\b${b}\\b`).test(tl.split('—')[1] || '')) types.add(b);
      if (isCreature(d)) for (const k of d?.colors || []) colors.add(String(k).toUpperCase());
    }
    return types.size === 5 && colors.size === 5;
  }
  return undefined;
}
