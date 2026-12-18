// Phase 14 batch 24 (agent B): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - "Look at the top card of your library. You may reveal that card and put it into your hand. If you do, you lose life equal to its mana value." (Sorin the Mirthless)
//  - "Look at the top card of your library. If that card is snow, you may reveal it and put it into your hand." (Scrying Sheets)
//  - "Look at the top nine cards … You may put a Gate card from among them onto the battlefield. Then if you control nine or more Gates, put the rest into your hand. Otherwise, put the rest on the bottom … in a random order." (Nine-Fingers Keene)
//  - "Look at the top X cards of your library, where X is that spell's mana value. You may cast a spell with mana value less than X from among them without paying its mana cost. Put the rest on the bottom … random order." (Kiora, Sovereign of the Deep)
//  - "Mill four cards, then you may put a creature or land card from among the milled cards on top of your library." (Lluwen)
//  - "Exchange control of two target creatures controlled by different players. If you control neither creature, draw three cards." (Modify Memory)
//  - "If this artifact has loyalty counters on it, you may move a loyalty counter from this artifact onto that planeswalker." (Gatewatch Beacon)
import { locateCardInGame, definitionFor, moveCard, changeControl } from './effects.js';

const clean = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\.$/, '');
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const num = w => NUM[String(w).toLowerCase()] ?? Number(w);
const dig = (bind, amount, picks, rest, extra = {}) => ({ kind: 'dig', bind, amount, amountExpr: null, picks, rest, playerBind: null, ...extra });
const digReq = (bind, amount, picks, rest, label, extra = {}) => ({ kind: 'dig', bind, amount, amountExpr: null, offset: 0, reveal: false, picks, rest, playerBind: null, label, ...extra });

export function wholeB134B(text, compileFn, opts = {}) {
  const s = clean(text).replace(/^parley\s*[—-]\s*/i, '');   // "Parley — " is only a label
  let m;
  const out = (effects, requirements) => ({ effects, requirements, unsupported: [], supported: true });
  // Sorin the Mirthless: the card is looked at, and only if it is put into the hand do you lose life.
  if (/^look at the top card of your library\. you may reveal (?:that card|it) and put it into your hand\. if you do, you lose life equal to its mana value$/i.test(s)) {
    const picks = [{ min: 0, max: 1, all: false, to: 'hand' }], rest = { to: 'top', order: 'keep' };
    return out([dig('dig0', 1, picks, rest), { kind: 'b134B-if-picked', bind: 'dig0', then: [{ kind: 'life', scope: 'you', amount: { kind: 'binding', bind: '__lastManaValue' }, deltaSign: -1 }] }],
      [digReq('dig0', 1, picks, rest, 'the top card')]);
  }
  // Scrying Sheets: only a snow card can be taken.
  if (/^look at the top card of your library\. if that card is snow, you may reveal it and put it into your hand$/i.test(s)) {
    const picks = [{ min: 0, max: 1, filter: 'snow', all: false, to: 'hand' }], rest = { to: 'top', order: 'keep' };
    return out([dig('dig0', 1, picks, rest)], [digReq('dig0', 1, picks, rest, 'the top card')]);
  }
  // Nine-Fingers Keene
  if ((m = s.match(/^look at the top (\w+) cards of your library\. you may put an? ([A-Z][a-z]+) card from among them onto the battlefield\. then if you control (\w+) or more ([A-Z][a-z]+)s, put the rest into your hand\. otherwise, put the rest on the bottom of your library in a random order$/i)) && m[2].toLowerCase() === m[4].toLowerCase()) {
    const n = num(m[1]), k = num(m[3]), sub = m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase();
    if (!(n > 0) || !(k > 0)) return null;
    const picks = [{ min: 0, max: 1, filter: sub, all: false, to: 'battlefield', tapped: false }], rest = { to: 'top', order: 'keep' };
    return out([{ kind: 'b134B-mark-lib' }, dig('dig0', n, picks, rest), { kind: 'b134B-rest-by-count', bind: 'dig0', amount: n, subtype: sub, atLeast: k }],
      [digReq('dig0', n, picks, rest, `the top ${n} cards`)]);
  }
  // Kiora, Sovereign of the Deep: a spell with mana value less than X (X = the cast spell's mana value).
  if (/^look at the top x cards of your library, where x is that spell'?s mana value\. you may cast a spell with mana value less than x from among them without paying its mana cost\. put the rest on the bottom of your library in a random order$/i.test(s)) {
    const picks = [{ min: 0, max: 1, filter: 'with mana value less than X', all: false, to: 'cast-free' }], rest = { to: 'bottom', order: 'random' };
    const amountExpr = { kind: 'binding', bind: 'eventManaValue' };
    return out([dig('dig0', 'X', picks, rest, { amountExpr })], [digReq('dig0', 'X', picks, rest, 'the top X cards', { amountExpr })]);
  }
  // Lluwen, Imperfect Naturalist / Mole Module: mill, then may put one card of a kind from among the milled cards on top of the library / onto the battlefield.
  if ((m = s.match(/^mill (\w+) cards?(?:\.|,) ?(?:then )?you may put an? (creature|land|artifact|enchantment|permanent) (?:or (creature|land|artifact|enchantment) )?card from among (?:them|the milled cards) (on top of your library|onto the battlefield)$/i))) {
    const n = num(m[1]);
    if (!(n > 0)) return null;
    const to = /battlefield/i.test(m[4]) ? { to: 'battlefield', tapped: false } : { to: 'top', order: 'any' };
    const picks = [{ min: 0, max: 1, filter: m[3] ? `${m[2].toLowerCase()} or ${m[3].toLowerCase()}` : m[2].toLowerCase(), all: false, ...to }], rest = { to: 'graveyard', mill: true };
    return out([dig('dig0', n, picks, rest)], [digReq('dig0', n, picks, rest, `the ${n} cards you mill`, { reveal: true })]);
  }
  // Evolutionary Escalation: counters on each of two targets (each part is read on its own, the second target gets its own bind).
  if (compileFn && (m = s.match(/^(put (?:a|an|one|two|three|four|five|\d+) \+1\/\+1 counters? on target creature you control) and ((?:a|an|one|two|three|four|five|\d+) \+1\/\+1 counters? on target creature an opponent controls)$/i))) {
    const a = compileFn(`${m[1]}.`, {}), b = compileFn(`Put ${m[2]}.`, {});
    const one = r => r && r.supported && !(r.unsupported || []).length && r.effects.length === 1 && r.requirements.length === 1 && r.requirements[0].kind === 'target' && r.effects[0].bind === r.requirements[0].bind;
    if (!one(a) || !one(b)) return null;
    return out([a.effects[0], { ...b.effects[0], bind: 'target1' }], [a.requirements[0], { ...b.requirements[0], bind: 'target1' }]);
  }
  // Peel from Reality: two different targets, each returned on its own.
  if (compileFn && (m = s.match(/^return (target creature you control) and (target creature you don'?t control) to their owners'? hands$/i))) {
    const a = compileFn(`Return ${m[1]} to its owner's hand.`, {}), b = compileFn(`Return ${m[2].replace("dont", "don't")} to its owner's hand.`, {});
    const one = r => r && r.supported && !(r.unsupported || []).length && r.effects.length === 1 && r.effects[0].kind === 'bounce' && r.requirements.length === 1 && r.requirements[0].kind === 'target' && r.effects[0].bind === r.requirements[0].bind;
    if (!one(a) || !one(b)) return null;
    return out([a.effects[0], { ...b.effects[0], bind: 'target1' }], [a.requirements[0], { ...b.requirements[0], bind: 'target1' }]);
  }
  // Doomskar Warrior: "look at that many cards" = the damage dealt (the trigger's amount).
  // Only for the two cards whose trigger is combat damage (the amount is the damage); Choco's "that many" is the number of attackers, which has no amount.
  if (compileFn && /^(?:Doomskar Warrior|Garruk's Harbinger)$/.test(String(opts.sourceName || '')) && /^look at that many cards from the top of your library\. /i.test(s)) {
    const r = compileFn(s.replace(/^look at that many cards/i, 'Look at the top four cards').replace(/from the top of your library/i, 'of your library'), {});
    const d = r?.effects?.[0], q = r?.requirements?.[0];
    if (!r || !r.supported || (r.unsupported || []).length || r.effects.length !== 1 || r.requirements.length !== 1 || d.kind !== 'dig' || q.kind !== 'dig' || d.amount !== 4) return null;
    const amountExpr = { kind: 'binding', bind: 'eventAmount' };
    return out([{ ...d, amount: 'X', amountExpr }], [{ ...q, amount: 'X', amountExpr, label: 'the top cards' }]);
  }
  // Goblin Guide: the defending player reveals their top card; a land goes to their hand.
  if (/^defending player reveals the top card of their library\. if it'?s a land card, that player puts it into their hand$/i.test(s))
    return out([{ kind: 'b134B-defender-reveal-land' }], []);
  // Parley (Storm Fleet Negotiator, Phabine): each player reveals the top card, then the land / nonland cards are counted.
  if (compileFn && /^each player reveals the top card of their library(?:, then draws a card)?\. /i.test(s)) {
    const sents = s.split(/\.\s+/).slice(1), effects = [{ kind: 'b134B-reveal-each-top' }, ...(/^each player reveals the top card of their library, then draws a card/i.test(s) ? [{ kind: 'draw', scope: 'each-player', amount: 1 }] : [])];
    const requirements = [];
    for (const x of sents) {
      let mm = x.match(/^for each (land|nonland) card revealed this way, (.+)$/i), kind, body, r;
      if (mm) { kind = mm[1].toLowerCase(); body = mm[2]; }
      else if ((mm = x.match(/^(?:then )?(.+?) for each (land|nonland) card revealed this way$/i))) { kind = mm[2].toLowerCase(); body = mm[1]; }
      if (kind) {
        r = compileFn(`${body.charAt(0).toUpperCase()}${body.slice(1)}.`, { sourceName: opts.sourceName });
        if (!r || !r.supported || (r.unsupported || []).length || !r.effects.length || r.requirements.length) return null;
        effects.push({ kind: 'b134B-repeat-revealed', which: kind, then: r.effects });
      } else if (/^then each player draws a card$/i.test(x)) effects.push({ kind: 'draw', scope: 'each-player', amount: 1 });
      else return null;
    }
    if (!effects.some(e => e.kind === 'b134B-repeat-revealed')) return null;
    return out(effects, requirements);
  }
  // Modify Memory
  if ((m = s.match(/^exchange control of two target creatures controlled by different players(?:\. if you control neither creature, draw (a|one|two|three) cards?)?$/i))) {
    const fx = [{ kind: 'b134B-exchange-control', a: 'target0', b: 'target1' }];
    if (m[1]) fx.push({ kind: 'b134B-if-neither', a: 'target0', b: 'target1', draw: num(m[1]) });
    return out(fx, [{ kind: 'target', bind: 'target0', scope: 'target creature', label: 'target creature' }, { kind: 'target', bind: 'target1', scope: 'target creature', label: 'another target creature (controlled by a different player)', notSource: true }]);
  }
  // Chromeshell Crab: "you may exchange control of target creature you control and target creature an opponent controls"
  if (/^you may exchange control of target creature you control and target creature an opponent controls$/i.test(s))
    return out([{ kind: 'condition', test: 'chosen', bind: 'mayEx0', skip: 1 }, { kind: 'b134B-exchange-control', a: 'target0', b: 'target1' }],
      [{ kind: 'yes-no', bind: 'mayEx0', label: 'Exchange control of the two creatures?' }, { kind: 'target', bind: 'target0', scope: 'target creature you control', label: 'target creature you control' }, { kind: 'target', bind: 'target1', scope: 'target creature an opponent controls', label: 'target creature an opponent controls' }]);
  // Eyes Everywhere: "Exchange control of this enchantment and target nonland permanent." (the sorcery-speed limit is checked where abilities are activated)
  if ((m = s.match(/^exchange control of this (enchantment|artifact|creature|permanent) and target ((?:nonland |nonartifact )?(?:permanent|creature|artifact|enchantment|land))(?:\. activate only as a sorcery)?$/i)))
    return out([{ kind: 'b134B-exchange-control', a: 'sourceId', b: 'target0' }], [{ kind: 'target', bind: 'target0', scope: `target ${m[2].toLowerCase()}`, label: `target ${m[2].toLowerCase()}`, notSource: true }]);
  // Gatewatch Beacon
  if (/^(?:if this (?:artifact|permanent) has loyalty counters on it, )?you may move a loyalty counter from this (?:artifact|permanent) onto that planeswalker$/i.test(s))
    return out([{ kind: 'condition', test: 'chosen', bind: 'mayMove0', skip: 1 }, { kind: 'b134B-move-counter', counter: 'loyalty', from: 'sourceId', to: 'eventCard' }], [{ kind: 'yes-no', bind: 'mayMove0', label: 'Move a loyalty counter onto that planeswalker?' }]);
  return null;
}

const isOn = (game, id) => { const h = id ? locateCardInGame(game, id) : null; return h && h.zone === 'battlefield' ? h : null; };

/** Applies a b134B-* effect. `applyFx(effects)` runs effects and returns notes. Returns true when handled. */
export function applyB134B(game, controllerId, effect, bindings, notes, emit, applyFx) {
  const me = (game.players || []).find(p => p.playerId === controllerId);
  switch (effect.kind) {
    case 'b134B-if-picked': {
      const ids = bindings[effect.bind]?.groups?.[0] || [];
      const got = ids.some(id => locateCardInGame(game, id)?.zone === 'hand');
      if (got) notes.push(...applyFx(effect.then));
      return true;
    }
    case 'b134B-mark-lib': { bindings.__b134BLib = (me?.deck?.remainingLibrary || []).length; return true; }
    case 'b134B-rest-by-count': {
      // The dig left the cards that were not picked on top of the library (in order); they all go the same way.
      const looked = Math.min(effect.amount, Number(bindings.__b134BLib ?? 0));
      const picked = (bindings[effect.bind]?.groups?.[0] || []).filter(id => !(me?.deck?.remainingLibrary || []).some(c => c.instanceId === id)).length;
      const lib = me.deck.remainingLibrary, rest = lib.slice(0, Math.max(0, looked - picked));
      const re = new RegExp(`\\b${effect.subtype}\\b`);
      const have = (me.deck.battlefield || []).filter(c => re.test(definitionFor(game, c)?.typeLine || '') && (c.controllerId || controllerId) === controllerId).length;
      if (have >= effect.atLeast) {
        for (const c of rest) moveCard(game, c.instanceId, 'hand', { onEvent: emit });
        notes.push(`You control ${have} ${effect.subtype}s: the rest go into your hand.`);
      } else {
        for (const c of rest) { const k = lib.indexOf(c); if (k >= 0) lib.splice(k, 1); }
        for (let j = rest.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
        lib.push(...rest);
        notes.push(`The rest go on the bottom of your library in a random order.`);
      }
      return true;
    }
    case 'b134B-exchange-control': {
      const ha = isOn(game, bindings[effect.a]), hb = isOn(game, bindings[effect.b]);
      if (!ha || !hb || ha.card.instanceId === hb.card.instanceId) { notes.push('Control is not exchanged: a target is gone or both targets are the same.'); bindings.__notDone = true; return true; }
      const ca = ha.card.controllerId || ha.player.playerId, cb = hb.card.controllerId || hb.player.playerId;
      if (ca === cb) { notes.push('Control is not exchanged: both creatures have the same controller.'); bindings.__notDone = true; return true; }
      bindings.__b134BNeither = ca !== controllerId && cb !== controllerId;
      changeControl(game, ha.card.instanceId, cb, { bindings });
      changeControl(game, hb.card.instanceId, ca, { bindings });
      bindings.__notDone = false;
      notes.push('The two creatures exchange controllers.');
      return true;
    }
    case 'b134B-if-neither': {
      if (bindings.__b134BNeither) notes.push(...applyFx([{ kind: 'draw', scope: 'you', amount: effect.draw }]));
      return true;
    }
    case 'b134B-move-counter': {
      const a = isOn(game, bindings.sourceId), b = isOn(game, bindings[effect.to]);
      if (!a || !b || a.card.instanceId === b.card.instanceId) { notes.push('The counter has nowhere to move.'); return true; }
      const have = Number(a.card.counters?.[effect.counter] || 0);
      if (!have) { notes.push(`There is no ${effect.counter} counter to move.`); return true; }
      a.card.counters[effect.counter] = have - 1;
      if (!a.card.counters[effect.counter]) delete a.card.counters[effect.counter];
      const old = Number(b.card.counters?.[effect.counter] || 0);
      b.card.counters = { ...(b.card.counters || {}), [effect.counter]: old + 1 };
      notes.push(`A ${effect.counter} counter moves from ${definitionFor(game, a.card)?.name || 'one permanent'} onto ${definitionFor(game, b.card)?.name || 'another'}.`);
      emit({ type: 'counter-added', targetId: b.card.instanceId, controllerId: b.card.controllerId, sourceId: bindings.sourceId || null, counter: effect.counter, amount: 1, oldValue: old, newValue: old + 1 });
      return true;
    }
    case 'b134B-defender-reveal-land': {
      const who = (game.players || []).find(p => p.playerId === bindings.defendingPlayer);
      const c = who?.deck?.remainingLibrary?.[0];
      if (!who || !c) { notes.push('There is no card to reveal.'); return true; }
      const d = definitionFor(game, c);
      notes.push(`${who.displayName} reveals ${d?.name || 'a card'}.`);
      if (/\bLand\b/.test(d?.typeLine || '')) { moveCard(game, c.instanceId, 'hand', { onEvent: emit }); notes.push(`${who.displayName} puts it into their hand.`); }
      return true;
    }
    case 'b134B-reveal-each-top': {
      let lands = 0, nonlands = 0;
      for (const p of game.players || []) {
        const c = p.deck.remainingLibrary[0];
        if (!c) { notes.push(`${p.displayName} has no card to reveal.`); continue; }
        const isLand = /\bLand\b/.test(definitionFor(game, c)?.typeLine || '');
        if (isLand) lands++; else nonlands++;
        notes.push(`${p.displayName} reveals ${definitionFor(game, c)?.name || 'a card'}.`);
      }
      bindings.__b134BLands = lands; bindings.__b134BNonlands = nonlands;
      return true;
    }
    case 'b134B-repeat-revealed': {
      const n = effect.which === 'land' ? bindings.__b134BLands : bindings.__b134BNonlands;
      for (let i = 0; i < (n || 0); i++) notes.push(...applyFx(effect.then));
      return true;
    }
    default: return false;
  }
}
