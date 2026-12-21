// Phase 14 batch 57 (agent B), third pass over by-hand cards (ranks ~5,100 and down). All code here; other files have only small hook lines.
//  - Xenagos, the Reveler: "Exile the top seven cards of your library. You may put any number of creature and/or land cards from among them onto the battlefield."
//    (a dig: you pick any number of the matching cards; the rest stay exiled).
//  - Gruff Triplets: "put a number of +1/+1 counters equal to its power on each creature you control named <this card>" (its = the power it had as it died, __lastPower).
//  - Grimoire of the Dead: "Put all creature cards from all graveyards onto the battlefield under your control. They're black Zombies in addition to their other colors and types."
//  - Oona, Queen of the Fae: "Choose a color. Target opponent exiles the top X cards of their library. For each card of the chosen color exiled this way, create a … token."
import { locateCardInGame, moveCard, definitionFor, resolveAmount, cardMatchesFilter } from './effects.js';

const done = (effects, requirements = []) => ({ effects, requirements, unsupported: [], supported: true });
const norm = t => String(t || '').trim().replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').replace(/\u2019/g, "'");
const ok = r => r && r.supported && !(r.unsupported || []).length && (r.effects || []).length;
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const selfNames = sourceName => { const n = String(sourceName || ''); return [n, n.split(',')[0].trim()].filter(Boolean); };

/** Whole-text reader: returns a compiled result or null. */
export function wholeB167B(text, compileFn, sourceName = 'This card') {
  const s = norm(text);
  let m;

  // ---- Xenagos: exile the top N cards; you may put any number of creature and/or land cards from among them onto the battlefield
  if ((m = s.match(/^exile the top (\w+) cards of your library\. you may put any number of (creature|land)(?: and\/or | or )(creature|land) cards from among them onto the battlefield\.?$/i)) && NUM[m[1].toLowerCase()] > 1 && m[2].toLowerCase() !== m[3].toLowerCase()) {
    const n = NUM[m[1].toLowerCase()], picks = [{ min: 0, max: 99, filter: `${m[2].toLowerCase()} or ${m[3].toLowerCase()}`, all: false, to: 'battlefield', tapped: false }], rest = { to: 'exile' };
    return done([{ kind: 'dig', bind: 'dig0', amount: n, amountExpr: null, picks, rest, playerBind: null }],
      [{ kind: 'dig', bind: 'dig0', amount: n, amountExpr: null, offset: 0, reveal: false, picks, rest, playerBind: null, label: `the top ${n} cards` }]);
  }

  // ---- Gruff Triplets: the counters go on every creature you control with the same name (the dying one is already gone)
  if ((m = s.match(/^put a number of \+1\/\+1 counters equal to its power on each creature you control named (.+?)\.?$/i)) && selfNames(sourceName).includes(m[1]))
    return done([{ kind: 'b167B-counters-named', name: m[1], counter: '+1/+1' }]);

  // ---- Grimoire of the Dead: every creature card from every graveyard comes back under your control as a black Zombie as well
  if (/^put all creature cards from all graveyards onto the battlefield under your control\. they're black zombies in addition to their other colors and types\.?$/i.test(s)) {
    const r = compileFn('Put all creature cards from all graveyards onto the battlefield under your control.', { sourceName });
    const e = r?.effects?.[0];
    if (!ok(r) || r.effects.length !== 1 || r.requirements.length || e.kind !== 'graveyard-zone-each' || e.scope !== 'all' || e.to !== 'battlefield' || !e.underYourControl || e.filter !== 'creature') return null;
    return done([e, { kind: 'b167B-zombify' }]);
  }

  // ---- Oona: choose a color; the opponent exiles the top X; a token for each exiled card of that color
  if ((m = s.match(/^choose a color\. target opponent exiles the top x cards of their library\. for each card of the chosen color exiled this way, (create an? .+? creature token with .+?)\.?$/i))) {
    const t = compileFn(`${m[1][0].toUpperCase()}${m[1].slice(1)}.`, { sourceName });
    const tok = t?.effects?.[0];
    if (!ok(t) || t.effects.length !== 1 || t.requirements.length || tok.kind !== 'create-token' || tok.amount !== 1) return null;
    return done([{ kind: 'b167B-exile-color-tokens', colorBind: 'color0', playerBind: 'player0', token: tok }],
      [{ kind: 'color', bind: 'color0', includeColorless: false, label: 'Choose a color' }, { kind: 'player', bind: 'player0', scope: 'opponent', label: 'target opponent' }]);
  }

  // ---- The Watcher in the Water: two separate optional targets ("up to one target Kraken", "up to one target nonland permanent")
  if ((m = s.match(/^untap up to one target ([a-z]+) and put a stun counter on up to one target (nonland permanent|creature|permanent)\.?$/i))) {
    const a = compileFn(`Untap up to one target ${m[1]}.`, { sourceName }), b = compileFn(`Put a stun counter on up to one target ${m[2]}.`, { sourceName });
    const ea = a?.effects?.[0], eb = b?.effects?.[0], qa = a?.requirements?.[0], qb = b?.requirements?.[0];
    if (!ok(a) || !ok(b) || a.effects.length !== 1 || b.effects.length !== 1 || a.requirements.length !== 1 || b.requirements.length !== 1) return null;
    if (ea.kind !== 'untap' || eb.kind !== 'counter' || eb.counter !== 'stun' || !ea.optionalTarget || !eb.optional || !qa.optional || !qb.optional || qb.bind !== eb.bind || qa.bind !== ea.bind) return null;
    return done([ea, { ...eb, bind: 'target1' }], [qa, { ...qb, bind: 'target1' }]);   // each target gets its own bind
  }
  return null;
}

export function applyB167B(game, controllerId, effect, bindings, notes, apply, emit) {
  if (effect.kind === 'b167B-counters-named') {
    const n = Math.max(0, Number(bindings.__lastPower) || 0);
    const me = (game.players || []).find(p => p.playerId === controllerId);
    let hit = 0;
    for (const c of me?.deck?.battlefield || []) {
      const d = definitionFor(game, c);
      if (!d || d.name !== effect.name || !/\bCreature\b/.test(String(d.typeLine || '').split('\u2014')[0])) continue;
      if (n > 0) { c.counters = c.counters || {}; c.counters[effect.counter] = Number(c.counters[effect.counter] || 0) + n; emit({ type: 'counter-added', targetId: c.instanceId, controllerId: c.controllerId, sourceId: bindings.sourceId || null, sourceControllerId: controllerId, counter: effect.counter, amount: n }); }
      hit++;
    }
    notes.push(`${hit} creature${hit === 1 ? '' : 's'} named ${effect.name} get ${n} ${effect.counter} counter${n === 1 ? '' : 's'}.`);
    return true;
  }
  if (effect.kind === 'b167B-zombify') {
    for (const id of bindings.lastMoved || []) {
      const hit = locateCardInGame(game, id);
      if (!hit || hit.zone !== 'battlefield') continue;
      bindings.__zB167B = id;
      apply([{ kind: 'animate', bind: '__zB167B', power: null, toughness: null, addTypes: [], subtypes: ['Zombie'], keywords: [], colors: null, addColors: ['B'], expires: null, typeOnly: true, subtypeOnly: true }]);
    }
    return true;
  }
  if (effect.kind === 'b167B-exile-color-tokens') {
    const color = bindings[effect.colorBind];
    const target = (game.players || []).find(p => p.playerId === bindings[effect.playerBind]);
    if (!['W', 'U', 'B', 'R', 'G'].includes(color) || !target) { notes.push('Nothing happens.'); return true; }
    const x = Math.max(0, Number(resolveAmount(game, controllerId, 'X', bindings)) || 0);
    const lib = target.deck.remainingLibrary || [];
    const ids = lib.slice(0, x).map(c => c.instanceId);
    let n = 0;
    for (const id of ids) {
      const hit = locateCardInGame(game, id);
      if (!hit) continue;
      if (cardMatchesFilter(game, hit.card, `card|color:${color}`)) n++;
      moveCard(game, id, 'exile', { onEvent: emit });
    }
    notes.push(`${target.displayName} exiles ${ids.length} card${ids.length === 1 ? '' : 's'}; ${n} ${n === 1 ? 'is' : 'are'} of the chosen color.`);
    if (n > 0) apply([{ ...effect.token, amount: n }]);
    return true;
  }
  return false;
}
