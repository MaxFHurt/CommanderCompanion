// Phase 14 batch 31 (agent A): popular by-hand cards in EDHREC order. All code here; effects.js has only hook lines.
//  - Trade Route Envoy ("Draw a card if you control a creature with a counter on it. If you don't draw a card this way, put a +1/+1 counter on this creature.")
//  - Greenbelt Rampager ("Pay {E}{E}. If you can't, return this creature to its owner's hand and you get {E}.")
//  - Visions of Duplicity ("Exchange control of two target creatures you don't control.")
//  - Crimson Honor Guard / Skullcage ("… deals N damage to that player unless they control a commander / have exactly three or exactly four cards in hand.")
//  - Moment of Glory ("… If this spell was cast from a graveyard, also put a +1/+1 counter on each other creature you control.")
import { printedDef } from './overlay.js';   // an exchanged text box counts
import { locateCardInGame, definitionFor, moveCard } from './effects.js';

const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUMW = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15 };
const num = w => NUMW[String(w).toLowerCase()] ?? (/^\d+$/.test(w) ? Number(w) : null);

export function wholeB141A(text, compileFn, sourceName = 'This card') {
  const s = String(text || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ');
  let m;
  if (!compileFn) return null;
  // Trade Route Envoy: the second sentence is the "Otherwise" of the first (nothing between them changes the condition).
  if ((m = s.match(/^(draw (?:a|one) cards? if .+?)\. if you don'?t draw a card this way, (put a \+1\/\+1 counter on (?:this creature|it))\.?$/i))) {
    const r = compileFn(`${m[1]}. Otherwise, ${m[2]}.`, { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 4 || e[0].kind !== 'condition' || e[0].negate || e[1].kind !== 'draw' || e[2].kind !== 'condition' || !e[2].negate || e[3].kind !== 'counter' || e[3].bind !== 'sourceId' || r.requirements.length) return null;
    return r;
  }
  // Greenbelt Rampager: pay the energy if you have it; if you can't, it returns to hand and you get {E}.
  if ((m = s.match(/^pay ((?:\{E\}\s*)+)\. if you can'?t, return (?:this creature|this permanent|it) to its owner'?s hand and you get ((?:\{E\}\s*)+)\.?$/i))) {
    const pay = (m[1].match(/\{E\}/gi) || []).length, get = (m[2].match(/\{E\}/gi) || []).length;
    if (!pay || !get) return null;
    return { effects: [{ kind: 'b141A-pay-energy-or-return', pay, get }], requirements: [], unsupported: [], supported: true };
  }
  // Visions of Duplicity: two different creatures, neither of them yours (the multi-target pick asks for exactly two).
  if ((m = s.match(/^exchange control of two target creatures you don['’]t control\.?$/i))) {
    const r = compileFn('Tap two target creatures an opponent controls.', { sourceName });
    const q = r?.requirements?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'tap-many' || r.requirements.length !== 1 || q.kind !== 'multi-target' || q.min !== 2 || q.max !== 2) return null;
    return { effects: [{ kind: 'b139B-exchange-control', bind: r.effects[0].bind }], requirements: [{ ...q, scope: 'target creatures you don\'t control', label: 'Exchange control of two creatures you don\'t control' }], unsupported: [], supported: true };
  }
  // Crimson Honor Guard / Skullcage: that player (the one whose step it is) takes the damage unless the exception holds for them.
  if ((m = s.match(/^(?:this (?:creature|artifact|permanent|enchantment)|[A-Z][^.]*?) deals (\w+) damage to that player unless they (control a commander|have exactly three or exactly four cards in hand)\.?$/))) {
    const n = num(m[1]);
    if (!n) return null;
    const r = compileFn(`This creature deals ${n} damage to that player.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'damage' || r.effects[0].bind !== 'eventPlayer' || r.requirements.length) return null;
    return { effects: [{ kind: 'b141A-damage-unless', damage: r.effects[0], unless: /commander/.test(m[2]) ? 'commander' : 'hand34' }], requirements: [], unsupported: [], supported: true };
  }
  // Moment of Glory: "also" the counters go on each creature other than the chosen one (not other than the spell).
  if ((m = s.match(/^(put a \+1\/\+1 counter on target creature you control)\. if this spell was cast from a graveyard, also (put a \+1\/\+1 counter on each other creature you control)\.?$/i))) {
    const r = compileFn(`${m[1]}. If this spell was cast from a graveyard, ${m[2]}.`, { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 3 || e[0].kind !== 'counter' || e[1].kind !== 'condition' || e[1].test !== 'b113-cast-from' || e[2].kind !== 'counter-each' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target') return null;
    const { other, ...rest } = e[2];
    return { ...r, effects: [e[0], e[1], { ...rest, exceptBind: e[0].bind }] };
  }
  // Electric Seaweed: "until end of turn, whenever another creature dies, …" is the "this turn" watcher that skips the creature itself.
  if ((m = s.match(/^until end of turn, whenever another creature dies, (this creature deals \d+ damage to each non-[a-z]+ creature)\.?$/i))) {
    const r = compileFn(`Whenever another creature dies this turn, ${m[1]}.`, { sourceName });
    const e = r?.effects || [], w = e[0];
    if (!ok(r) || e.length !== 1 || w.kind !== 'b128C-watch' || !w.exceptSelf || w.ev !== 'dies' || w.effects.length !== 1 || w.effects[0].kind !== 'damage-each' || r.requirements.length) return null;
    return r;
  }
  // Doomed Artisan: the token's power and toughness come from its own text (combat.js counts Sculptures), so it starts at 0/0.
  if ((m = s.match(/^create a colorless sculpture artifact creature token with "(this token's power and toughness are each equal to the number of sculptures you control\.)"$/i))) {
    const r = compileFn(`Create a 0/0 colorless Sculpture artifact creature token with "This token's power and toughness are each equal to the number of Sculptures you control."`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return r;
  }
  // Raphael, Most Attitude: "you may play a card exiled with it" until end of turn is the permit to play the cards exiled with it this turn.
  if ((m = s.match(/^until end of turn, you may play a card exiled with (this creature|[A-Z][^,.]*?)\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!(/^this creature$/i.test(m[1]) || m[1] === full || m[1] === short)) return null;
    const r = compileFn('You may play cards exiled with this creature this turn.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'linked-permit' || r.requirements.length) return null;
    return r;
  }
  // Korvold, Gleeful Glutton: X is counted when it resolves (the permanent types among the cards in your graveyard).
  if ((m = s.match(/^put x \+1\/\+1 counters on (this creature|[A-Z][^,.]*?) and draw x cards, where x is the number of permanent types among cards in your graveyard\.?$/i))) {
    const full = String(sourceName || ''), short = full.split(',')[0].trim();
    if (!(/^this creature$/i.test(m[1]) || m[1] === full || m[1] === short)) return null;
    const r = compileFn('Put X +1/+1 counters on this creature and draw X cards.', { sourceName });
    const e = r?.effects || [];
    if (!ok(r) || e.length !== 2 || e[0].kind !== 'counter' || e[0].bind !== 'sourceId' || e[0].amount !== 'X' || e[1].kind !== 'draw' || e[1].amount !== 'X' || r.requirements.length !== 1 || r.requirements[0].bind !== 'X') return null;
    return { effects: [{ kind: 'b141A-set-x-types' }, ...e], requirements: [], unsupported: [], supported: true };
  }
  // Insist: only a creature spell uses up the permission (transactions.js checks the type), and the draw follows.
  if ((m = s.match(/^the next creature spell you cast this turn can'?t be countered\.(?: (draw a card)\.?)?$/i))) {
    let rest = { effects: [] };
    if (m[1]) { rest = compileFn('Draw a card.', { sourceName }); if (!ok(rest)) return null; }
    return { effects: [{ kind: 'b141A-next-creature-uncounterable' }, ...rest.effects], requirements: [], unsupported: [], supported: true };
  }
  // Conduit of Storms: attacking happens in combat, so the next main phase is this turn's second one.
  if ((m = s.match(/^add (\{[WUBRGC]\}) at the beginning of your next main phase this turn\.?$/i))) {
    const r = compileFn(`Add ${m[1]}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'add-mana' || r.requirements.length) return null;
    return { effects: [{ kind: 'delay', when: { event: 'postcombat-main-start', whose: 'owner', sameTurn: true }, effects: r.effects, requirements: [] }], requirements: [], unsupported: [], supported: true };
  }
  // Scolding Administrator: as Iron Apprentice (b132A), but the creature is optional ("up to one"): no creature chosen, nothing moves.
  if (/^if it had counters on it, put those counters on up to one target creature\.?$/i.test(s)) {
    const r = compileFn('Put a +1/+1 counter on up to one target creature.', { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'counter' || r.requirements.length !== 1 || r.requirements[0].kind !== 'target' || !r.requirements[0].optional) return null;
    return { effects: [{ kind: 'b132A-move-event-counters', bind: r.effects[0].bind }], requirements: r.requirements, unsupported: [], supported: true };
  }
  // Spiny Starfish: one token for each regeneration this turn (effects-catalog.js counts them on the creature); none if it did not regenerate.
  if ((m = s.match(/^if (?:this creature|it) regenerated this turn, (create a 0\/1 blue starfish creature token) for each time it regenerated this turn\.?$/i))) {
    const r = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    if (!ok(r) || r.effects.length !== 1 || r.effects[0].kind !== 'create-token' || r.requirements.length) return null;
    return { effects: [{ kind: 'b141A-per-regeneration', token: r.effects[0] }], requirements: [], unsupported: [], supported: true };
  }
  // Getaway Barrel: reveal N, one creature card among them at random enters, the rest go to the bottom at random.
  if ((m = s.match(/^reveal the top (\w+) cards of your library\. put a random creature card from among them onto the battlefield\. put the rest on the bottom of your library in a random order\.?$/i)) && num(m[1]) > 0)
    return { effects: [{ kind: 'b141A-reveal-random-creature', amount: num(m[1]) }], requirements: [], unsupported: [], supported: true };
  // Frostweb Spider: the counter is put on it when combat ends (a delayed effect; it does nothing if the creature is gone).
  if ((m = s.match(/^put a \+1\/\+1 counter on (this creature|it) at end of combat\.?$/i)))
    return { effects: [{ kind: 'delay', when: { event: 'end-combat', whose: 'any' }, effects: [{ kind: 'counter', bind: 'sourceId', counter: '+1/+1', amount: 1, soft: true }], requirements: [] }], requirements: [], unsupported: [], supported: true };
  // Heat Stroke: every creature that blocked, or was blocked, this turn (flow.js remembers the blocks of the turn).
  if (/^destroy each creature that blocked or was blocked this turn\.?$/i.test(s))
    return { effects: [{ kind: 'b141A-destroy-blocked' }], requirements: [], unsupported: [], supported: true };
  return null;
}

export function applyB141A(game, controllerId, effect, bindings, notes, emit, applyFx) {
  switch (effect.kind) {
    case 'b141A-next-creature-uncounterable': {
      const me = game.players.find(p => p.playerId === controllerId);
      if (!me) return true;
      me.temporaryPermissions = me.temporaryPermissions || [];
      me.temporaryPermissions.push({ kind: 'next-uncounterable', types: 'Creature', expires: 'cleanup' });
      notes.push('The next creature spell you cast this turn can\u2019t be countered.');
      return true;
    }
    case 'b141A-per-regeneration': {
      const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null, r = hit?.card?.regenTurnB141A;
      const n = hit && hit.zone === 'battlefield' && r && r.turn === game.turnNumber ? r.n : 0;
      if (!n) { notes.push('It did not regenerate this turn: no tokens.'); return true; }
      notes.push(...applyFx([{ ...effect.token, amount: n }]));
      return true;
    }
    case 'b141A-reveal-random-creature': {
      const me = game.players.find(p => p.playerId === controllerId), lib = me?.deck?.remainingLibrary;
      if (!lib) return true;
      const rows = lib.slice(0, effect.amount);
      const names = rows.map(c => definitionFor(game, c)?.name || 'a card');
      notes.push(`Revealed: ${names.join(', ') || 'nothing'}.`);
      const creatures = rows.filter(c => /\bCreature\b/.test(String(definitionFor(game, c)?.typeLine || '').split('—')[0]));
      const pick = creatures.length ? creatures[Math.floor(Math.random() * creatures.length)] : null;
      if (pick) { moveCard(game, pick.instanceId, 'battlefield', { controllerId, onEvent: emit }); notes.push(`${definitionFor(game, pick)?.name || 'A creature'} is put onto the battlefield at random.`); }
      else notes.push('No creature card was revealed.');
      const rest = rows.filter(c => c !== pick && lib.includes(c));
      for (const c of rest) lib.splice(lib.indexOf(c), 1);
      for (let j = rest.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
      lib.push(...rest);
      notes.push(`${rest.length} card${rest.length === 1 ? '' : 's'} go to the bottom of the library in a random order.`);
      return true;
    }
    case 'b141A-pay-energy-or-return': {
      const me = game.players.find(p => p.playerId === controllerId);
      if (!me) return true;
      me.counters = me.counters || {};
      if (Number(me.counters.energy || 0) >= effect.pay) {
        me.counters.energy = Number(me.counters.energy || 0) - effect.pay;
        notes.push(`${me.displayName || 'You'} pay ${effect.pay} energy.`);
        return true;
      }
      notes.push(`${me.displayName || 'You'} can't pay ${effect.pay} energy.`);
      const hit = bindings.sourceId ? locateCardInGame(game, bindings.sourceId) : null;
      if (hit && hit.zone === 'battlefield') notes.push(...applyFx([{ kind: 'bounce', bind: 'sourceId' }]));
      notes.push(...applyFx([{ kind: 'player-counter', counter: 'energy', amount: effect.get }]));
      return true;
    }
    case 'b141A-damage-unless': {
      const pid = bindings.eventPlayer, p = game.players.find(x => x.playerId === pid);
      if (!p) { notes.push('No player to deal damage to.'); return true; }
      let spared;
      if (effect.unless === 'commander') {
        spared = game.players.some(q => (q.deck?.battlefield || []).some(c => !c.token && (c.controllerId || q.playerId) === pid && (q.commanders || []).some(k => k.cardId === c.definitionId)));
      } else {
        const n = (p.deck?.hand || []).length;
        spared = n === 3 || n === 4;
      }
      if (spared) { notes.push(`${p.displayName || 'That player'} is spared.`); return true; }
      notes.push(...applyFx([effect.damage]));
      return true;
    }
    case 'b141A-destroy-blocked': {
      const rec = game.b141ABlocked;
      const ids = rec && rec.turn === game.turnNumber ? [...new Set(rec.ids)] : [];
      let n = 0;
      for (const id of ids) {
        const hit = locateCardInGame(game, id);
        if (!hit || hit.zone !== 'battlefield' || !/\bCreature\b/.test(String(definitionFor(game, hit.card)?.typeLine || '').split('—')[0])) continue;
        bindings.__b141id = id; n++;
        notes.push(...applyFx([{ kind: 'destroy', bind: '__b141id' }]));
      }
      if (!n) notes.push('No creature blocked or was blocked this turn.');
      return true;
    }
    case 'b141A-set-x-types': {
      const me = game.players.find(p => p.playerId === controllerId), seen = new Set();
      for (const c of me?.deck?.graveyard || []) {
        const d = definitionFor(game, c), faces = String(d?.typeLine || '').split(' // ');
        for (const f of d?.layout === 'split' ? faces : faces.slice(0, 1))
          for (const w of String(f).split('—')[0].split(/\s+/)) if (/^(?:Artifact|Battle|Creature|Enchantment|Land|Planeswalker)$/i.test(w)) seen.add(w.toLowerCase());
      }
      bindings.X = seen.size;
      notes.push(`X is ${seen.size} (permanent types among cards in the graveyard).`);
      return true;
    }
    default: return false;
  }
}

// Doomed Artisan: "Sculptures you control can't attack or block." A line of a permanent on the battlefield stops the creatures of that subtype its controller has.
const CANT_TYPE_LINE = /^([A-Z][a-z]+)s you control can['’]t attack or block\.?$/;
export function staticAutoB141A(line) {
  const t = String(line || '').trim().replace(/\s*\([^()]*\)/g, '');
  return CANT_TYPE_LINE.test(t) || /^This spell costs \{\d+\} less to cast for each card type among permanents you['’]ve sacrificed this turn\.?$/i.test(t);   // (casting.js countPhrase)
}
export function cantAttackBlockB141A(game, card, definition, verb) {
  if (!game || !card) return null;
  const typeLine = String(definition?.typeLine || '').split('—').slice(1).join(' ');
  if (!typeLine) return null;
  const owner = (game.players || []).find(p => (p.deck?.battlefield || []).some(c => c.instanceId === card.instanceId));
  if (!owner) return null;
  const me = card.controllerId || owner.playerId;
  for (const p of game.players || []) for (const c of p.deck?.battlefield || []) {
    if ((c.controllerId || p.playerId) !== me) continue;
    for (const line of String(printedDef(game, c)?.oracleText || '').split('\n')) {
      const m = line.trim().replace(/\s*\([^()]*\)/g, '').match(CANT_TYPE_LINE);
      if (m && new RegExp(`\\b${m[1]}\\b`, 'i').test(typeLine)) return `${m[1]}s you control can't ${verb}.`;
    }
  }
  return null;
}
